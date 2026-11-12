/**
 * Resend's free plan sends 100 emails a day. Every bulk send (magazine announcements, newsletters,
 * weekly round-ups, test emails) records itself here, and each new send only uses what is left of
 * the allowance over the last 24 hours, so an afternoon newsletter and the next morning's run can
 * never add up to more than the plan allows.
 */
import type { Payload } from 'payload'

const DAY = 24 * 3600_000
type Entry = [at: number, count: number]

/** The daily allowance the site keeps to (a little under Resend's 100, leaving room for enquiry alerts). */
export const dailyLimit = () => Math.max(1, Math.min(100, Number(process.env.DAILY_EMAIL_LIMIT) || 90))

async function recent(payload: Payload): Promise<Entry[]> {
  const g = await payload.findGlobal({ slug: 'mail-quota', depth: 0, overrideAccess: true })
  const log = Array.isArray(g.log) ? (g.log as Entry[]) : []
  const since = Date.now() - DAY
  return log.filter((e) => Array.isArray(e) && e[0] > since)
}

/** Emails that can still go out now without passing the daily allowance. */
export async function remainingToday(payload: Payload) {
  const used = (await recent(payload)).reduce((n, e) => n + e[1], 0)
  return Math.max(0, dailyLimit() - used)
}

export async function recordSent(payload: Payload, count: number) {
  if (count <= 0) return
  const log = await recent(payload)
  log.push([Date.now(), count])
  await payload.updateGlobal({ slug: 'mail-quota', data: { log }, overrideAccess: true })
}

/** When the next email can go out, if the allowance is used up. */
export async function nextFreeAt(payload: Payload) {
  const log = (await recent(payload)).sort((a, b) => a[0] - b[0])
  return log.length ? new Date(log[0][0] + DAY) : new Date()
}
