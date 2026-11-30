# Project C.L.E.A.R

Centralized Ledger for Educational Accountability and Reporting: the CICS
Student Council's public record of every peso collected and spent.

- **Public ledger** (`/`): anyone can pick an academic year and semester and see
  the balance, spending by category, month-by-month totals, and every
  transaction with its receipt link. Read-only; no sign-in.
- **Admin** (`/admin`): signed-in officers add, edit and delete transactions,
  manage admin accounts, and review the activity log.

## Membership-fee payments in the CICS membership app

A collection in the **Membership fees** category has an optional "Students
who paid" box: SR codes, one per line (one student, or a whole section pasted
from the class list). They're stored in `transaction.payer_sr_codes` and are
never shown on the public ledger.

The CICS membership admin calls `GET /api/v1/membership-payments?srCode=23-12345`
with `Authorization: Bearer $MEMBERSHIP_API_KEY` on behalf of a signed-in
student, and the app shows the matching payments under Profile → Payment
history. For a section entry the app shows the total and how many students it
covered. The API is off until `MEMBERSHIP_API_KEY` is set.

## How academic years work

Nothing is set up by hand. A transaction's date decides where it belongs:

| Dates | Filed under |
| --- | --- |
| Aug 1 – Dec 31, 2025 | A.Y. 2025–2026, First semester |
| Jan 1 – May 31, 2026 | A.Y. 2025–2026, Second semester |
| Jun 1 – Jul 31, 2026 | A.Y. 2025–2026, Summer class |

The database computes `academic_year` and `term` from the date (generated
columns), and the app generates the list of academic years from the calendar.
The same rules live in `lib/terms.ts`. Balances carry over: each period opens
with everything collected minus everything spent before it.

## Stack

Next.js 16 (App Router, Cache Components), Neon Postgres through Drizzle ORM,
Better Auth (email and password, admin plugin), Tailwind CSS 4.

## Security model

- No public sign-up. The first admin comes from `npm run admin:create`; admins
  add each other at `/admin/admins`.
- Every admin page and server action checks the session and `admin` role
  against the database (`lib/session.ts`). `proxy.ts` only redirects visitors
  with no session cookie.
- Sign-in is limited to 5 attempts per minute per IP, tracked in the database
  so it holds across serverless instances.
- All input is validated on the server: dates must fall inside the chosen
  semester and not in the future, amounts are stored as whole centavos, and
  receipt links must be https.
- Every create, edit and delete is written to `audit_log` in the same batch as
  the change, with before and after copies.

## Local setup

```bash
cp .env.example .env.local      # fill in DATABASE_URL and BETTER_AUTH_SECRET
npm install
npm run db:migrate              # create tables in Neon
ADMIN_NAME="Your Name" ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-long-password' npm run admin:create
npm run dev
```

After changing `db/schema.ts`, run `npm run db:generate` and commit the new
file in `db/migrations`.

## Deploying

Pushes to `main` on [cicsbalayan/project-clear](https://github.com/cicsbalayan/project-clear)
deploy to production at https://cics-project-clear.vercel.app (Vercel
project `cics-project-clear`, region `sin1`, next to the Neon database in
`ap-southeast-1`). Other branches get preview deployments.

Production needs `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` and
`MEMBERSHIP_API_KEY`
set in the Vercel project's environment variables (already configured).
Preview deployments have no database variables on purpose, so they can't
touch production data.

Schema changes: run `npm run db:generate`, commit the migration, and run
`npm run db:migrate` against production before merging to `main`.
