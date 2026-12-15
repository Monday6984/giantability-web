'use server'

import { headers } from 'next/headers'

import { checkHuman, domainAcceptsMail } from '@/lib/antispam'
import { payload } from '@/lib/data'

export type FormState = { ok: boolean; message: string } | null

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
const str = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? '').trim().slice(0, max)

const clientIp = async () => (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || null

// A small per-visitor limit (per server instance; the bot checks in src/lib/antispam.ts do the real work).
const recent = new Map<string, number[]>()
async function tooMany(key: string, limit = 5, windowMs = 10 * 60_000) {
  const k = `${key}:${(await clientIp()) ?? 'unknown'}`
  const now = Date.now()
  const hits = (recent.get(k) ?? []).filter((t) => now - t < windowMs)
  hits.push(now)
  recent.set(k, hits)
  return hits.length > limit
}

const SUBSCRIBED = "You're on the list. Look out for our weekly round-up."

export async function subscribe(_prev: FormState, form: FormData): Promise<FormState> {
  const human = await checkHuman(form, await clientIp())
  // Bots get the normal success message, so they don't learn to work around the checks.
  if (!human.ok) return human.bot ? { ok: true, message: SUBSCRIBED } : { ok: false, message: human.message }
  const email = str(form, 'email', 200).toLowerCase()
  if (!isEmail(email)) return { ok: false, message: 'Please enter a valid email address.' }
  if (await tooMany('subscribe')) return { ok: false, message: 'Too many attempts. Please try again later.' }
  if (!(await domainAcceptsMail(email))) {
    return { ok: false, message: "That email address can't receive mail. Please check it and try again." }
  }

  const p = await payload()
  const existing = await p.find({ collection: 'subscribers', where: { email: { equals: email } }, limit: 1, depth: 0 })
  if (existing.docs[0]) {
    if (!existing.docs[0].active) {
      await p.update({ collection: 'subscribers', id: existing.docs[0].id, data: { active: true } })
    }
  } else {
    await p.create({ collection: 'subscribers', data: { email, active: true, source: str(form, 'source', 100) || 'website' } })
  }
  return { ok: true, message: SUBSCRIBED }
}

const TYPES = ['partnership', 'collaboration', 'advertising'] as const

export async function submitEnquiry(_prev: FormState, form: FormData): Promise<FormState> {
  const type = str(form, 'type') as (typeof TYPES)[number]
  const human = await checkHuman(form, await clientIp())
  if (!human.ok) return human.bot ? { ok: true, message: TYPES.includes(type) ? type : 'partnership' } : { ok: false, message: human.message }
  const name = str(form, 'name', 200)
  const email = str(form, 'email', 200)
  const message = str(form, 'message', 5000)
  if (!TYPES.includes(type)) return { ok: false, message: 'Please choose what you are interested in.' }
  if (!name || !message) return { ok: false, message: 'Please add your name and a short message.' }
  if (!isEmail(email)) return { ok: false, message: 'Please enter a valid email address.' }
  if (await tooMany('enquiry', 3)) return { ok: false, message: 'Too many messages. Please email us instead.' }
  if (!(await domainAcceptsMail(email))) {
    return { ok: false, message: "That email address can't receive mail. Please check it and try again." }
  }

  const p = await payload()
  await p.create({
    collection: 'enquiries',
    data: {
      type,
      name,
      email,
      message,
      organisation: str(form, 'organisation', 200) || undefined,
      phone: str(form, 'phone', 50) || undefined,
      status: 'new',
    },
  })
  return { ok: true, message: type }
}

const GENDERS = ['female', 'male', 'other'] as const
const POSITIONS = ['reporter', 'contributor', 'marketer'] as const

export async function submitContributorApplication(_prev: FormState, form: FormData): Promise<FormState> {
  const human = await checkHuman(form, await clientIp())
  if (!human.ok) return human.bot ? { ok: true, message: 'applied' } : { ok: false, message: human.message }
  const firstName = str(form, 'firstName', 100)
  const lastName = str(form, 'lastName', 100)
  const gender = str(form, 'gender') as (typeof GENDERS)[number]
  const position = str(form, 'position') as (typeof POSITIONS)[number]
  const email = str(form, 'email', 200)
  const phone = str(form, 'phone', 50)
  if (!firstName || !lastName) return { ok: false, message: 'Please add your first and last name.' }
  if (!GENDERS.includes(gender)) return { ok: false, message: 'Please select your gender.' }
  if (!POSITIONS.includes(position)) return { ok: false, message: 'Please select a position.' }
  if (!isEmail(email)) return { ok: false, message: 'Please enter a valid email address.' }
  if (!phone) return { ok: false, message: 'Please add a phone number.' }
  if (await tooMany('contributor-application', 3)) return { ok: false, message: 'Too many submissions. Please email us instead.' }
  if (!(await domainAcceptsMail(email))) {
    return { ok: false, message: "That email address can't receive mail. Please check it and try again." }
  }

  const photo = form.get('photo')
  if (photo instanceof File && photo.size > 0) {
    if (!photo.type.startsWith('image/')) return { ok: false, message: 'Please upload the photo as an image file.' }
    if (photo.size > 5 * 1024 * 1024) return { ok: false, message: 'That photo is too large. Please use one under 5MB.' }
  }

  const p = await payload()
  let photoId: number | undefined
  if (photo instanceof File && photo.size > 0) {
    const media = await p.create({
      collection: 'media',
      data: { alt: `${firstName} ${lastName}` },
      file: {
        data: Buffer.from(await photo.arrayBuffer()),
        mimetype: photo.type,
        name: photo.name || 'contributor-photo',
        size: photo.size,
      },
    })
    photoId = media.id
  }
  await p.create({
    collection: 'contributor-applications',
    data: { firstName, lastName, gender, position, email, phone, status: 'new', photo: photoId },
  })
  return { ok: true, message: 'applied' }
}
