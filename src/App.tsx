import { useEffect, useState } from 'react'
import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib'
import { DailyPage, ListPage } from './components'
import Login from './pages/Login'
import Tasks from './pages/Tasks'
import Settings from './pages/Settings'

const health = (
  <DailyPage
    title="Health"
    table="health_logs"
    chart="weight_kg"
    fields={[
      { name: 'weight_kg', label: 'Weight (kg)', type: 'number' },
      { name: 'calories', label: 'Calories', type: 'number' },
      { name: 'protein_g', label: 'Protein (g)', type: 'number' },
      { name: 'carbs_g', label: 'Carbs (g)', type: 'number' },
      { name: 'fat_g', label: 'Fat (g)', type: 'number' },
      { name: 'sleep_hours', label: 'Sleep (h)', type: 'number' },
      { name: 'exercise_hours', label: 'Exercise (h)', type: 'number' },
      { name: 'move_cals', label: 'Move cals', type: 'number' },
      { name: 'steps', label: 'Steps', type: 'number' },
    ]}
  />
)

const mood = (
  <DailyPage
    title="Mood"
    table="mood_logs"
    chart="mood"
    fields={[
      { name: 'mood', label: 'Mood (1-5)', type: 'number', step: '1' },
      { name: 'energy', label: 'Energy (1-5)', type: 'number', step: '1' },
      { name: 'note', label: 'Note', type: 'textarea' },
    ]}
  />
)

const finance = (
  <ListPage
    title="Finance"
    table="finance_entries"
    fields={[
      { name: 'kind', label: 'Type', type: 'select', options: ['expense', 'income'] },
      { name: 'amount', label: 'Amount', type: 'number', step: '0.01', required: true },
      { name: 'category', label: 'Category' },
      { name: 'note', label: 'Note' },
    ]}
    summary={(r) => (
      <>
        <b className={r.kind === 'income' ? 'text-green-600' : 'text-red-600'}>{r.kind === 'income' ? '+' : '-'}{Number(r.amount).toLocaleString()}</b> {r.category} {r.note && `· ${r.note}`}
      </>
    )}
  />
)

const journal = (
  <ListPage title="Journal" table="journal_entries" fields={[{ name: 'body', label: 'Entry', type: 'textarea', required: true }]} summary={(r) => r.body} />
)

const pokemon = (
  <ListPage
    title="Pokémon"
    table="pokemon_entries"
    fields={[
      { name: 'kind', label: 'Type', type: 'select', options: ['caught', 'card', 'game', 'other'] },
      { name: 'name', label: 'Name', required: true },
      { name: 'note', label: 'Note', type: 'textarea' },
    ]}
    summary={(r) => (
      <>
        <b>{r.name}</b> <span className="text-xs text-indigo-600">{r.kind}</span> {r.note && <div className="text-slate-600">{r.note}</div>}
      </>
    )}
  />
)

const nav = [
  ['/tasks', 'Tasks'], ['/health', 'Health'], ['/mood', 'Mood'], ['/finance', 'Finance'],
  ['/journal', 'Journal'], ['/pokemon', 'Pokémon'], ['/settings', 'Settings'],
]

function Shell() {
  return (
    <div className="mx-auto max-w-3xl pb-8">
      <nav className="sticky top-0 z-10 flex gap-1 overflow-x-auto bg-slate-50/95 p-2 backdrop-blur">
        {nav.map(([to, label]) => (
          <NavLink key={to} to={to} className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            {label}
          </NavLink>
        ))}
        <button className="btn-ghost ml-auto" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </nav>
      <main className="p-4">
        <Routes>
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/health" element={health} />
          <Route path="/mood" element={mood} />
          <Route path="/finance" element={finance} />
          <Route path="/journal" element={journal} />
          <Route path="/pokemon" element={pokemon} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/tasks" replace />} />
        </Routes>
      </main>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!ready) return null
  return <BrowserRouter>{session ? <Shell /> : <Login />}</BrowserRouter>
}
