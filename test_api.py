from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest
from fastapi.testclient import TestClient

from main import create_app

ORDERS = "/api/reservations"


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path / "test.db")) as test:
        yield test


def products(client):
    return client.get("/api/products").json()


def book(client, *pairs):
    return client.post(ORDERS, json={"items": [
        {"product_id": i, "quantity": q} for i, q in pairs
    ]})


@pytest.mark.parametrize("action,status", [("confirm", "Confirmed"), ("cancel", "Cancelled")])
def test_lifecycle(client, action, status):
    before = products(client)[:2]
    stats = client.get("/api/stats").json()
    response = book(client, (1, 2), (2, 3))
    assert response.status_code == 201
    record = response.json()
    assert record["status"] == "Pending"
    assert record["total_cents"] == 2 * before[0]["price_cents"] + 3 * before[1]["price_cents"]
    url = f"{ORDERS}/{record['id']}"
    assert client.get(url).json() == record
    assert client.get("/api/stats").json() == {
        **stats, "active": stats["active"] + 1, "reserved": stats["reserved"] + 5
    }
    for i, row in enumerate(before):
        current = products(client)[i]
        assert current["on_hand"] == row["on_hand"]
        assert current["available"] == row["available"] - (i + 2)
        assert current["reserved"] == row["reserved"] + i + 2
    result = client.post(f"{url}/{action}")
    assert result.status_code == 200
    assert result.json()["status"] == status
    assert client.get(ORDERS, params={"status": status}).json() == [result.json()]
    for repeat in ("confirm", "cancel"):
        assert client.post(f"{url}/{repeat}").status_code == 409
    for i, row in enumerate(before):
        current = products(client)[i]
        assert current["reserved"] == row["reserved"]
        assert current["on_hand"] == row["on_hand"] - (i + 2 if action == "confirm" else 0)


@pytest.mark.parametrize("pairs,code", [
    ([(1, 999)], 409), ([(1, 1), (2, 999)], 409), ([(1, 2), (999, 1)], 404),
    ([], 422), ([(1, 2), (1, 1)], 422), ([(0, 2)], 422),
    *[([(1, value)], 422) for value in (0, -2, True, "1", 2.5, None, 2**64)]
])
def test_rejection_is_atomic(client, pairs, code):
    before = products(client), client.get(ORDERS).json()
    assert book(client, *pairs).status_code == code
    assert before == (products(client), client.get(ORDERS).json())


def race(*operations):
    barrier = Barrier(len(operations))

    def run(operation):
        barrier.wait(timeout=10)
        return operation().status_code

    with ThreadPoolExecutor(len(operations)) as pool:
        return sorted(pool.map(run, operations))


def test_concurrent_stock(client):
    available = products(client)[0]["available"]
    assert race(*[lambda: book(client, (1, available))] * 6) == [201] + [409] * 5
    assert products(client)[0]["available"] == 0


def test_concurrent_completion(client):
    rid = book(client, (1, 1)).json()["id"]
    url = f"{ORDERS}/{rid}"
    assert race(lambda: client.post(url + "/confirm"),
                lambda: client.post(url + "/cancel")) == [200, 409]
    assert products(client)[0]["reserved"] == 8


def test_filters(client):
    assert client.get("/api/products?search=aud-001").json() == products(client)[:1]
    assert client.get("/api/products?search=mouse&category=Audio").json() == []
    assert client.get("/api/products?search=mouse").json() == products(client)[1:2]
    assert client.get(ORDERS + "/999").status_code == 404
    assert client.get(ORDERS + "?status=Other").status_code == 422


def test_restart(tmp_path):
    path = tmp_path / "persist.db"
    with TestClient(create_app(path)) as first:
        assert book(first, (1, 1)).status_code == 201
        snapshot = products(first), first.get(ORDERS).json()
    with TestClient(create_app(path)) as second:
        assert snapshot == (products(second), second.get(ORDERS).json())
