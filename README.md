# Click Arena

A bilingual, permanent work leaderboard. Human visitors can repeatedly boost the work they like; every accepted click is stored as an event and contributes to the all-time ranking. External work visits, site page views, anonymous visitors, sessions, and live presence are measured separately.

## Stack

- Next.js 16, React 19, TypeScript
- shadcn/ui (Radix Nova) and Lucide Icons
- PostgreSQL, Drizzle ORM
- Motion for ranked-list transitions and click feedback
- Cheerio with DNS/private-network checks for general-site cards
- Vitest, ESLint, TypeScript checks

## Local setup

```bash
cp .env.example .env.local
createdb bidstarter
npm install
npm run db:setup
npm run dev
```

Open `http://localhost:3000`.

## Commands

```bash
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
npm run db:generate
npm run db:migrate
npm run db:seed
```

## Product behavior

- Supported cards: GitHub repository/profile, Xiaohongshu post/profile, X post/profile, and general websites.
- Ranking: accepted boosts descending; when tied, the earlier work to reach that total ranks first.
- Boosts: repeated human clicks are allowed, interaction IDs are idempotent, and obvious burst/replay traffic is stored but excluded.
- Analytics: site PV/UV, anonymous sessions, live presence, boosts, and each link target's total/unique visits.
- Support/donation: intentionally absent from the current UI and API. Keep `SUPPORT_ENABLED=false` until the future Alipay and WeChat QR assets are supplied.

## Supabase production backend

Use Supabase Postgres as the managed production database and keep the existing
Next.js route handlers as the server-only API layer:

- `DATABASE_URL`: Supabase Transaction Pooler connection on port `6543` for
  Vercel/serverless runtime queries.
- `DIRECT_URL`: Supabase Direct or Session connection on port `5432` for
  Drizzle migrations.
- `VISITOR_HASH_SALT`: a long random production secret.
- `AUTO_APPROVE_SUBMISSIONS=true` adds new submissions to the arena immediately.
- `SUPPORT_ENABLED=false` until donation QR assets are supplied.

Run `npm run db:migrate` and `npm run db:seed` once against the Supabase project,
then add the same runtime variables to Vercel. The seed command only initializes
zero-valued site counters; it never inserts sample listings. Database credentials
stay server-only and must never use a `NEXT_PUBLIC_` prefix.
