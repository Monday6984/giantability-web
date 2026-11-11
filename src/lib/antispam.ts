import { promises as dns } from 'node:dns'

/**
 * Bot checks for the public forms (newsletter signup and Partner enquiries). Layers, cheapest first:
 *  1. Trap field: a field people never see; bots that fill in every field give themselves away.
 *  2. Script check: the form's script stamps when the form appeared. Bots that post the form
 *     directly (without running the page) have no stamp; bots that submit within seconds are too fast.
 *  3. Cloudflare Turnstile (free, usually invisible) when TURNSTILE_SECRET_KEY is set.
 * Email addresses must also belong to a domain that can receive mail.
 */

export type Verdict = { ok: true } | { ok: false; bot: true } | { ok: false; bot: false; message: string }

const MIN_MS = 2500 // faster than a person can type an address and press the button
const MAX_MS = 24 * 3600_000 // a form left open for more than a day is stale

export async function checkHuman(form: FormData, ip: string | null): Promise<Verdict> {
  // 1. Trap fields (the old name stays for pages still open in someone's browser).
  if (String(form.get('website') ?? '') || String(form.get('company_url') ?? '')) return { ok: false, bot: true }

  // 2. Stamped by the form's script when it appeared (base 36 milliseconds).
  const stamp = parseInt(String(form.get('t') ?? ''), 36)
  const age = Date.now() - stamp
  if (!Number.isFinite(stamp) || age < MIN_MS) return { ok: false, bot: true }
  if (age > MAX_MS) return { ok: false, bot: false, message: 'This form has expired. Please refresh the page and try again.' }

  // 3. Cloudflare Turnstile.
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (secret) {
    const token = String(form.get('cf-turnstile-response') ?? '')
    if (!token) return { ok: false, bot: false, message: 'Please wait a moment for the security check, then try again.' }
    try {
      const body = new URLSearchParams({ secret, response: token })
      if (ip) body.set('remoteip', ip)
      const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(8000),
      })
      const data = (await res.json()) as { success?: boolean }
      if (!data.success) return { ok: false, bot: true }
    } catch {
      // Cloudflare unreachable: don't lock real people out; the other checks still apply.
      console.warn('[antispam] Turnstile verification unavailable')
    }
  }
  return { ok: true }
}

/** False only when the address's domain definitely can't receive email. */
export async function domainAcceptsMail(email: string) {
  if (process.env.ANTISPAM_SKIP_DNS === '1') return true // local testing without DNS
  const domain = email.split('@')[1]
  if (!domain) return false
  const lookup = async () => {
    try {
      return (await dns.resolveMx(domain)).length > 0
    } catch (err) {
      const code = (err as { code?: string }).code
      if (code === 'ENOTFOUND' || code === 'ENODATA') {
        // No mail servers listed: a domain with its own address can still take mail.
        try {
          return (await dns.resolve4(domain)).length > 0
        } catch {
          return false
        }
      }
      return true // DNS trouble on our side: don't block a real person
    }
  }
  return Promise.race([lookup(), new Promise<boolean>((ok) => setTimeout(() => ok(true), 3000))])
}
