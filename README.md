# Project C.L.E.A.R

Centralized Ledger for Educational Accountability and Reporting: the CICS
Student Council's public record of every peso collected and spent.

Anyone can pick an academic year and semester and see the balance, spending
by category, month-by-month totals, every transaction with its receipt link,
and what each council event cost. The site is read-only and has no sign-in.

## Managed from the CICS Membership console

C.L.E.A.R has no admin site of its own. Officers add, edit and delete
transactions and events, and review the activity log, in the CICS Membership
console ([cics-membership-admin](https://github.com/cicsbalayan/cics-membership-admin),
sidebar → Ledger). `/admin` here redirects there.

## One database with the CICS membership app

C.L.E.A.R reads the CICS membership database (Neon `odd-cherry-00063278`,
database `membership`): tables `ledger_transaction` and `ledger_event`.

- **cics-membership-admin owns the schema.** Its `lib/db/ledger-schema.ts`
  defines the ledger tables and its `drizzle/` folder migrates them.
  `db/schema.ts` here only mirrors what this site reads. To change a ledger
  table, change it there, migrate, then update the mirror here.
- **Freshness.** Public reads are cached (`lib/queries.ts`, tag `ledger`).
  After every change the console calls `POST /api/v1/revalidate` with
  `Authorization: Bearer $MEMBERSHIP_API_KEY`, which expires the tag. If that
  call ever fails, the cache still expires within the hour.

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
React Three Fiber for the chain view, Tailwind CSS 4.

## Security model

- Nothing here writes to the database. The only endpoints are the two keyed
  APIs for the console: `GET /api/v1/membership-payments` and
  `POST /api/v1/revalidate`, both off until `MEMBERSHIP_API_KEY` is set.
- Public queries never select payer SR codes or who made a change.

## Local setup

```bash
cp .env.example .env.local      # fill in DATABASE_URL
npm install
npm run dev
```

Point `DATABASE_URL` at a Neon branch of the membership database, never at
production: `neon branches create --project-id odd-cherry-00063278`. To try
edits end to end, run the console against the same branch with
`CLEAR_API_URL=http://localhost:3000` and the same key.

## Deploying

Pushes to `main` on [cicsbalayan/project-clear](https://github.com/cicsbalayan/project-clear)
deploy to production at https://cics-project-clear.vercel.app (Vercel
project `cics-project-clear`, region `sin1`, next to the Neon database in
`ap-southeast-1`). Other branches get preview deployments.

Production needs `DATABASE_URL` and `MEMBERSHIP_API_KEY` set in the Vercel
project's environment variables (already configured).
Preview deployments have no database variables on purpose, so they can't
touch production data.

Schema changes go through cics-membership-admin (see above): migrate
production there first, then merge the matching `db/schema.ts` change here.
