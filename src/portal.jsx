import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Drone, KeyRound, LockKeyhole, Package, Search, ShieldCheck, Truck } from 'lucide-react'
import { dateTime, deliveryLabels, result } from './data'
import { Badge, Brand, Button, ErrorMessage, Field, Hero, Submit, SuccessMessage, Timeline } from './ui'
import { Detail } from './workshop'

const flow = [['Envio', Truck], ['Recebimento', Package], ['Manutenção', Drone], ['Entrega', ShieldCheck]]
const orderStage = {
  awaiting_shipping: 0, shipped: 0, received: 1, diagnosis: 2, awaiting_approval: 2,
  repair: 2, testing: 2, ready: 3, delivered: 4,
}

function TrackingSteps({ status }) {
  const stage = orderStage[status]
  if (stage === undefined) return null
  return <ol className="tracking-steps" aria-label="Etapas da assistência">
    {flow.map(([label, Icon], index) => {
      const complete = index < stage
      const current = index === stage
      return <li key={label} className={complete ? 'complete' : current ? 'current' : ''} aria-current={current ? 'step' : undefined}>
        <span className="step-icon" aria-hidden="true">{complete ? <Check size={17} /> : <Icon size={17} />}</span>
        <span>{label}{complete && <span className="sr-only">, concluída</span>}</span>
      </li>
    })}
  </ol>
}

export function PortalPage({ demo, onBack, onLogin, onTrack }) {
  const [code, setCode] = useState('')
  const [email, setEmail] = useState('')
  const [tracked, setTracked] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const resultRef = useRef(null)

  useEffect(() => {
    if (!tracked) return
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    resultRef.current.focus({ preventScroll: true })
    resultRef.current.scrollIntoView({ behavior, block: 'start' })
  }, [tracked])

  async function track(event) {
    event.preventDefault()
    setError('')
    setTracked(null)
    setBusy(true)
    try { setTracked(await onTrack(code.trim().toUpperCase(), email.trim().toLowerCase())) }
    catch (issue) { setError(issue.message) }
    finally { setBusy(false) }
  }

  return <div className="public-layout">
    <header className="public-header"><Brand onClick={() => window.scrollTo(0, 0)} /><Button icon={demo ? ArrowLeft : LockKeyhole} onClick={demo ? onBack : onLogin}>{demo ? 'Voltar à oficina' : 'Área da equipe'}</Button></header>
    <main className="public-main screen-enter">
      {demo && <div className="demo-banner">Portal de demonstração</div>}
      <Hero className="portal-hero" heading="h1" title={<>Seu drone <br />na <span>Drone Place</span></>} description="Consulte o andamento da manutenção, do envio à entrega." />

      <section className="panel public-panel">
        <div className="public-panel-body">
          <h2>Acompanhe sua manutenção</h2><p className="muted">Informe o código de acompanhamento e o e-mail registrado na ordem.</p>
          <form onSubmit={track}>
            <div className="form-grid">
              <Field label="Código de acompanhamento"><input value={code} required maxLength={30} onChange={event => setCode(event.target.value)} placeholder="DP-…" autoCapitalize="characters" /></Field>
              <Field label="E-mail"><input type="email" value={email} required maxLength={254} onChange={event => setEmail(event.target.value)} placeholder="voce@exemplo.com" /></Field>
            </div>
            {demo && <button type="button" className="plain-link sample-fill" onClick={() => { setCode('DP-EXEMPLO1048'); setEmail('rafael@exemplo.com') }}>Preencher exemplo</button>}
            <ErrorMessage message={error} />
            <div className="form-submit-row"><Submit icon={Search} saving={busy} busyLabel="Consultando…">Consultar ordem</Submit></div>
          </form>
        </div>
      </section>
      {tracked && <article ref={resultRef} tabIndex={-1} aria-labelledby="tracked-order-title" className="panel tracked-panel screen-enter">
        <div className="section-flex"><div><span className="tracked-code">{tracked.code}</span><h2 id="tracked-order-title">{tracked.model}</h2></div><Badge value={tracked.status} /></div>
        <TrackingSteps status={tracked.status} />
        <div className="detail-grid">
          <Detail label="Postagem" value={dateTime(tracked.shipped_at)} />
          <Detail label="Recebimento na oficina" value={dateTime(tracked.received_at)} />
          <Detail label="Entrega" value={dateTime(tracked.delivered_at)} />
          <Detail label="Modalidade" value={deliveryLabels[tracked.delivery_method]} />
          {tracked.inbound_tracking && <Detail label="Rastreio da postagem" value={tracked.inbound_tracking} />}
          {tracked.outbound_tracking && <Detail label="Rastreio da devolução" value={tracked.outbound_tracking} />}
        </div>
        <div className="detail-section"><h3>Histórico do serviço</h3><Timeline entries={tracked.events} /></div>
      </article>}
      <footer className="public-footer">Drone Place · Assistência especializada DJI</footer>
    </main>
  </div>
}

export function LoginPage({ client, session, onAccess, onBack, onPortal, onSignOut, loading }) {
  const [tab, setTab] = useState(session ? 'activate' : 'login')
  const [values, setValues] = useState({ name: '', email: session?.user?.email || '', password: '', code: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const change = key => event => setValues(current => ({ ...current, [key]: event.target.value }))
  const isActivation = Boolean(session) || tab === 'activate'

  async function submit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (!client) {
      setError('O serviço de acesso está indisponível. Tente novamente em instantes.')
      return
    }
    setBusy(true)
    try {
      const email = values.email.trim().toLowerCase()
      if (!isActivation) {
        result(await client.auth.signInWithPassword({ email, password: values.password }))
        if (!(await onAccess())) {
          setTab('activate')
          setMessage('Use o convite da oficina para ativar o seu perfil.')
        }
        return
      }

      const { session: current } = result(await client.auth.getSession())
      if (!current) {
        const signed = await client.auth.signInWithPassword({ email, password: values.password })
        if (signed.error) {
          if (signed.error.code === 'email_not_confirmed') {
            setMessage('Confirme seu e-mail e volte aqui para ativar o mesmo convite.')
            return
          }
          if (signed.error.code !== 'invalid_credentials') throw signed.error
          const created = result(await client.auth.signUp({
            email, password: values.password, options: { emailRedirectTo: window.location.origin + '/entrar' },
          }))
          if (!created.session) {
            setMessage('Confira o e-mail de confirmação. Depois de confirmar, volte para ativar o mesmo convite.')
            return
          }
        }
      }
      result(await client.rpc('dp_claim_invite', { invite_token: values.code.trim(), staff_name: values.name.trim() }))
      await onAccess()
    } catch (issue) {
      const messages = {
        invalid_credentials: 'Confira o e-mail e a senha.',
        email_not_confirmed: 'Confirme seu e-mail antes de entrar.',
        email_address_not_authorized: 'O Supabase ainda precisa liberar o envio de confirmação para este e-mail.',
        over_email_send_rate_limit: 'O envio de confirmação atingiu o limite. Tente novamente mais tarde.',
        user_already_exists: 'Este e-mail já está cadastrado. Entre com sua senha para ativar o convite.',
      }
      setError(messages[issue.code] || issue.message || 'Não foi possível concluir o acesso.')
    } finally { setBusy(false) }
  }
  function switchTab(next) {
    setTab(next)
    setError('')
    setMessage('')
  }
  return <div className="public-layout">
    <header className="public-header"><Brand onClick={onBack} /><Button icon={ArrowLeft} onClick={onPortal}>Portal do cliente</Button></header>
    <main className="login-layout screen-enter">
      <section className="login-art"><span className="hero-label"><i aria-hidden="true" />Drone Place</span><h1>Área da oficina</h1><p>Acesse os clientes, as ordens de serviço e os orçamentos da equipe.</p></section>
      <section className="panel login-card">
        <div className="login-icon"><LockKeyhole size={22} /></div>
        <h2>{isActivation ? 'Ativar convite' : 'Entre na sua conta'}</h2>
        <p>{isActivation ? 'Use o código recebido da Drone Place.' : 'Entre com o e-mail e a senha da oficina.'}</p>
        <form className="login-form" onSubmit={submit}>
          {isActivation && <Field label="Seu nome"><input value={values.name} onChange={change('name')} required minLength={2} maxLength={100} autoComplete="name" /></Field>}
          <Field label="E-mail"><input type="email" value={session?.user?.email || values.email} onChange={change('email')} required maxLength={254} autoComplete="email" readOnly={Boolean(session)} /></Field>
          {!session && <Field label="Senha" hint={isActivation ? 'Use pelo menos 8 caracteres.' : undefined}><input type="password" value={values.password} onChange={change('password')} required minLength={isActivation ? 8 : 1} maxLength={128} autoComplete={isActivation ? 'new-password' : 'current-password'} /></Field>}
          {isActivation && <Field label="Código de convite"><input value={values.code} onChange={change('code')} required minLength={64} maxLength={64} pattern="[0-9a-f]{64}" autoComplete="off" /></Field>}
          <ErrorMessage message={error} />{message && <SuccessMessage>{message}</SuccessMessage>}
          <Submit saving={busy || loading} busyLabel={isActivation ? 'Ativando…' : 'Entrando…'} icon={isActivation ? KeyRound : ArrowRight}>{isActivation ? 'Ativar acesso' : 'Entrar na oficina'}</Submit>
        </form>
        <div className="login-links">
          {session ? <button className="plain-link" onClick={onSignOut}>Sair desta conta</button> : <button className="plain-link" onClick={() => switchTab(isActivation ? 'login' : 'activate')}>{isActivation ? 'Já tenho acesso' : 'Ativar convite'}</button>}
          <button className="plain-link" onClick={onBack}>Abrir demonstração</button>
        </div>
      </section>
    </main>
  </div>
}
