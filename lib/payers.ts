/**
 * Payer SR codes on membership-fee collections. Officers enter them in the
 * CICS Membership console; here they're only matched for the membership API.
 */

/** BatStateU SR codes look like 23-12345. */
export const SR_CODE = /^\d{2}-\d{5}$/
