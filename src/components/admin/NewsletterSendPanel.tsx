'use client'

import { useAuth, useDocumentInfo, useFormFields, useFormModified } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

const box: React.CSSProperties = {
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: 8,
  padding: 16,
  marginBottom: 20,
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  background: 'var(--theme-elevation-50)',
}
const muted: React.CSSProperties = {
  margin: 0,
  fontSize: 13,
  color: 'var(--theme-elevation-600)',
  lineHeight: 1.45,
}
const input: React.CSSProperties = {
  width: '100%',
  minHeight: 36,
  padding: '0 10px',
  borderRadius: 6,
  border: '1px solid var(--theme-elevation-250)',
  background: 'var(--theme-input-bg)',
  color: 'var(--theme-text)',
  fontSize: 14,
}
const btn = 'btn btn--size-small'

const when = (iso?: string | null) =>
  iso
    ? new Intl.DateTimeFormat('en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Africa/Lagos',
      }).format(new Date(iso))
    : ''

/** Newsletter edit screen, right-hand side: preview, send a test, send to everyone, and progress. */
export function NewsletterSendPanel() {
  const { id } = useDocumentInfo()
  const { user } = useAuth()
  const modified = useFormModified()
  const status = useFormFields(([f]) => (f.status?.value as string | undefined) ?? 'draft')
  const sent = useFormFields(([f]) => (f.sentCount?.value as number | undefined) ?? 0)
  const recipients = useFormFields(([f]) => (f.recipients?.value as number | undefined) ?? 0)
  const startedAt = useFormFields(([f]) => f.startedAt?.value as string | undefined)
  const finishedAt = useFormFields(([f]) => f.finishedAt?.value as string | undefined)

  const [testTo, setTestTo] = useState('')
  const [subscribers, setSubscribers] = useState<number | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => setTestTo((t) => t || user?.email || ''), [user?.email])
  useEffect(() => {
    fetch('/api/subscribers?where[active][equals]=true&limit=1&depth=0', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => setSubscribers(d.totalDocs ?? 0))
      .catch(() => setSubscribers(null))
  }, [])

  const call = async (path: string, body?: object) => {
    const res = await fetch(`/api/newsletters/${id}/${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    })
    const data = await res.json().catch(() => ({ error: `Server error (${res.status})` }))
    if (!res.ok) throw new Error(data.error ?? `Server error (${res.status})`)
    return data
  }

  if (!id) {
    return (
      <div style={box}>
        <strong>Send</strong>
        <p style={muted}>
          Save the newsletter first. Then you can preview it, send yourself a test, and send it to
          the mailing list.
        </p>
      </div>
    )
  }

  if (status !== 'draft') {
    const left = Math.max(0, recipients - sent)
    return (
      <div style={box}>
        <strong>{status === 'sent' ? 'Sent' : 'Sending'}</strong>
        <div
          style={{
            height: 8,
            borderRadius: 999,
            background: 'var(--theme-elevation-150)',
            overflow: 'hidden',
          }}
          aria-hidden="true"
        >
          <div
            style={{
              width: `${recipients ? Math.min(100, (sent / recipients) * 100) : 100}%`,
              height: '100%',
              background: '#E40C48',
            }}
          />
        </div>
        <p style={{ margin: 0 }}>
          {sent.toLocaleString('en-GB')} of {recipients.toLocaleString('en-GB')} subscribers
        </p>
        {status === 'sending' ? (
          <p style={muted}>
            Started {when(startedAt)}. The remaining {left.toLocaleString('en-GB')} go out
            automatically with the daily emails (about 9am Lagos time) within the free allowance
            {left > 90 ? `, over about ${Math.ceil(left / 90)} days` : ''}.
          </p>
        ) : (
          <p style={muted}>Finished {when(finishedAt)}.</p>
        )}
        <a
          className={`${btn} btn--style-secondary`}
          style={{ margin: 0 }}
          href={`/api/newsletters/${id}/preview`}
          target="_blank"
          rel="noreferrer"
        >
          View the email
        </a>
      </div>
    )
  }

  const blocked = modified ? 'Save your changes first.' : ''

  return (
    <div style={box}>
      <strong>Preview and send</strong>
      <a
        className={`${btn} btn--style-secondary`}
        style={{ margin: 0 }}
        href={`/api/newsletters/${id}/preview`}
        target="_blank"
        rel="noreferrer"
      >
        Preview the email
      </a>
      {modified && (
        <p style={{ ...muted, color: 'var(--theme-warning-500, #b26b00)' }}>
          You have unsaved changes. Save before testing or sending.
        </p>
      )}

      {/* Not a <form>: this panel sits inside the admin's own form, and forms can't be nested. */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <label style={{ fontSize: 13 }} htmlFor="nl-test-to">
          Send a test to
        </label>
        <input
          id="nl-test-to"
          type="email"
          value={testTo}
          onChange={(e) => setTestTo(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          style={input}
        />
        <button
          type="button"
          className={`${btn} btn--style-secondary`}
          style={{ margin: 0 }}
          disabled={Boolean(busy) || Boolean(blocked) || !testTo.trim()}
          onClick={async () => {
            setBusy('test')
            setMsg(null)
            try {
              const d = await call('test', { to: testTo })
              setMsg({
                ok: true,
                text: `Test sent to ${d.to}. It can take a minute to arrive (check spam the first time).`,
              })
            } catch (err) {
              setMsg({ ok: false, text: String((err as Error).message) })
            } finally {
              setBusy('')
            }
          }}
        >
          {busy === 'test' ? 'Sending test…' : 'Send test'}
        </button>
      </div>

      <hr
        style={{ border: 0, borderTop: '1px solid var(--theme-elevation-150)', margin: '4px 0' }}
      />

      {!confirming ? (
        <button
          type="button"
          className={`${btn} btn--style-primary`}
          style={{ margin: 0 }}
          disabled={Boolean(busy) || Boolean(blocked) || !subscribers}
          onClick={() => {
            setMsg(null)
            setConfirming(true)
          }}
        >
          Send to all subscribers{subscribers ? ` (${subscribers.toLocaleString('en-GB')})` : ''}
        </button>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p style={{ margin: 0, fontSize: 14 }}>
            Send this to <strong>{subscribers?.toLocaleString('en-GB')}</strong> subscribers? It
            can&apos;t be changed or stopped once it starts.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`${btn} btn--style-primary`}
              style={{ margin: 0 }}
              disabled={Boolean(busy)}
              onClick={async () => {
                setBusy('send')
                try {
                  const d = await call('send')
                  const rest = d.recipients - d.sent
                  setMsg({
                    ok: true,
                    text:
                      rest > 0
                        ? `Sent to ${d.sent} now. The other ${rest} go out with the daily emails.`
                        : `Sent to all ${d.sent} subscribers.`,
                  })
                  setTimeout(() => window.location.reload(), 1800)
                } catch (err) {
                  setMsg({ ok: false, text: String((err as Error).message) })
                  setConfirming(false)
                } finally {
                  setBusy('')
                }
              }}
            >
              {busy === 'send' ? 'Sending…' : 'Yes, send it'}
            </button>
            <button
              type="button"
              className={`${btn} btn--style-secondary`}
              style={{ margin: 0 }}
              disabled={Boolean(busy)}
              onClick={() => setConfirming(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      <p style={muted}>
        About 90 emails go out a day on the free plan. Bigger lists get it over a few days,
        automatically.
      </p>
      {msg && (
        <p
          role={msg.ok ? 'status' : 'alert'}
          style={{
            margin: 0,
            fontSize: 14,
            color: msg.ok ? 'var(--theme-success-500)' : 'var(--theme-error-500)',
          }}
        >
          {msg.text}
        </p>
      )}
    </div>
  )
}
