# HackTrack — Centralized Hackathon Discovery & Tracking Platform

HackTrack aggregates **live, real-world hackathons** from **Devpost**, **Unstop**, **Devfolio**, and verified college/organiser submissions into one clean dashboard with location-based discovery, honest registration tracking, calendar planning, and timezone-aware deadline reminders.

> **Zero fake data guarantee:** `prisma/seed.ts` inserts NO fabricated hackathons. It initializes taxonomy, source connectors, and runs the live ingestion pipeline against real public APIs.

## Tech Stack
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Leaflet + OpenStreetMap
- **Backend:** Next.js Route Handlers, Zod validation, HTTP-only DB-backed sessions (`scrypt` password hashing), sliding-window rate limiting
- **Database:** Prisma ORM (SQLite local dev out of the box; turnkey `prisma/schema.postgresql.prisma` + `prisma/supabase_rls.sql` for Supabase PostgreSQL production)
- **Email & Scheduling:** Resend (`RESEND_API_KEY`) + Vercel Cron (`/api/cron/ingest` every 6h, `/api/cron/process-reminders` every 30m)
- **Auth:** Email/Password + Forgot/Reset Password + Google OAuth 2.0 (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`)

## Quick Start (Local)
```bash
npm install
npx prisma db push
npx prisma generate
npx tsx prisma/seed.ts   # Seeds sources, admin account & runs LIVE ingestion from Devpost/Unstop/Devfolio
npm run dev
```

Bootstrap admin credentials (configured via `.env` / defaults in `prisma/seed.ts`):
- Email: `admin@hacktrack.local`
- Password: `HackTrackAdmin#2026` *(change immediately in production)*

## Switching to Supabase PostgreSQL (Production)
1. Copy `prisma/schema.postgresql.prisma` over `prisma/schema.prisma`.
2. Set `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) in Vercel / `.env`.
3. Run `npx prisma generate && npx prisma db push`.
4. Apply `prisma/supabase_rls.sql` in the Supabase SQL Editor.
5. Configure `SESSION_SECRET`, `CRON_SECRET`, `RESEND_API_KEY`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`.

## Core Routes
- `/` — Marketing landing page with live DB counts
- `/dashboard` — Personalized stats, live sources, trending, closing soon, near city, college, online
- `/explore` — Full discovery engine with multi-facet filters & sorting
- `/near-me` — City selector + interactive OpenStreetMap venue pins + local/regional/online bands
- `/hackathons/[slug]` — Full detail view, FAQs, verified attribution, Save vs Register separation, notes & custom reminders
- `/my-hackathons` — Personal tracker (`Saved`, `Planning`, `Registered`, `Upcoming`, `Ongoing`, `Completed`, `Missed`) + Add External Hackathon
- `/calendar` — Monthly calendar plotting registration deadlines & event dates
- `/notifications` — In-app notification inbox & scheduled reminders manager
- `/profile` — Student profile (college, degree, year, city, state, interests, preferred mode)
- `/settings` — Light/Dark theme, timezone, email/in-app/push reminder preferences
- `/organiser` — College & club portal with image upload, tracking views/saves, and admin verification workflow
- `/admin` — Source manager, live sync trigger, sync logs, duplicate detection, approval queue, reports & user management
