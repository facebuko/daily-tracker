// Receives Apple Health data pushed from an iOS Shortcut (Apple exposes no web API for HealthKit).
// POST JSON: { token, date?, weight_kg?, sleep_hours?, exercise_hours?, move_cals?, steps?, calories?, protein_g?, carbs_g?, fat_g? }
import { createClient } from 'npm:@supabase/supabase-js@2'

const FIELDS = ['weight_kg', 'sleep_hours', 'exercise_hours', 'move_cals', 'steps', 'calories', 'protein_g', 'carbs_g', 'fat_g']

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const body = await req.json().catch(() => null)
  if (!body?.token) return new Response('Unauthorized', { status: 401 })

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: s } = await db.from('settings').select('user_id, timezone').eq('ingest_token', body.token).maybeSingle()
  if (!s) return new Response('Unauthorized', { status: 401 })

  const row: Record<string, unknown> = {
    user_id: s.user_id,
    log_date: body.date ?? new Intl.DateTimeFormat('en-CA', { timeZone: s.timezone }).format(new Date()),
    source: 'apple-health',
  }
  for (const f of FIELDS) {
    const n = Number(body[f])
    if (body[f] !== undefined && body[f] !== '' && Number.isFinite(n)) row[f] = n
  }

  const { error } = await db.from('health_logs').upsert(row, { onConflict: 'user_id,log_date' })
  return error ? new Response(error.message, { status: 400 }) : new Response('ok')
})
