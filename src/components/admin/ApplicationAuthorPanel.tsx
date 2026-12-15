'use client'

import { useDocumentInfo, useFormFields, useFormModified } from '@payloadcms/ui'
import Link from 'next/link'
import React, { useState } from 'react'

const box: React.CSSProperties = {
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: 8,
  padding: 16,
  marginBottom: 20,
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  background: 'var(--theme-elevation-50)',
}
const muted: React.CSSProperties = { margin: 0, fontSize: 13, color: 'var(--theme-elevation-600)', lineHeight: 1.45 }

/** Applications edit screen, sidebar: turn an application into a credited Author profile in one click. */
export function ApplicationAuthorPanel() {
  const { id } = useDocumentInfo()
  const modified = useFormModified()
  const authorProfile = useFormFields(([f]) => f.authorProfile?.value as string | number | null | undefined)
  const status = useFormFields(([f]) => (f.status?.value as string | undefined) ?? 'new')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  if (!id) return null

  if (authorProfile) {
    return (
      <div style={box}>
        <strong>Author profile</strong>
        <p style={muted}>Already created from this application.</p>
        <Link className="btn btn--size-small btn--style-secondary" style={{ margin: 0 }} href={`/admin/collections/authors/${authorProfile}`}>
          Open author profile
        </Link>
      </div>
    )
  }

  return (
    <div style={box}>
      <strong>Author profile</strong>
      <p style={muted}>
        Creates an Author profile from this application&apos;s name, position and photo, so they can be
        credited on posts. {status !== 'accepted' && 'Usually done once an application is accepted.'}
      </p>
      {modified && (
        <p style={{ ...muted, color: 'var(--theme-warning-500, #b26b00)' }}>Save your changes first.</p>
      )}
      <button
        type="button"
        className="btn btn--size-small btn--style-primary"
        style={{ margin: 0 }}
        disabled={busy || modified}
        onClick={async () => {
          setBusy(true)
          setErr('')
          try {
            const res = await fetch(`/api/contributor-applications/${id}/create-author`, {
              method: 'POST',
              credentials: 'include',
            })
            const data = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(data.error ?? `Server error (${res.status})`)
            window.location.reload()
          } catch (e) {
            setErr(String((e as Error).message))
            setBusy(false)
          }
        }}
      >
        {busy ? 'Creating…' : 'Create author profile'}
      </button>
      {err && (
        <p role="alert" style={{ margin: 0, fontSize: 13, color: 'var(--theme-error-500)' }}>
          {err}
        </p>
      )}
    </div>
  )
}
