# AOWP — Adaptive Organizational Workflow Platform

A full-stack platform for managing the operational layer of an organization: projects, teams, people, proposals, workflows, knowledge, and reports — all in one place.

**Live:** https://aowp-eight.vercel.app

---

## Stack

| Layer | Tech |
|-------|------|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Database | PostgreSQL via Supabase |
| ORM | Prisma 7 (driver adapter) |
| Auth | OTP email (magic link) via Resend |
| Deployment | Vercel (auto-deploy on push to `main`) |
| Styling | Tailwind CSS + CSS variables design system |

## Modules

- **Dashboard** — KPI tiles, activity feed, quick actions
- **Projects** — Kanban board, task management, blockers, budget, timeline
- **People** — Member profiles, invites, workload view
- **Teams** — Team management with member assignment
- **Proposals** — Bottom-up and top-down proposals with review workflows
- **Workflows** — Visual step builder, trigger/schedule config, instance runner
- **Knowledge** — Internal knowledge base with classification and tagging
- **Reports** — Saved report configs with scheduled runs and export
- **Settings** — Org config, roles, retention policies, integrations

## Getting started locally

```bash
# Install dependencies
npm install

# Copy env template and fill in values
cp .env.example .env.local

# Push schema to your database
npx prisma db push

# Seed demo data
npx prisma db seed

# Start dev server
npm run dev
```

Open http://localhost:3000. Log in with `demo@aowp.dev` and OTP `123456`.

## Environment variables

See `.env.example` for the full list. Required:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Postgres connection string (pooler) |
| `DIRECT_URL` | Postgres direct connection (for migrations) |
| `SESSION_SECRET` | Random 32-char string for session signing |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Email (Resend SMTP recommended) |
| `EMAIL_FROM` | Sender address |
| `NEXT_PUBLIC_APP_URL` | Public URL of the deployment |

## Deployment

Pushes to `main` auto-deploy to Vercel. The Supabase database and Resend email provider are already wired up for the production environment.

For schema changes, run `npx prisma db push` against the production database before deploying.
