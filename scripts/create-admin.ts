/**
 * Creates an admin account. Run once to make the first admin:
 *
 *   ADMIN_NAME="Jane Cruz" ADMIN_EMAIL=jane@example.com ADMIN_PASSWORD='…' npm run admin:create
 *
 * Later admins are added from /admin/admins inside the app.
 */
try {
  process.loadEnvFile(".env.local")
} catch {
  // Use the shell environment.
}

async function main() {
  const name = process.env.ADMIN_NAME?.trim()
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD

  if (!name || !email || !password) {
    throw new Error("Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD.")
  }
  if (password.length < 10) {
    throw new Error("ADMIN_PASSWORD must be at least 10 characters.")
  }

  const { auth } = await import("../lib/auth")
  const { db } = await import("../db")
  const { auditLog } = await import("../db/schema")

  // Called with no request headers, the admin plugin allows this from the server.
  const { user } = await auth.api.createUser({
    body: { name, email, password, role: "admin" },
  })

  await db.insert(auditLog).values({
    actorId: null,
    actorName: "Setup script",
    action: "add_admin",
    summary: `Created admin ${user.name} (${user.email})`,
  })

  console.log(`Admin created: ${user.name} <${user.email}>`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
