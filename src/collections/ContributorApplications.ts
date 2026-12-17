import type { CollectionConfig, Endpoint, PayloadRequest } from 'payload'

import { isAdmin, isLoggedIn } from '../access'
import { sendContributorApplicationAlert } from '../lib/email'

const POSITION_ROLE: Record<string, string> = {
  reporter: 'Reporter',
  contributor: 'Contributor',
  marketer: 'Marketer',
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const idOf = (req: PayloadRequest) => String(req.routeParams?.id ?? '')

// Turns an accepted application into an Author profile (name, role, photo) in one click,
// instead of someone re-typing the same details a second time. See ApplicationAuthorPanel.
const createAuthor: Endpoint = {
  path: '/:id/create-author',
  method: 'post',
  handler: async (req) => {
    if (!req.user) return json({ error: 'Log in first.' }, 401)
    const app = await req.payload.findByID({ collection: 'contributor-applications', id: idOf(req), depth: 0, req })
    if (app.authorProfile) return json({ error: 'An author profile already exists for this application.' }, 409)
    const author = await req.payload.create({
      collection: 'authors',
      data: {
        name: app.fullName || [app.firstName, app.lastName].filter(Boolean).join(' '),
        role: POSITION_ROLE[app.position] ?? app.position,
        photo: app.photo ?? undefined,
        bio: app.notes || undefined,
      },
      req,
    })
    await req.payload.update({
      collection: 'contributor-applications',
      id: idOf(req),
      data: { authorProfile: author.id },
      req,
    })
    return json({ ok: true, authorId: author.id })
  },
}

export const ContributorApplications: CollectionConfig = {
  slug: 'contributor-applications',
  admin: {
    useAsTitle: 'fullName',
    group: 'Inbox',
    defaultColumns: ['fullName', 'position', 'email', 'status', 'createdAt'],
    description: 'Sign-ups from the "Write for us" page: reporters, contributors and marketers who want to join.',
  },
  defaultSort: '-createdAt',
  access: {
    read: isLoggedIn,
    create: isLoggedIn, // the public form saves through a server action
    update: isLoggedIn,
    delete: isAdmin,
  },
  endpoints: [createAuthor],
  fields: [
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'new',
      options: [
        { label: 'New', value: 'new' },
        { label: 'Contacted', value: 'contacted' },
        { label: 'Accepted', value: 'accepted' },
        { label: 'Declined', value: 'declined' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'authorProfile',
      type: 'relationship',
      relationTo: 'authors',
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Set automatically by the "Create author profile" button below.',
      },
    },
    {
      name: 'createAuthorPanel',
      type: 'ui',
      admin: { position: 'sidebar', components: { Field: '@/components/admin/ApplicationAuthorPanel#ApplicationAuthorPanel' } },
    },
    {
      // Shown as the admin list title; kept in sync with firstName/lastName on save.
      name: 'fullName',
      type: 'text',
      admin: { hidden: true },
    },
    {
      type: 'row',
      fields: [
        { name: 'firstName', type: 'text', required: true },
        { name: 'lastName', type: 'text', required: true },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'gender',
          type: 'select',
          required: true,
          options: [
            { label: 'Female', value: 'female' },
            { label: 'Male', value: 'male' },
            { label: 'Other / prefer not to say', value: 'other' },
          ],
        },
        {
          name: 'position',
          type: 'select',
          required: true,
          options: [
            { label: 'Reporter', value: 'reporter' },
            { label: 'Contributor', value: 'contributor' },
            { label: 'Marketer', value: 'marketer' },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'email', type: 'email', required: true },
        { name: 'phone', label: 'Phone / WhatsApp', type: 'text', required: true },
      ],
    },
    {
      name: 'photo',
      type: 'upload',
      relationTo: 'media',
      admin: { description: 'Required on the public form. Shown with their name at the end of posts once they\'re credited as an author.' },
    },
    { name: 'notes', label: 'Internal notes', type: 'textarea', admin: { description: 'Only staff see this.' } },
  ],
  hooks: {
    beforeChange: [
      ({ data }) => {
        if (data?.firstName || data?.lastName) {
          data.fullName = [data.firstName, data.lastName].filter(Boolean).join(' ')
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, operation, req }) => {
        if (operation !== 'create') return
        try {
          await sendContributorApplicationAlert(doc)
        } catch (err) {
          req.payload.logger.error({ err, msg: 'Contributor application alert email failed' })
        }
      },
    ],
  },
}
