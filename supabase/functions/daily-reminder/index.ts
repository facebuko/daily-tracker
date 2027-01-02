// Sends a daily summary/reminder email from your own domain through Resend. Triggered by pg_cron.
import { createClient } from 'npm:@supabase/supabase-js@2'

Deno.serve(async (req) => {
  if (req.headers.get('x-reminder-secret') !== Deno.env.get('REMINDER_SECRET')) {
    return new Response('Unauthorized', { status: 401 })
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: users } = await db.from('settings').select('user_id, notify_email, timezone')
  const errors: string[] = []

  for (const u of users ?? []) {
    if (!u.notify_email) continue
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: u.timezone }).format(new Date())

    const [health, mood, journal, tasks] = await Promise.all([
      db.from('health_logs').select('id').eq('user_id', u.user_id).eq('log_date', today),
      db.from('mood_logs').select('id').eq('user_id', u.user_id).eq('log_date', today),
      db.from('journal_entries').select('id').eq('user_id', u.user_id).eq('log_date', today),
      db.from('tasks').select('title').eq('user_id', u.user_id).eq('done', false).lte('due_date', today),
    ])

    const todo: string[] = []
    if (!health.data?.length) todo.push('Log your health check-in (weight, food, sleep)')
    if (!mood.data?.length) todo.push('Log your mood')
    if (!journal.data?.length) todo.push('Write a journal entry')
    const open = tasks.data ?? []

    if (!todo.length && !open.length) continue

    const li = (s: string) => `<li>${s.replace(/</g, '&lt;')}</li>`
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('MAIL_FROM'),
        to: u.notify_email,
        subject: `Daily check-in – ${today}`,
        html: `
        ${todo.length ? `<h3>Still to log</h3><ul>${todo.map(li).join('')}</ul>` : ''}
        ${open.length ? `<h3>Open tasks (${open.length})</h3><ul>${open.map((t) => li(t.title)).join('')}</ul>` : ''}
        <p><a href="${Deno.env.get('APP_URL')}">Open tracker</a></p>`,
      }),
    })
    if (!res.ok) errors.push(await res.text())
  }

  return errors.length ? new Response(errors.join('\n'), { status: 502 }) : new Response('ok')
})
