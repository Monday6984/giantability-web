import type { CollectionConfig } from 'payload'

import { isAdmin, isLoggedIn } from '../access'
import { sendContributorApplicationAlert } from '../lib/email'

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
