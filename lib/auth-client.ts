"use client"

import { createAuthClient } from "better-auth/react"

/** Used only for sign-in, so requests go through Better Auth's rate limiter. */
export const authClient = createAuthClient()
