import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase, today } from '../lib'

type Task = { id: string; title: string; due_date: string; daily: boolean; done: boolean }

export default function Tasks() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [title, setTitle] = useState('')
  const [daily, setDaily] = useState(false)

  const load = useCallback(async () => {
    // Recurring tasks reset each day.
    await supabase.from('tasks').update({ done: false, due_date: today() }).eq('daily', true).lt('due_date', today())
    const { data } = await supabase.from('tasks').select('*').order('done').order('due_date').order('created_at')
    setTasks(data ?? [])
  }, [])
  useEffect(() => { load() }, [load])

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    await supabase.from('tasks').insert({ title: title.trim(), daily })
    setTitle(''); setDaily(false); load()
  }
  async function toggle(t: Task) {
    await supabase.from('tasks').update({ done: !t.done }).eq('id', t.id)
    load()
  }
  async function remove(id: string) {
    await supabase.from('tasks').delete().eq('id', id)
    load()
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Daily Tasks</h1>
      <form onSubmit={add} className="card flex flex-wrap items-center gap-3">
        <input className="input flex-1" placeholder="New task" value={title} onChange={(e) => setTitle(e.target.value)} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={daily} onChange={(e) => setDaily(e.target.checked)} /> Repeat daily</label>
        <button className="btn">Add</button>
      </form>
      <ul className="space-y-2">
        {tasks.map((t) => (
          <li key={t.id} className="card flex items-center gap-3">
            <input type="checkbox" className="h-5 w-5" checked={t.done} onChange={() => toggle(t)} />
            <span className={`flex-1 ${t.done ? 'text-slate-400 line-through' : ''}`}>
              {t.title} {t.daily && <span className="text-xs text-indigo-600">↻ daily</span>}
            </span>
            <span className="text-xs text-slate-500">{t.due_date}</span>
            <button className="btn-ghost" onClick={() => remove(t.id)} aria-label="Delete">✕</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
