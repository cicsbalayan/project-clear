import { neon } from "@neondatabase/serverless"
import { drizzle } from "drizzle-orm/neon-http"

import * as schema from "./schema"

const url = process.env.DATABASE_URL

if (!url && process.env.NODE_ENV !== "test") {
  console.warn(
    "DATABASE_URL is not set. Add the Neon connection string to .env.local (see README)."
  )
}

/**
 * Stateless HTTP queries: nothing to pool or leak on serverless. Without a
 * DATABASE_URL the app still builds; queries fail with a connection error.
 */
export const db = drizzle(
  neon(url ?? "postgresql://unset:unset@db.invalid/unset"),
  { schema }
)
