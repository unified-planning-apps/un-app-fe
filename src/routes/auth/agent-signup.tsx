import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { CheckCircle2 } from 'lucide-react'
import '#/styles/hs-design.css'
import BrandLogo from '#/components/BrandLogo'
import ThemeToggle from '#/components/ThemeToggle'
import { useAgentSignup } from '#/hooks/use-fieldops'
import { Button, Field, Notice, errorMessage, inputClass } from '#/components/fieldops/ui'
import { regionOptions } from '#/components/fieldops/regions'

export const Route = createFileRoute('/auth/agent-signup')({ component: AgentSignup })

function AgentSignup() {
  const signup = useAgentSignup()
  const [v, setV] = useState({ full_name: '', username: '', email: '', password: '', phone: '', region_id: '', facility: '', district: '', commune: '', invite_code: '' })
  const set = (key: keyof typeof v, value: string) => setV((prev) => ({ ...prev, [key]: value }))
  const passwordOk = v.password.length >= 8 && /[A-Za-z]/.test(v.password) && /\d/.test(v.password)
  const ready = v.full_name.trim().length >= 2 && v.username.trim().length >= 3 && /\S+@\S+\.\S+/.test(v.email) && passwordOk && v.phone.replace(/\D/g, '').length >= 9 && v.region_id !== ''

  const submit = () =>
    signup.mutate({
      full_name: v.full_name.trim(), username: v.username.trim(), email: v.email.trim(), password: v.password, phone: v.phone, region_id: v.region_id,
      facility: v.facility.trim() || null, district: v.district.trim() || null, commune: v.commune.trim() || null, invite_code: v.invite_code.trim() || null,
    })

  return (
    <div className="hs-shell min-h-screen px-4 py-8" style={{ background: 'var(--hs-bg)' }}>
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-6 flex items-center justify-between"><BrandLogo className="h-8 w-auto" /><ThemeToggle /></div>
        <div className="hs-card p-6 sm:p-8">
          {signup.isSuccess ? (
            <div className="space-y-4 text-center">
              <CheckCircle2 size={44} className="mx-auto" style={{ color: 'var(--hs-success-fg)' }} aria-hidden="true" />
              <h1 className="page-title">Request received</h1>
              <p className="text-sm" style={{ color: 'var(--hs-text-2)' }}>{signup.data.message}</p>
              <Link to="/auth/signin"><Button variant="secondary">Back to sign in</Button></Link>
            </div>
          ) : (
            <>
              <h1 className="page-title">Field agent registration</h1>
              <p className="page-subtitle mb-6">Create your account to send reports, follow the alerts of your region and receive messages. A coordinator approves each request before you can sign in.</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Full name"><input className={inputClass} value={v.full_name} autoComplete="name" onChange={(e) => set('full_name', e.target.value)} /></Field>
                <Field label="Mobile number" hint="The number that receives alerts, for example 034 12 345 67"><input className={inputClass} value={v.phone} autoComplete="tel" inputMode="tel" onChange={(e) => set('phone', e.target.value)} /></Field>
                <Field label="Username"><input className={inputClass} value={v.username} autoComplete="username" onChange={(e) => set('username', e.target.value)} /></Field>
                <Field label="Email"><input type="email" className={inputClass} value={v.email} autoComplete="email" onChange={(e) => set('email', e.target.value)} /></Field>
                <Field label="Password" hint="At least 8 characters, with letters and digits"><input type="password" className={inputClass} value={v.password} autoComplete="new-password" onChange={(e) => set('password', e.target.value)} /></Field>
                <Field label="Region"><select className={inputClass} value={v.region_id} onChange={(e) => set('region_id', e.target.value)}><option value="">Select your region</option>{regionOptions().map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
                <Field label="Health facility or site (optional)"><input className={inputClass} value={v.facility} onChange={(e) => set('facility', e.target.value)} /></Field>
                <Field label="District (optional)"><input className={inputClass} value={v.district} onChange={(e) => set('district', e.target.value)} /></Field>
                <Field label="Commune (optional)"><input className={inputClass} value={v.commune} onChange={(e) => set('commune', e.target.value)} /></Field>
                <Field label="Invitation code (if you were given one)"><input className={inputClass} value={v.invite_code} onChange={(e) => set('invite_code', e.target.value)} /></Field>
              </div>
              {signup.isError && <div className="mt-4"><Notice tone="danger">{errorMessage(signup.error)}</Notice></div>}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button onClick={submit} loading={signup.isPending} disabled={!ready}>Request access</Button>
                <span className="text-sm" style={{ color: 'var(--hs-text-3)' }}>Already approved? <Link to="/auth/signin" className="font-semibold" style={{ color: 'var(--hs-accent)' }}>Sign in</Link></span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
