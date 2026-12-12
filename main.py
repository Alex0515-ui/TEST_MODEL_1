from collections.abc import Iterator
from contextlib import asynccontextmanager, contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Path as PathParam
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import (
    CheckConstraint, Column, Connection, Engine, ForeignKey, Integer, MetaData,
    String, Table, URL, create_engine, event, func, insert, or_, select, update,
)
from sqlalchemy.exc import OperationalError

ROOT = Path(__file__).parent
metadata = MetaData()
products = Table(
    "products", metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("sku", String, unique=True, nullable=False),
    Column("category", String, nullable=False),
    Column("price_cents", Integer, nullable=False),
    Column("on_hand", Integer, nullable=False),
    Column("reserved", Integer, nullable=False, default=0),
    CheckConstraint("on_hand >= reserved AND reserved >= 0 AND price_cents >= 0"),
)
reservations = Table(
    "reservations", metadata,
    Column("id", Integer, primary_key=True),
    Column("status", String, nullable=False),
    Column("created_at", String, nullable=False),
    CheckConstraint("status IN ('Pending','Confirmed','Cancelled')"),
)
lines = Table(
    "lines", metadata,
    Column("reservation_id", ForeignKey("reservations.id"), primary_key=True),
    Column("product_id", ForeignKey("products.id"), primary_key=True),
    Column("quantity", Integer, nullable=False),
    CheckConstraint("quantity > 0"),
)
p, r, l = products.c, reservations.c, lines.c
Status = Literal["Pending", "Confirmed", "Cancelled"]
Id = Annotated[int, PathParam(gt=0, le=2**63 - 1)]
Positive = Annotated[int, Field(strict=True, gt=0, le=2**63 - 1)]


class Item(BaseModel):
    model_config = ConfigDict(extra="forbid")
    product_id: Positive
    quantity: Positive


class Order(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[Item] = Field(min_length=1)

    @model_validator(mode="after")
    def unique_products(self):
        if len({item.product_id for item in self.items}) != len(self.items):
            raise ValueError("Each product can appear only once.")
        return self


@contextmanager
def transaction(engine: Engine, *, write: bool = False) -> Iterator[Connection]:
    # Lock before reading availability or status. Exceptions roll back every line.
    with engine.begin() as db:
        db.exec_driver_sql("BEGIN IMMEDIATE" if write else "BEGIN")
        yield db


def reserve(db: Connection, order: Order) -> int:
    result = db.execute(insert(reservations).values(
        status="Pending", created_at=datetime.now(timezone.utc).isoformat()
    ))
    rid = result.inserted_primary_key[0]
    for item in order.items:
        product = db.execute(select(products).where(p.id == item.product_id)).first()
        if not product:
            raise HTTPException(404, f"Product {item.product_id} was not found.")
        available = product.on_hand - product.reserved
        if item.quantity > available:
            raise HTTPException(409, f"{product.name} has only {available} units available.")
        db.execute(update(products).where(p.id == item.product_id)
                   .values(reserved=p.reserved + item.quantity))
        db.execute(insert(lines).values(reservation_id=rid, **item.model_dump()))
    return rid


def fetch_orders(db: Connection, rid: int | None = None,
                 status: Status | None = None) -> list[dict]:
    query = (select(reservations, l.product_id, l.quantity, p.name, p.sku, p.price_cents)
             .select_from(reservations.join(lines).join(products))
             .order_by(r.id.desc(), l.product_id))
    if rid is not None:
        query = query.where(r.id == rid)
    if status:
        query = query.where(r.status == status)
    orders: dict[int, dict] = {}
    for row in db.execute(query):
        order = orders.setdefault(row.id, dict(id=row.id, status=row.status,
                                               created_at=row.created_at, items=[], total_cents=0))
        order["items"].append(dict(product_id=row.product_id, quantity=row.quantity,
                                   name=row.name, sku=row.sku, price_cents=row.price_cents))
        order["total_cents"] += row.price_cents * row.quantity
    if rid is not None and not orders:
        raise HTTPException(404, f"Reservation {rid} was not found.")
    return list(orders.values())


def seed(db: Connection) -> None:
    catalog = [
        ("Studio Headphones", "AUD-001", "Audio", 24900, 48),
        ("Wireless Mouse", "ACC-002", "Accessories", 7950, 124),
        ("Mechanical Keyboard", "ACC-003", "Accessories", 14900, 12),
        ("4K Ultra HD Monitor", "DSP-004", "Displays", 49900, 36),
        ("USB-C Hub", "ACC-005", "Accessories", 5999, 85),
        ("Portable Speaker", "AUD-006", "Audio", 12900, 0),
        ("HD Webcam", "CAM-007", "Cameras", 8999, 7),
        ("Laptop Stand", "ACC-008", "Accessories", 4900, 52),
        ("Wireless Earbuds", "AUD-009", "Audio", 11900, 67),
        ("Portable SSD 1TB", "STR-010", "Storage", 9900, 31),
    ]
    db.execute(insert(products), [
        dict(id=i, name=name, sku=sku, category=category, price_cents=price, on_hand=count)
        for i, (name, sku, category, price, count) in enumerate(catalog, 1)
    ])
    for pairs in [[(1, 8), (2, 16), (3, 5)], [(4, 4), (5, 12), (9, 3)]]:
        reserve(db, Order(items=[Item(product_id=i, quantity=q) for i, q in pairs]))


def create_app(path: Path = ROOT / "stockflow.db") -> FastAPI:
    engine = create_engine(URL.create("sqlite", database=str(path)),
                           connect_args={"timeout": 15, "check_same_thread": False})

    @event.listens_for(engine, "connect")
    def configure(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        with transaction(engine, write=True) as db:
            metadata.create_all(db)
            if db.scalar(select(p.id).limit(1)) is None:
                seed(db)
        yield
        engine.dispose()

    api = FastAPI(title="StockFlow", lifespan=lifespan)

    @api.exception_handler(OperationalError)
    async def database_error(_, exc: OperationalError):
        if "locked" in str(exc.orig):
            return JSONResponse({"detail": "Database busy. Please retry."}, status_code=503)
        raise exc

    @api.get("/api/products")
    def inventory(search: str = "", category: str | None = None) -> list[dict]:
        query = select(products, (p.on_hand - p.reserved).label("available")).order_by(p.id)
        if search.strip():
            query = query.where(or_(p.name.icontains(search.strip(), autoescape=True),
                                    p.sku.icontains(search.strip(), autoescape=True)))
        if category:
            query = query.where(p.category == category)
        with transaction(engine) as db:
            return [dict(row) for row in db.execute(query).mappings()]

    @api.get("/api/stats")
    def stats() -> dict[str, int]:
        with transaction(engine) as db:
            count, stock, held = db.execute(select(
                func.count(p.id), func.sum(p.on_hand), func.sum(p.reserved)
            )).one()
            active = db.scalar(select(func.count(r.id)).where(r.status == "Pending"))
            return dict(products=count, on_hand=stock or 0, reserved=held or 0, active=active)

    @api.get("/api/reservations")
    def listing(status: Status | None = None) -> list[dict]:
        with transaction(engine) as db:
            return fetch_orders(db, status=status)

    @api.get("/api/reservations/{id}")
    def detail(id: Id) -> dict:
        with transaction(engine) as db:
            return fetch_orders(db, id)[0]

    @api.post("/api/reservations", status_code=201)
    def create(order: Order) -> dict:
        with transaction(engine, write=True) as db:
            return fetch_orders(db, reserve(db, order))[0]

    def finish(rid: int, status: Literal["Confirmed", "Cancelled"]) -> dict:
        with transaction(engine, write=True) as db:
            order = fetch_orders(db, rid)[0]
            if order["status"] != "Pending":
                raise HTTPException(409, "This reservation is already completed.")
            for item in order["items"]:
                quantity = item["quantity"]
                deduction = quantity if status == "Confirmed" else 0
                db.execute(update(products).where(p.id == item["product_id"]).values(
                    reserved=p.reserved - quantity, on_hand=p.on_hand - deduction))
            db.execute(update(reservations).where(r.id == rid).values(status=status))
            return {**order, "status": status}

    @api.post("/api/reservations/{id}/confirm")
    def confirm(id: Id) -> dict:
        return finish(id, "Confirmed")

    @api.post("/api/reservations/{id}/cancel")
    def cancel(id: Id) -> dict:
        return finish(id, "Cancelled")

    if (ROOT / "dist/index.html").exists():
        api.mount("/", StaticFiles(directory=ROOT / "dist", html=True))
    return api


app = create_app()
