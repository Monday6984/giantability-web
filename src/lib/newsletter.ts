/**
 * Newsletters written in the admin (Inbox → Newsletters): turning their blocks into an email, and
 * sending them to the mailing list within the daily allowance (src/lib/mail-quota.ts).
 *
 * Sending works like the magazine announcements: each subscriber who has had a newsletter is marked
 * (lastNewsletter), so nobody gets it twice, and whoever is left when the day's allowance runs out
 * gets it on the next daily run. Newsletters go out one at a time, oldest first.
 */
import type { Payload, Where } from 'payload'

import { convertLexicalToHTML, type HTMLConvertersFunction } from '@payloadcms/richtext-lexical/html'

import type { Media, Newsletter, Post } from '@/payload-types'

import { emailEnabled, escape, layout, sendBatch, siteUrl, type Email } from './email'
import { postCardsHtml } from './mailing'
import { recordSent, remainingToday } from './mail-quota'
import { unsubscribeUrl } from './unsubscribe'

type Block = NonNullable<Newsletter['content']>[number]

const abs = (url?: string | null) => (!url ? '' : url.startsWith('http') ? url : `${siteUrl()}${url}`)
const mediaSrc = (m: unknown) => {
  if (!m || typeof m !== 'object') return ''
  const media = m as Media
  return abs(media.sizes?.hero?.url || media.url)
}

const IMG = 'display:block;width:100%;max-width:496px;height:auto;border:0;border-radius:8px'

// Images inside a text block: plain, full-width email images.
const converters: HTMLConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  upload: ({ node }) => {
    const src = mediaSrc((node as { value?: unknown }).value)
    const alt = escape(((node as { value?: { alt?: string } }).value?.alt ?? '') as string)
    return src ? `<img src="${src}" alt="${alt}" width="496" style="${IMG};margin:0 0 16px">` : ''
  },
})

/** Email clients ignore most stylesheets, so text styles are written onto each tag. */
const STYLES: Record<string, string> = {
  p: 'margin:0 0 16px',
  h1: 'margin:0 0 14px;font-size:28px;line-height:1.15',
  h2: 'margin:24px 0 12px;font-size:23px;line-height:1.2',
  h3: 'margin:20px 0 10px;font-size:19px;line-height:1.25',
  h4: 'margin:18px 0 8px;font-size:17px',
  ul: 'margin:0 0 16px;padding-left:22px',
  ol: 'margin:0 0 16px;padding-left:22px',
  li: 'margin:0 0 6px',
  blockquote: 'margin:0 0 16px;padding:4px 0 4px 16px;border-left:3px solid #E40C48;color:#3A3E47;font-style:italic',
  a: 'color:#E40C48;font-weight:bold',
  hr: 'border:0;border-top:1px solid #E3E5EA;margin:24px 0',
}
const inlineStyles = (html: string) =>
  html.replace(/<(p|h[1-4]|ul|ol|li|blockquote|a|hr)(?=[\s>/])([^>]*)>/g, (_m, tag: string, attrs: string) => {
    const style = STYLES[tag]
    if (/\sstyle="/.test(attrs)) return `<${tag}${attrs.replace(/\sstyle="/, ` style="${style};`)}>`
    return `<${tag} style="${style}"${attrs}>`
  })

export const button = (label: string, href: string) =>
  `<p style="margin:8px 0 24px"><a href="${escape(href)}" style="display:inline-block;background:#E40C48;color:#FFFFFF;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">${escape(label)}</a></p>`

/** Absolute link for buttons and images ("/magazine" → https://www.giantability.com/magazine). */
const href = (link?: string | null) => {
  const l = (link ?? '').trim()
  if (!l) return ''
  if (/^(https?:|mailto:|tel:)/i.test(l)) return l
  if (l.startsWith('/')) return `${siteUrl()}${l}`
  return `https://${l}`
}

async function blockHtml(payload: Payload, b: Block): Promise<string> {
  switch (b.blockType) {
    case 'text':
      return b.text ? inlineStyles(convertLexicalToHTML({ data: b.text, converters, disableContainer: true })) : ''
    case 'image': {
      const src = mediaSrc(b.image)
      if (!src) return ''
      const alt = escape((typeof b.image === 'object' && b.image?.alt) || '')
      const img = `<img src="${src}" alt="${alt}" width="496" style="${IMG}">`
      const link = href(b.link)
      return `<div style="margin:0 0 20px">${link ? `<a href="${escape(link)}">${img}</a>` : img}${
        b.caption ? `<p style="margin:8px 0 0;font-size:13px;color:#5A5F6B;text-align:center">${escape(b.caption)}</p>` : ''
      }</div>`
    }
    case 'button':
      return href(b.link) ? button(b.label, href(b.link)) : ''
    case 'posts': {
      let posts = (b.posts ?? []).filter((p): p is Post => typeof p === 'object' && p !== null)
      if (!posts.length) {
        // None chosen: the newest posts at the time of sending.
        const res = await payload.find({
          collection: 'posts',
          where: { and: [{ _status: { equals: 'published' } }, { publishedAt: { less_than_equal: new Date().toISOString() } }] },
          sort: '-publishedAt',
          limit: b.count ?? 3,
          depth: 1,
        })
        posts = res.docs
      }
      if (!posts.length) return ''
      return `${b.heading ? `<h2 style="${STYLES.h2}">${escape(b.heading)}</h2>` : ''}<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${postCardsHtml(posts)}</table>`
    }
    case 'divider':
      return `<hr style="${STYLES.hr}">`
    default:
      return ''
  }
}

const UNSUB = '%%UNSUBSCRIBE%%'

/** The newsletter as an email; call the result with each subscriber's address. */
export async function buildNewsletter(payload: Payload, doc: Newsletter) {
  // Loaded with its images and chosen posts filled in.
  const full = await payload.findByID({ collection: 'newsletters', id: doc.id, depth: 2 })
  const parts = await Promise.all((full.content ?? []).map((b) => blockHtml(payload, b)))
  const preheader = full.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escape(full.preheader)}${'&#847;&zwnj;&nbsp;'.repeat(40)}</div>`
    : ''
  const html = layout(
    `${parts.join('\n')}<p style="margin:28px 0 0;font-size:12px;color:#5A5F6B">You're getting this because you joined the Giantability mailing list. <a href="${UNSUB}" style="color:#5A5F6B">Unsubscribe</a></p>`,
  ).replace(/<body([^>]*)>/, `<body$1>${preheader}`)

  return (to: string): Email => {
    const unsubscribe = unsubscribeUrl(to)
    return { to, unsubscribe, subject: full.subject, html: html.replaceAll(UNSUB, unsubscribe) }
  }
}

const recipientsWhere = (id: number | string): Where => ({
  and: [{ active: { equals: true } }, { or: [{ lastNewsletter: { exists: false } }, { lastNewsletter: { not_equals: id } }] }],
})

/** Subscribers still waiting for this newsletter. */
export const waitingFor = async (payload: Payload, id: number | string) =>
  (await payload.count({ collection: 'subscribers', where: recipientsWhere(id) })).totalDocs

/**
 * Sends newsletters that are going out, oldest first, using at most `budget` emails
 * (default: whatever is left of the daily allowance). Returns how many went out.
 */
export async function sendNewsletters(payload: Payload, budget?: number) {
  if (!emailEnabled()) return { sent: 0, note: 'Email not connected yet (RESEND_API_KEY).' }
  let left = Math.min(budget ?? Infinity, await remainingToday(payload))
  let sent = 0
  while (left > 0) {
    const { docs } = await payload.find({
      collection: 'newsletters',
      where: { status: { equals: 'sending' } },
      sort: 'startedAt',
      limit: 1,
      depth: 2,
    })
    const nl = docs[0]
    if (!nl) break
    const make = await buildNewsletter(payload, nl)
    while (left > 0) {
      const batch = await payload.find({
        collection: 'subscribers',
        where: recipientsWhere(nl.id),
        sort: 'createdAt',
        limit: Math.min(left, 100),
        depth: 0,
      })
      if (!batch.docs.length) break
      await sendBatch(batch.docs.map((s) => make(s.email)))
      await payload.update({
        collection: 'subscribers',
        where: { id: { in: batch.docs.map((s) => s.id) } },
        data: { lastNewsletter: nl.id },
      })
      await recordSent(payload, batch.docs.length)
      left -= batch.docs.length
      sent += batch.docs.length
      await payload.update({
        collection: 'newsletters',
        id: nl.id,
        data: { sentCount: (nl.sentCount ?? 0) + batch.docs.length },
        context: { system: true },
      })
      nl.sentCount = (nl.sentCount ?? 0) + batch.docs.length
    }
    const waiting = await waitingFor(payload, nl.id)
    if (waiting > 0) break // the rest go out on the next daily run
    await payload.update({
      collection: 'newsletters',
      id: nl.id,
      data: { status: 'sent', finishedAt: new Date().toISOString() },
      context: { system: true },
    })
  }
  return { sent }
}
