import type { GlobalConfig } from 'payload'

import { isAdmin, isLoggedIn } from '../access'

/** How many emails went out recently (src/lib/mail-quota.ts). Hidden; kept by the site itself. */
export const MailQuota: GlobalConfig = {
  slug: 'mail-quota',
  label: 'Email allowance',
  admin: { hidden: true },
  access: { read: isLoggedIn, update: isAdmin },
  fields: [{ name: 'log', type: 'json' }],
}
