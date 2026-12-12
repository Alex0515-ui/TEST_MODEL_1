import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Boxes,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  ClipboardList,
  Layers3,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { MetricArt, ProductArt } from './Art'
import '@fontsource-variable/inter'
import './style.css'

type Product = {
  id: number
  name: string
  sku: string
  category: string
  price_cents: number
  on_hand: number
  reserved: number
  available: number
}
type Line = Pick<Product, 'name' | 'sku' | 'price_cents'> & { product_id: number; quantity: number }
type Reservation = {
  id: number
  created_at: string
  status: 'Pending' | 'Confirmed' | 'Cancelled'
  items: Line[]
  total_cents: number
}
type Stats = { products: number; on_hand: number; reserved: number; active: number }
type Data = { products: Product[]; orders: Reservation[]; stats: Stats }
type Draft = { product_id: number; quantity: number }
type Sort = 'name' | 'price_cents' | 'on_hand' | 'reserved' | 'available'
const money = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
const reference = (id: number) => 'RES-' + String(id).padStart(4, '0')
const date = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
const stock = (n: number) => (n === 0 ? 'Out of stock' : n <= 10 ? 'Low stock' : 'In stock')

async function api<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(
    '/api/' + path,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : undefined,
  )
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(
      typeof error.detail === 'string'
        ? error.detail
        : error.detail?.[0]?.msg || 'Request failed. Please try again.',
    )
  }
  return response.json()
}

function Filter({
  label,
  value,
  options,
  change,
}: {
  label: string
  value: string
  options: string[]
  change: (value: string) => void
}) {
  return (
    <label className="filter">
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        <option value="">{label}</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="empty">
      <Boxes size={32} />
      {children}
    </div>
  )
}

function ProductName({ product }: { product: Pick<Product, 'name' | 'sku'> }) {
  return (
    <div className="product">
      <ProductArt sku={product.sku} />
      <span>
        {product.name}
        <small>{product.sku}</small>
      </span>
    </div>
  )
}

function Inventory({ products, start }: { products: Product[]; start: (id: number) => void }) {
  const [query, search] = useState('')
  const [category, setCategory] = useState('')
  const [state, setState] = useState('')
  const [sort, setSort] = useState<{ key: Sort; direction: number }>()
  const rows = products.filter(
    (p) =>
      (!category || category === p.category) &&
      (!state || state === stock(p.available)) &&
      [p.name, p.sku].some((s) => s.toLowerCase().includes(query.trim().toLowerCase())),
  )
  if (sort)
    rows.sort(
      (a, b) =>
        sort.direction *
        (sort.key === 'name' ? a.name.localeCompare(b.name) : a[sort.key] - b[sort.key]),
    )
  function heading(label: string, key: Sort) {
    const Icon = sort?.key !== key ? ArrowUpDown : sort.direction === 1 ? ArrowUp : ArrowDown
    return (
      <th>
        <button onClick={() => setSort({ key, direction: sort?.key === key ? -sort.direction : 1 })}>
          {label}
          <Icon size={13} />
        </button>
      </th>
    )
  }
  return (
    <section>
      <div className="toolbar">
        <h2>
          Products <em>{rows.length}</em>
        </h2>
        <label className="search">
          <Search size={17} />
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search by name or SKU"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <Filter
          label="All categories"
          value={category}
          options={[...new Set(products.map((p) => p.category))].sort()}
          change={setCategory}
        />
        <Filter
          label="All statuses"
          value={state}
          options={['In stock', 'Low stock', 'Out of stock']}
          change={setState}
        />
      </div>
      {rows.length ? (
        <div className="scroll">
          <table className="inventory">
            <thead>
              <tr>
                {heading('Product', 'name')}
                <th>Category</th>
                {heading('Price', 'price_cents')}
                {heading('On hand', 'on_hand')}
                {heading('Reserved', 'reserved')}
                {heading('Available', 'available')}
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <ProductName product={p} />
                  </td>
                  <td data-label="Category">{p.category}</td>
                  <td data-label="Price">{money(p.price_cents)}</td>
                  <td data-label="On hand">{p.on_hand}</td>
                  <td data-label="Reserved">{p.reserved}</td>
                  <td data-label="Available">
                    <b>{p.available}</b>
                  </td>
                  <td>
                    <span
                      className={
                        'badge ' + (p.available === 0 ? 'red' : p.available <= 10 ? 'amber' : 'green')
                      }
                    >
                      {stock(p.available)}
                    </span>
                  </td>
                  <td>
                    <button
                      className="icon add"
                      disabled={!p.available}
                      aria-label={'Reserve ' + p.name}
                      title={'Reserve ' + p.name}
                      onClick={() => start(p.id)}
                    >
                      <Plus size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>
          No matching products
          <button
            onClick={() => {
              search('')
              setCategory('')
              setState('')
            }}
          >
            Clear filters
          </button>
        </Empty>
      )}
    </section>
  )
}

function Orders({ orders, open }: { orders: Reservation[]; open: (id: number) => void }) {
  const [status, setStatus] = useState('')
  const rows = orders.filter((o) => !status || o.status === status)
  return (
    <section>
      <div className="toolbar">
        <h2>
          Reservations <em>{rows.length}</em>
        </h2>
        <Filter
          label="All statuses"
          value={status}
          change={setStatus}
          options={['Pending', 'Confirmed', 'Cancelled']}
        />
      </div>
      {rows.length ? (
        <div className="scroll">
          <table className="orders">
            <thead>
              <tr>
                {['Reservation', 'Created', 'Units', 'Total', 'Status', ''].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} onClick={() => open(o.id)}>
                  <td>
                    <button className="link">{reference(o.id)}</button>
                  </td>
                  <td data-label="Created">{date(o.created_at)}</td>
                  <td data-label="Units">{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
                  <td data-label="Total">{money(o.total_cents)}</td>
                  <td>
                    <Status order={o} />
                  </td>
                  <td>
                    <ChevronRight size={17} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No reservations found</Empty>
      )}
    </section>
  )
}

function Status({ order }: { order: Reservation }) {
  return (
    <span
      className={'badge ' + { Pending: 'amber', Confirmed: 'green', Cancelled: 'gray' }[order.status]}
    >
      {order.status}
    </span>
  )
}

function Editor({
  products,
  draft,
  update,
}: {
  products: Product[]
  draft: Draft[]
  update: (items: Draft[]) => void
}) {
  const [term, setTerm] = useState('')
  const choices = products.filter(
    (p) =>
      !draft.some((d) => d.product_id === p.id) &&
      (p.name + ' ' + p.sku).toLowerCase().includes(term.toLowerCase().trim()),
  )
  let total = 0
  return (
    <>
      <label className="search">
        <Search size={17} />
        <input
          type="search"
          aria-label="Find a product"
          placeholder="Find a product by name or SKU"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </label>
      <div className="choices">
        {choices.map((p) => (
          <button
            key={p.id}
            disabled={!p.available}
            onClick={() => {
              update([...draft, { product_id: p.id, quantity: 1 }])
              setTerm('')
            }}
          >
            <ProductName product={p} />
            <small>{p.available} available</small>
            <Plus size={16} />
          </button>
        ))}
        {!choices.length && <p>No more matching products</p>}
      </div>
      <h3>Selected products ({draft.length})</h3>
      {!draft.length && <p>Select a product above to start your reservation.</p>}
      {draft.map(({ product_id, quantity }) => {
        const p = products.find((p) => p.id === product_id)!
        const change = (n: number) =>
          update(draft.map((d) => (d.product_id === product_id ? { product_id, quantity: n } : d)))
        total += p.price_cents * quantity
        return (
          <div className="line" key={product_id}>
            <div>
              {p.name}
              <small>
                {money(p.price_cents)} · {p.available} available
              </small>
            </div>
            <div className="step">
              <button
                aria-label="Decrease"
                disabled={quantity <= 1}
                onClick={() => change(quantity - 1)}
              >
                <Minus size={13} />
              </button>
              <input
                aria-label={'Quantity for ' + p.name}
                type="number"
                min="1"
                max={p.available}
                value={quantity || ''}
                onChange={(e) => change(Number(e.target.value))}
              />
              <button
                aria-label="Increase"
                disabled={quantity >= p.available}
                onClick={() => change(quantity + 1)}
              >
                <Plus size={13} />
              </button>
            </div>
            <button
              className="icon"
              title={'Remove ' + p.name}
              onClick={() => update(draft.filter((d) => d.product_id !== product_id))}
            >
              <Trash2 size={16} />
            </button>
            {(!Number.isSafeInteger(quantity) || quantity < 1 || quantity > p.available) && (
              <small className="error">
                {p.available
                  ? 'Enter a whole quantity from 1 to ' + p.available + '.'
                  : 'Out of stock. Remove this product to continue.'}
              </small>
            )}
          </div>
        )
      })}
      <div className="total">
        Total <strong>{money(total)}</strong>
      </div>
    </>
  )
}

function App() {
  const [page, navigate] = useState(location.hash === '#reservations')
  const [data, setData] = useState<Data>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState<Draft[]>([])
  const [selected, select] = useState<number>()
  const [issue, setIssue] = useState('')
  const [toast, notify] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const version = useRef(0)
  const order = data?.orders.find((o) => o.id === selected)
  async function load() {
    const current = ++version.current
    setLoading(true)
    try {
      const [products, orders, stats] = await Promise.all([
        api<Product[]>('products'),
        api<Reservation[]>('reservations'),
        api<Stats>('stats'),
      ])
      if (current === version.current) {
        setData({ products, orders, stats })
        setError('')
      }
    } catch {
      if (current === version.current)
        setError('Could not refresh inventory. Check your connection and try again.')
    } finally {
      if (current === version.current) setLoading(false)
    }
  }
  useEffect(() => {
    load()
    const onHash = () => {
      navigate(location.hash === '#reservations')
      dialog.current?.close()
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    const id = setTimeout(() => notify(''), 4000)
    return () => clearTimeout(id)
  }, [toast])
  function show(id?: number, product?: number) {
    setIssue('')
    select(id)
    setDraft(product ? [{ product_id: product, quantity: 1 }] : [])
    dialog.current?.showModal()
  }
  async function submit(action?: 'confirm' | 'cancel') {
    if (busy) return
    setBusy(true)
    setIssue('')
    try {
      const result = await api<Reservation>(
        action ? `reservations/${selected}/${action}` : 'reservations',
        action ? {} : { items: draft },
      )
      dialog.current?.close()
      notify(
        reference(result.id) +
          ' ' +
          (action ? result.status.toLowerCase() : 'created') +
          ' successfully.',
      )
    } catch (e) {
      setIssue(e instanceof Error ? e.message : 'Please retry.')
    } finally {
      await load()
      setBusy(false)
    }
  }
  const stats = data?.stats
  const valid =
    draft.length > 0 &&
    draft.every(
      (d) =>
        Number.isSafeInteger(d.quantity) &&
        d.quantity > 0 &&
        d.quantity <= (data?.products.find((p) => p.id === d.product_id)?.available ?? 0),
    )
  return (
    <>
      <header>
        <div className="wrap">
          <a className="brand" href="#inventory">
            <span>
              <Layers3 size={23} />
            </span>
            StockFlow
          </a>
          <nav>
            <a href="#inventory" className={page ? '' : 'active'}>
              <Package />
              Inventory
            </a>
            <a href="#reservations" className={page ? 'active' : ''}>
              <ClipboardList />
              Reservations{stats && <em>{stats.active}</em>}
            </a>
          </nav>
          <div className="sync">
            <span className={error ? 'offline' : ''}>
              {error ? 'Offline' : loading ? 'Syncing' : 'System online'}
            </span>
            <button className="icon" title="Refresh data" disabled={loading} onClick={load}>
              <RefreshCw size={16} className={loading ? 'spin' : ''} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="title">
          <div>
            <h1>{page ? 'Reservations' : 'Inventory'}</h1>
            <p>
              {page
                ? 'Review and manage stock reservations.'
                : 'Monitor stock levels and manage reservations.'}
            </p>
          </div>
          <button className="primary" disabled={!data || busy} onClick={() => show()}>
            <Plus size={18} />
            New reservation
          </button>
        </div>
        {error && (
          <div role="alert">
            <CircleAlert size={18} />
            {error}
            <button onClick={load}>Retry</button>
          </div>
        )}
        {data && stats ? (
          <>
            <div className="metrics">
              {['Total products', 'Units on hand', 'Reserved units', 'Active reservations'].map(
                (label, i) => (
                  <article key={label}>
                    <MetricArt index={i} />
                    <div>
                      {label}
                      <strong>
                        {[stats.products, stats.on_hand, stats.reserved, stats.active][i].toLocaleString(
                          'en-US',
                        )}
                      </strong>
                    </div>
                  </article>
                ),
              )}
            </div>
            {page ? (
              <Orders orders={data.orders} open={(id) => show(id)} />
            ) : (
              <Inventory products={data.products} start={(id) => show(undefined, id)} />
            )}
          </>
        ) : (
          loading && (
            <Empty>
              <RefreshCw className="spin" />
              Loading inventory…
            </Empty>
          )
        )}
      </main>
      <dialog
        ref={dialog}
        aria-labelledby="modal-title"
        onCancel={(e) => {
          if (busy) e.preventDefault()
        }}
      >
        <div className="modal-head">
          <h2 id="modal-title">{order ? reference(order.id) : 'New reservation'}</h2>
          {order && <Status order={order} />}
          <button
            disabled={busy}
            className="icon"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <div className="body">
          {order ? (
            <>
              <p>Created {date(order.created_at)}</p>
              {order.items.map((i) => (
                <div key={i.product_id} className="line">
                  <ProductName product={i} />
                  <small>
                    {i.quantity} × {money(i.price_cents)}
                  </small>
                  {money(i.quantity * i.price_cents)}
                </div>
              ))}
              <div className="total">
                Total <strong>{money(order.total_cents)}</strong>
              </div>
              {order.status === 'Pending' && (
                <p>Confirm to deduct stock or cancel to release the reserved units.</p>
              )}
            </>
          ) : (
            data && <Editor products={data.products} draft={draft} update={setDraft} />
          )}
        </div>
        {issue && <div role="alert">{issue}</div>}
        <footer>
          {order ? (
            order.status === 'Pending' ? (
              <>
                <button disabled={busy} className="danger" onClick={() => submit('cancel')}>
                  Cancel reservation
                </button>
                <button disabled={busy} className="primary" onClick={() => submit('confirm')}>
                  <Check size={17} />
                  Confirm
                </button>
              </>
            ) : (
              <button onClick={() => dialog.current?.close()}>Close</button>
            )
          ) : (
            <>
              <button disabled={busy} onClick={() => dialog.current?.close()}>
                Discard
              </button>
              <button disabled={!valid || busy} className="primary" onClick={() => submit()}>
                Create reservation
              </button>
            </>
          )}
        </footer>
      </dialog>
      {toast && (
        <div role="status">
          <CircleCheck size={18} />
          {toast}
        </div>
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
