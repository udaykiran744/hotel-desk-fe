'use client'
import { startTransition, useActionState, useEffect, useRef } from 'react'
import type { ActionState } from '@/lib/action-state'

type Props = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  children?: React.ReactNode
  submitLabel: string
  pendingLabel?: string
  confirm?: string
  variant?: 'primary' | 'secondary'
  className?: string
  resetOnSuccess?: boolean
}

/**
 * Submits a server action with pending, validation, error and success states.
 * Submission goes through onSubmit so React does not reset the fields when the backend rejects them.
 */
export function ActionForm({ action, children, submitLabel, pendingLabel = 'Saving…', confirm, variant = 'primary', className = 'workflow-form', resetOnSuccess }: Props) {
  const [state, formAction, pending] = useActionState(action, {})
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => { if (resetOnSuccess && state.success) form.current?.reset() }, [state, resetOnSuccess])
  return <form ref={form} className={className} onSubmit={event => {
    event.preventDefault()
    if (pending || (confirm && !window.confirm(confirm))) return
    const data = new FormData(event.currentTarget)
    startTransition(() => formAction(data))
  }}>
    {children}
    <button type="submit" className={variant === 'primary' ? 'workflow-button' : 'workflow-secondary'} disabled={pending} aria-busy={pending}>{pending ? pendingLabel : submitLabel}</button>
    {state.error && <p className="workflow-message" role="alert">{state.error}</p>}
    {state.fieldErrors && <ul className="workflow-message field-errors" role="alert">{Object.entries(state.fieldErrors).map(([field, message]) => <li key={field}>{message}</li>)}</ul>}
    {state.success && <p className="workflow-message" role="status">{state.success}</p>}
  </form>
}
