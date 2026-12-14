import type { Metadata } from 'next'

import { JoinForm } from '@/components/site/JoinForm'

export const metadata: Metadata = {
  title: 'Write for us',
  description: 'Join Giantability Media Network as a reporter, contributor or marketer.',
}

export default function JoinPage() {
  return (
    <>
      <section className="wrap" style={{ paddingTop: 64, paddingBottom: 48, display: 'flex', flexDirection: 'column', gap: 24 }}>
        <span className="kicker">Reporters · Contributors · Marketers</span>
        <h1 className="display" style={{ fontSize: 'clamp(44px, 6.5vw, 88px)', lineHeight: 0.95, letterSpacing: '-0.035em', maxWidth: '14em' }}>
          Write, report or market with us.
        </h1>
        <p className="standfirst" style={{ fontSize: 22, maxWidth: '36em' }}>
          We&apos;re always looking for new voices and hands to help grow Giantability Media Network. Tell us a little
          about yourself and we&apos;ll be in touch.
        </p>
      </section>

      <section className="wrap section" style={{ maxWidth: 640 }}>
        <JoinForm />
      </section>
    </>
  )
}
