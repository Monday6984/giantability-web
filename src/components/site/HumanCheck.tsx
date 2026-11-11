'use client'

import { useEffect, useRef, useState } from 'react'

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  remove: (id: string) => void
}
declare global {
  interface Window {
    turnstile?: Turnstile
  }
}

let scriptLoading: Promise<void> | null = null
const loadTurnstile = () => {
  if (window.turnstile) return Promise.resolve()
  scriptLoading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Turnstile failed to load'))
    document.head.appendChild(s)
  })
  return scriptLoading
}

/**
 * Hidden bot checks for a form (see src/lib/antispam.ts): a trap field, the time the form appeared,
 * and Cloudflare Turnstile when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set (usually invisible; it only
 * shows a checkbox when Cloudflare is unsure). onReady tells the form when it can be sent.
 */
export function HumanCheck({ onReady }: { onReady?: (ready: boolean) => void }) {
  const [stamp, setStamp] = useState('')
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setStamp(Date.now().toString(36))
    if (!SITE_KEY) {
      onReady?.(true)
      return
    }
    onReady?.(false)
    let id: string | null = null
    let cancelled = false
    loadTurnstile()
      .then(() => {
        if (cancelled || !box.current || !window.turnstile) return
        id = window.turnstile.render(box.current, {
          sitekey: SITE_KEY,
          appearance: 'interaction-only',
          size: 'flexible',
          'refresh-expired': 'auto',
          callback: () => onReady?.(true),
          'expired-callback': () => onReady?.(false),
          'error-callback': () => onReady?.(true), // let the server decide rather than trap a real person
        })
      })
      .catch(() => onReady?.(true))
    return () => {
      cancelled = true
      if (id && window.turnstile) window.turnstile.remove(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <input type="hidden" name="t" value={stamp} />
      {/* Off-screen rather than display:none, which bots know to skip. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', top: 'auto', width: 1, height: 1, overflow: 'hidden' }}>
        <label>
          Company website
          <input type="text" name="company_url" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      {SITE_KEY && <div ref={box} className="human-check" />}
    </>
  )
}
