# Project C.L.E.A.R

Centralized Ledger for Educational Accountability and Reporting: the CICS
Student Council's public record of every peso collected and spent.

- **Public ledger** (`/`): anyone can pick an academic year and semester and see
  the balance, spending by category, month-by-month totals, and every
  transaction with its receipt link. Read-only; no sign-in.
- **Admin** (`/admin`): signed-in officers add, edit and delete transactions,
  manage admin accounts, and review the activity log.

## One database with the CICS membership app

Since December 2026 C.L.E.A.R has no database of its own. It uses the CICS
membership database (Neon `odd-cherry-00063278`, database `membership`), the
same one as [cics-membership-admin](https://github.com/cicsbalayan/cics-membership-admin)
and the mobile app. The ledger lives in `ledger_transaction`, `ledger_event`
and `ledger_audit_log`; accounts are the membership app's `user` table.

- **cics-membership-admin owns the schema.** Its `lib/db/ledger-schema.ts`
  defines the ledger tables and its `drizzle/` folder migrates them.
  `db/schema.ts` here only mirrors them. To change a ledger table, change it
  there, migrate, then update the mirror here.
- **Who can open `/admin`:** membership console admins (role `admin`) with
  their console email and password, and ledger-only officers (role `ledger`)
  added on `/admin/admins`. Ledger officers can't open the membership
  console, and console admins are added and removed only in the console.
  Students' accounts can't sign in here.
- The console's sidebar links here under Council → Ledger.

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

- No sign-up. Console admins come from the membership console; ledger
  officers are added at `/admin/admins` (a new account, or ledger access for
  an existing membership account, which keeps its own password).
- Every admin page and server action checks the session and an `admin` or
  `ledger` role against the database (`lib/session.ts`, `lib/roles.ts`).
  `proxy.ts` only redirects visitors with no session cookie. Ledger officers
  get no Better Auth admin powers, so they can't list or edit other accounts.
- Sign-in is limited to 5 attempts per minute per IP, tracked in the database
  so it holds across serverless instances.
- All input is validated on the server: dates must fall inside the chosen
  semester and not in the future, amounts are stored as whole centavos, and
  receipt links must be https.
- Every create, edit and delete is written to `ledger_audit_log` in the same
  batch as the change, with before and after copies.

## Local setup

```bash
cp .env.example .env.local      # fill in DATABASE_URL and BETTER_AUTH_SECRET
npm install
npm run dev
```

Point `DATABASE_URL` at a Neon branch of the membership database, never at
production: `neon branches create --project-id odd-cherry-00063278`, then run
cics-membership-admin's `npm run db:migrate` and `npm run admin:create`
against that branch to get the tables and a console admin to sign in with.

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

Schema changes go through cics-membership-admin (see above): migrate
production there first, then merge the matching `db/schema.ts` change here.
