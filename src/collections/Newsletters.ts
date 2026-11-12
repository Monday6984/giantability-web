import { ValidationError, type CollectionConfig, type Endpoint, type PayloadRequest } from 'payload'

import { isAdmin, isLoggedIn } from '../access'

/**
 * One-off emails to the mailing list, written from blocks (text, image, button, posts, divider).
 * Preview, test and send from the panel on the right of the edit screen (NewsletterSendPanel).
 * Sending is handled in src/lib/newsletter.ts.
 */

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const idOf = (req: PayloadRequest) => String(req.routeParams?.id ?? '')

const preview: Endpoint = {
  path: '/:id/preview',
  method: 'get',
  handler: async (req) => {
    if (!req.user) return json({ error: 'Log in first.' }, 401)
    const { buildNewsletter } = await import('../lib/newsletter')
    const doc = await req.payload.findByID({ collection: 'newsletters', id: idOf(req), depth: 2, req })
    const email = (await buildNewsletter(req.payload, doc))(req.user.email ?? 'you@example.com')
    const banner = `<div style="font-family:Arial;background:#111318;color:#fff;padding:10px 16px;font-size:13px">Preview · Subject: <strong>${(email.subject || '(no subject)').replace(/</g, '&lt;')}</strong></div>`
    return new Response(email.html.replace(/<body([^>]*)>/, `<body$1>${banner}`), {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    })
  },
}

const test: Endpoint = {
  path: '/:id/test',
  method: 'post',
  handler: async (req) => {
    if (!req.user) return json({ error: 'Log in first.' }, 401)
    const { emailEnabled, sendEmail } = await import('../lib/email')
    const { buildNewsletter } = await import('../lib/newsletter')
    const { recordSent, remainingToday } = await import('../lib/mail-quota')
    if (!emailEnabled()) return json({ error: 'Email isn’t connected yet (RESEND_API_KEY).' }, 400)
    const body = (await req.json?.().catch(() => ({}))) as { to?: string }
    const to = (body?.to || req.user.email || '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return json({ error: 'Enter a valid email address for the test.' }, 400)
    if ((await remainingToday(req.payload)) < 1) return json({ error: 'Today’s email allowance is used up. Try again tomorrow.' }, 429)
    const doc = await req.payload.findByID({ collection: 'newsletters', id: idOf(req), depth: 2, req })
    const email = (await buildNewsletter(req.payload, doc))(to)
    await sendEmail({ ...email, subject: `[Test] ${email.subject}` })
    await recordSent(req.payload, 1)
    return json({ ok: true, to })
  },
}

const send: Endpoint = {
  path: '/:id/send',
  method: 'post',
  handler: async (req) => {
    if (!req.user) return json({ error: 'Log in first.' }, 401)
    const { emailEnabled } = await import('../lib/email')
    const { sendNewsletters, waitingFor } = await import('../lib/newsletter')
    const { remainingToday, dailyLimit } = await import('../lib/mail-quota')
    if (!emailEnabled()) return json({ error: 'Email isn’t connected yet (RESEND_API_KEY).' }, 400)
    const id = idOf(req)
    const doc = await req.payload.findByID({ collection: 'newsletters', id, depth: 0, req })
    if (doc.status && doc.status !== 'draft') return json({ error: 'This newsletter has already been sent.' }, 409)
    if (!doc.content?.length) return json({ error: 'Add some content first.' }, 400)
    const recipients = await waitingFor(req.payload, id)
    if (!recipients) return json({ error: 'There are no active subscribers to send to.' }, 400)

    await req.payload.update({
      collection: 'newsletters',
      id,
      data: { status: 'sending', startedAt: new Date().toISOString(), recipients, sentCount: 0, sentBy: req.user.email },
      context: { system: true },
    })
    // Send what today's allowance allows now (after any newsletter already going out); the rest follow daily.
    const { sent } = await sendNewsletters(req.payload)
    const after = await req.payload.findByID({ collection: 'newsletters', id, depth: 0 })
    return json({
      ok: true,
      status: after.status,
      recipients,
      sent: after.sentCount ?? 0,
      sentNow: sent,
      leftToday: await remainingToday(req.payload),
      perDay: dailyLimit(),
    })
  },
}

// Sending details: set by the site, never typed in.
const system = { update: () => false, create: () => false }

export const Newsletters: CollectionConfig = {
  slug: 'newsletters',
  labels: { singular: 'Newsletter', plural: 'Newsletters' },
  admin: {
    useAsTitle: 'subject',
    group: 'Inbox',
    defaultColumns: ['subject', 'status', 'sentCount', 'recipients', 'startedAt'],
    description:
      'One-off emails to everyone on the mailing list. Build it from blocks, preview it, send yourself a test, then send. Newsletters go out within the free daily allowance (about 90 emails a day); bigger lists receive them over a few days.',
  },
  defaultSort: '-createdAt',
  access: { read: isLoggedIn, create: isLoggedIn, update: isLoggedIn, delete: isAdmin },
  endpoints: [preview, test, send],
  hooks: {
    beforeChange: [
      // Once sending has started, the email can't be changed (some people already have it).
      ({ data, originalDoc, context, operation, req }) => {
        if (operation === 'create' && !context.system) return { ...data, status: 'draft', sentCount: 0 }
        if (operation === 'update' && !context.system && originalDoc?.status && originalDoc.status !== 'draft') {
          throw new ValidationError({
            collection: 'newsletters',
            req,
            errors: [
              {
                path: 'subject',
                message:
                  'This newsletter has already gone out, so it can’t be changed. To send an updated version, use ⋯ → Duplicate and send the copy.',
              },
            ],
          })
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'subject', type: 'text', required: true, maxLength: 150 },
    {
      name: 'preheader',
      label: 'Preview text',
      type: 'text',
      maxLength: 140,
      admin: { description: 'Optional. The short line many inboxes show next to the subject.' },
    },
    {
      name: 'content',
      type: 'blocks',
      required: true,
      minRows: 1,
      admin: { initCollapsed: false },
      blocks: [
        {
          slug: 'text',
          labels: { singular: 'Text', plural: 'Text' },
          fields: [{ name: 'text', type: 'richText', required: true }],
        },
        {
          slug: 'image',
          labels: { singular: 'Image', plural: 'Images' },
          fields: [
            { name: 'image', type: 'upload', relationTo: 'media', required: true, filterOptions: { mimeType: { contains: 'image' } } },
            { name: 'caption', type: 'text' },
            { name: 'link', type: 'text', admin: { description: 'Optional: where a click on the image goes, e.g. /magazine or https://…' } },
          ],
        },
        {
          slug: 'button',
          labels: { singular: 'Button', plural: 'Buttons' },
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'label', type: 'text', required: true, admin: { description: 'e.g. Read the full story' } },
                { name: 'link', type: 'text', required: true, admin: { description: 'e.g. /blog/my-post or https://…' } },
              ],
            },
          ],
        },
        {
          slug: 'posts',
          labels: { singular: 'Posts', plural: 'Posts' },
          fields: [
            { name: 'heading', type: 'text', defaultValue: 'Latest from Giantability' },
            {
              name: 'posts',
              type: 'relationship',
              relationTo: 'posts',
              hasMany: true,
              maxRows: 6,
              admin: { description: 'Choose posts, or leave empty to show the newest ones when the newsletter is sent.' },
            },
            { name: 'count', label: 'How many newest posts', type: 'number', defaultValue: 3, min: 1, max: 6, admin: { condition: (_, s) => !s?.posts?.length } },
          ],
        },
        {
          slug: 'divider',
          labels: { singular: 'Divider', plural: 'Dividers' },
          fields: [{ name: 'note', type: 'text', admin: { hidden: true } }],
        },
      ],
    },
    {
      name: 'sendPanel',
      type: 'ui',
      admin: { position: 'sidebar', components: { Field: '@/components/admin/NewsletterSendPanel#NewsletterSendPanel' } },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Sending', value: 'sending' },
        { label: 'Sent', value: 'sent' },
      ],
      access: system,
      admin: { position: 'sidebar', readOnly: true },
    },
    { name: 'recipients', type: 'number', access: system, admin: { position: 'sidebar', readOnly: true, description: 'Subscribers when sending started.' } },
    { name: 'sentCount', label: 'Sent', type: 'number', defaultValue: 0, access: system, admin: { position: 'sidebar', readOnly: true } },
    { name: 'startedAt', type: 'date', access: system, admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'finishedAt', type: 'date', access: system, admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'sentBy', type: 'text', access: system, admin: { position: 'sidebar', readOnly: true } },
  ],
}
