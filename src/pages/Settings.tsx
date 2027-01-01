import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib'

export default function Settings() {
  const [email, setEmail] = useState('')
  const [tz, setTz] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone)
  const [token, setToken] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    supabase.from('settings').select('*').maybeSingle().then(async ({ data }) => {
      if (data) { setEmail(data.notify_email ?? ''); setTz(data.timezone); setToken(data.ingest_token) }
      else {
        const { data: created } = await supabase.from('settings').insert({}).select().single()
        if (created) setToken(created.ingest_token)
      }
    })
  }, [])

  async function save(e: FormEvent) {
    e.preventDefault()
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('settings').update({ notify_email: email || null, timezone: tz }).eq('user_id', user!.id)
    setMsg(error ? error.message : 'Saved')
  }

  const endpoint = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/health-ingest`

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Settings</h1>
      <form onSubmit={save} className="card space-y-3">
        <label className="block text-sm text-slate-600">Reminder email (Gmail)
          <input className="input mt-1" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block text-sm text-slate-600">Timezone
          <input className="input mt-1" value={tz} onChange={(e) => setTz(e.target.value)} />
        </label>
        <button className="btn">Save</button> {msg && <span className="text-sm text-slate-600">{msg}</span>}
      </form>
      <div className="card space-y-2 text-sm">
        <h2 className="font-medium">Apple Health (via iOS Shortcut)</h2>
        <p className="text-slate-600">Apple has no web API for Health data. Build a Shortcut that reads Health samples and POSTs JSON to this endpoint.</p>
        <code className="block break-all rounded bg-slate-100 p-2">POST {endpoint}</code>
        <code className="block break-all rounded bg-slate-100 p-2">{`{"token":"${token}","weight_kg":70,"sleep_hours":7.5,"exercise_hours":1,"move_cals":450,"steps":8000}`}</code>
      </div>
    </div>
  )
}
