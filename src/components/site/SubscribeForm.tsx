'use client'

import { useActionState, useId, useState } from 'react'

import { subscribe, type FormState } from '@/app/(frontend)/actions'

import { HumanCheck } from './HumanCheck'

export function SubscribeForm({ source = 'homepage', compact = false }: { source?: string; compact?: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(subscribe, null)
  const id = useId()
  const [ready, setReady] = useState(false)

  if (state?.ok) {
    return (
      <p role="status" className="form-msg" style={{ fontSize: compact ? 15 : 18 }}>
        {state.message}
      </p>
    )
  }

  return (
    <form action={action} className={`inline-form${compact ? ' compact' : ''}`}>
      <label htmlFor={id} className="sr-only">
        Email address
      </label>
      <input id={id} name="email" type="email" required placeholder="you@example.com" autoComplete="email" />
      <input type="hidden" name="source" value={source} />
      <HumanCheck onReady={setReady} />
      <button className={compact ? 'btn' : 'btn lg'} type="submit" disabled={pending || !ready}>
        {pending ? 'Subscribing…' : 'Subscribe'}
      </button>
      {state && !state.ok && (
        <p role="alert" className="form-msg error" style={{ flexBasis: '100%' }}>
          {state.message}
        </p>
      )}
    </form>
  )
}
