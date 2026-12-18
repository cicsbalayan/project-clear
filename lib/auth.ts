import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { nextCookies } from "better-auth/next-js"
import { admin } from "better-auth/plugins"
import { adminAc, userAc } from "better-auth/plugins/admin/access"

import { db } from "@/db"
import { account, rateLimit, session, user, verification } from "@/db/schema"

/**
 * Admin-only auth over the CICS membership app's accounts (same database,
 * same user table). There is no sign-up here. Console admins (role "admin")
 * sign in with their console password; ledger officers (role "ledger") are
 * added from /admin/admins. Students' accounts can't open /admin.
 */
export const auth = betterAuth({
  appName: "Project C.L.E.A.R",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification, rateLimit },
    // The Neon HTTP driver has no interactive transactions.
    transaction: false,
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
  },
  session: {
    expiresIn: 60 * 60 * 12, // 12 hours
    updateAge: 60 * 60, // refresh at most hourly
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
    },
  },
  plugins: [
    admin({
      // "ledger" officers get no Better Auth admin powers (they can't list
      // or edit the membership app's users); /admin checks roles itself.
      roles: { admin: adminAc, user: userAc, ledger: userAc },
    }),
    nextCookies(),
  ],
})

export type Session = typeof auth.$Infer.Session
