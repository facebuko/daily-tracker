import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { supabase, today } from './lib'

export type Field = {
  name: string
  label: string
  type?: 'number' | 'text' | 'textarea' | 'select' | 'date'
  options?: string[]
  step?: string
  required?: boolean
}

type Row = Record<string, any>

function useRows(table: string, order: string, limit = 60) {
  const [rows, setRows] = useState<Row[]>([])
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    const { data, error } = await supabase.from(table).select('*').order(order, { ascending: false }).limit(limit)
    if (error) setError(error.message)
    else setRows(data)
  }, [table, order, limit])
  useEffect(() => { reload() }, [reload])
  return { rows, error, reload }
}

function Inputs({ fields, values, set }: { fields: Field[]; values: Row; set: (k: string, v: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {fields.map((f) => (
        <label key={f.name} className={`text-sm text-slate-600 ${f.type === 'textarea' ? 'col-span-full' : ''}`}>
          {f.label}
          {f.type === 'textarea' ? (
            <textarea className="input mt-1 min-h-32" required={f.required} value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} />
          ) : f.type === 'select' ? (
            <select className="input mt-1" value={values[f.name] ?? f.options![0]} onChange={(e) => set(f.name, e.target.value)}>
              {f.options!.map((o) => <option key={o}>{o}</option>)}
            </select>
          ) : (
            <input
              className="input mt-1"
              type={f.type ?? 'text'}
              step={f.type === 'number' ? f.step ?? 'any' : undefined}
              inputMode={f.type === 'number' ? 'decimal' : undefined}
              required={f.required}
              value={values[f.name] ?? ''}
              onChange={(e) => set(f.name, e.target.value)}
            />
          )}
        </label>
      ))}
    </div>
  )
}

const clean = (fields: Field[], v: Row) =>
  Object.fromEntries(fields.map((f) => [f.name, v[f.name] === '' || v[f.name] === undefined ? (f.type === 'select' ? f.options![0] : null) : v[f.name]]))

/** One row per day (upsert on log_date) with a trend chart. Used by Health and Mood. */
export function DailyPage({ title, table, fields, chart }: { title: string; table: string; fields: Field[]; chart: string }) {
  const { rows, error, reload } = useRows(table, 'log_date')
  const [date, setDate] = useState(today())
  const [values, setValues] = useState<Row>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const existing = rows.find((r) => r.log_date === date)
    setValues(existing ?? {})
  }, [date, rows])

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const payload = Object.fromEntries(Object.entries(clean(fields, values)).filter(([k, v]) => v !== null || rows.some((r) => r.log_date === date && r[k] != null)))
    await supabase.from(table).upsert({ ...payload, log_date: date }, { onConflict: 'user_id,log_date' })
    await reload()
    setBusy(false)
  }

  const data = [...rows].reverse().filter((r) => r[chart] != null).map((r) => ({ date: r.log_date.slice(5), value: Number(r[chart]) }))

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">{title}</h1>
      <form onSubmit={save} className="card space-y-3">
        <label className="block text-sm text-slate-600">
          Date
          <input className="input mt-1 sm:w-48" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <Inputs fields={fields} values={values} set={(k, v) => setValues((s) => ({ ...s, [k]: v }))} />
        <button className="btn" disabled={busy}>Save</button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
      {data.length > 1 && (
        <div className="card h-64">
          <p className="mb-2 text-sm text-slate-600">{fields.find((f) => f.name === chart)?.label} trend</p>
          <ResponsiveContainer width="100%" height="90%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" fontSize={12} />
              <YAxis fontSize={12} domain={['auto', 'auto']} width={40} />
              <Tooltip />
              <Line type="monotone" dataKey="value" stroke="#4f46e5" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}

/** Append-only list with add form and delete. Used by Finance, Journal, Pokemon. */
export function ListPage({ title, table, fields, summary }: { title: string; table: string; fields: Field[]; summary: (r: Row) => React.ReactNode }) {
  const { rows, error, reload } = useRows(table, 'log_date', 100)
  const [values, setValues] = useState<Row>({ log_date: today() })

  async function add(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from(table).insert(clean([{ name: 'log_date', label: '', type: 'date' }, ...fields], { log_date: today(), ...values }))
    if (!error) { setValues({ log_date: today() }); reload() }
  }
  async function remove(id: string) {
    await supabase.from(table).delete().eq('id', id)
    reload()
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">{title}</h1>
      <form onSubmit={add} className="card space-y-3">
        <Inputs fields={[{ name: 'log_date', label: 'Date', type: 'date' }, ...fields]} values={{ log_date: today(), ...values }} set={(k, v) => setValues((s) => ({ ...s, [k]: v }))} />
        <button className="btn">Add</button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="card flex items-start justify-between gap-3">
            <div className="min-w-0 whitespace-pre-wrap break-words">
              <span className="text-xs text-slate-500">{r.log_date}</span>
              <div>{summary(r)}</div>
            </div>
            <button className="btn-ghost" onClick={() => remove(r.id)} aria-label="Delete">✕</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
