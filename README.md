# Daily Tracker

Private life tracker (Health, Mood, Finance, Journal, Pokémon, Tasks). React + Vite + Tailwind, Supabase (auth, Postgres with RLS, Edge Functions, pg_cron), hosted on Cloudflare Pages at `jonasrookie.com`.

## 1. Supabase (new project, separate from Facebuko)
1. Create a project. Copy the URL and anon key into `.env` (see `.env.example`).
2. Authentication → Users → **Add user** (your email + password). Then disable "Allow new users to sign up" under Sign In / Providers, so only you can log in.
3. SQL Editor: first add two Vault secrets, then run `supabase/migrations/0001_init.sql`:
   ```sql
   select vault.create_secret('https://YOUR-PROJECT.supabase.co', 'project_url');
   select vault.create_secret('a-long-random-string', 'reminder_secret');
   ```
4. Deploy functions (`npm i -g supabase`, `supabase login`, `supabase link --project-ref YOUR-REF`):
   ```
   supabase secrets set RESEND_API_KEY=re_xxxx MAIL_FROM="Daily Tracker <reminder@jonasrookie.com>" REMINDER_SECRET=<same random string> APP_URL=https://jonasrookie.com
   supabase functions deploy daily-reminder
   supabase functions deploy health-ingest
   ```
   Get the Resend API key at resend.com (free plan) after adding and verifying the jonasrookie.com domain; reminders go to the address saved in Settings.
5. Sign in to the app → Settings → set your reminder email and timezone.

The reminder runs daily at 13:00 UTC (21:00 Manila); change it in the `cron.schedule` call.

## 2. Run locally
```
npm install
copy .env.example .env   # fill in values
npm run dev
```

## 3. Deploy (GitHub + Cloudflare Pages)
1. Push this folder to a **private** GitHub repo.
2. Cloudflare → Workers & Pages → Create → Pages → connect the repo. Build command `npm run build`, output `dist`, env vars `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Pages project → Custom domains → add `jonasrookie.com` (and optionally `www.jonasrookie.com`). If the domain isn't on Cloudflare yet, add it as a new site (Free plan) and change the nameservers at your registrar to the two Cloudflare gives you; Pages then creates the DNS records automatically. Facebuko is unaffected.

## Apple Health
Apple exposes HealthKit only on-device, with no web API. Create an iOS Shortcut (run daily via Automation) that uses "Find Health Samples" (weight, sleep, steps, active energy, exercise minutes) and "Get Contents of URL" (POST, JSON) to the `health-ingest` endpoint shown in Settings, with your token.

## Security
All tables use RLS (`user_id = auth.uid()`); the anon key is safe to ship. Keep signups disabled. Treat the ingest token as a password.


