'use client'

import { useActionState, useState } from 'react'

import { submitContributorApplication, type FormState } from '@/app/(frontend)/actions'

import { HumanCheck } from './HumanCheck'

type Position = 'reporter' | 'contributor' | 'marketer'

const POSITIONS: { value: Position; label: string }[] = [
  { value: 'reporter', label: 'Reporter' },
  { value: 'contributor', label: 'Contributor' },
  { value: 'marketer', label: 'Marketer' },
]

const GENDERS: { value: string; label: string }[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Other / prefer not to say' },
]

export function JoinForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(submitContributorApplication, null)
  const [ready, setReady] = useState(false)

  if (state?.ok) {
    return (
      <div role="status" style={{ padding: 40, borderRadius: 16, background: 'var(--navy)', color: '#fff', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span className="display" style={{ fontSize: 32 }}>
          Thanks — you&apos;re in.
        </span>
        <span style={{ fontSize: 17, lineHeight: 1.6, color: '#D5DCE6' }}>
          We&apos;ve got your details. Our editorial team will reach out by email or phone if it&apos;s a good fit.
        </span>
      </div>
    )
  }

  return (
    <form action={action} className="form">
      <div className="grid-2">
        <label className="field">
          First name
          <input name="firstName" type="text" required autoComplete="given-name" />
        </label>
        <label className="field">
          Last name
          <input name="lastName" type="text" required autoComplete="family-name" />
        </label>
      </div>

      <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <legend style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>Gender</legend>
        <div className="grid-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: 10 }}>
          {GENDERS.map((g) => (
            <label key={g.value} className="choice">
              <input type="radio" name="gender" value={g.value} required /> {g.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <legend style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>I&apos;d like to join as a</legend>
        <div className="grid-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: 10 }}>
          {POSITIONS.map((p) => (
            <label key={p.value} className="choice">
              <input type="radio" name="position" value={p.value} required /> {p.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid-2">
        <label className="field">
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label className="field">
          Phone / WhatsApp
          <input name="phone" type="tel" required autoComplete="tel" />
        </label>
      </div>

      <label className="field">
        Your photo (optional)
        <input name="photo" type="file" accept="image/*" />
      </label>

      <HumanCheck onReady={setReady} />
      {state && !state.ok && (
        <p role="alert" className="form-msg error">
          {state.message}
        </p>
      )}
      <button type="submit" className="btn lg" style={{ alignSelf: 'flex-start' }} disabled={pending || !ready}>
        {pending ? 'Sending…' : 'Apply to join'}
      </button>
    </form>
  )
}
