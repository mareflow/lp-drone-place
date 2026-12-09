import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Check, Copy, Drone, KeyRound, LockKeyhole, Package, Search, ShieldCheck } from 'lucide-react'
import { appointments, dateInput, dateTime, deliveryLabels, fromLocal, result } from './data'
import { Badge, Brand, Button, ErrorMessage, Field, Hero, SelectOptions, Submit, SuccessMessage, Timeline, copyText } from './ui'
import { Detail, ModelField } from './workshop'

const emptyRequest = { customer_name: '', email: '', phone: '', model: '', description: '', delivery_method: 'shipping', appointment_at: '' }
const flow = [['Solicitação', CalendarDays], ['Recebimento', Package], ['Manutenção', Drone], ['Entrega', ShieldCheck]]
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

export function PortalPage({ demo, onBack, onLogin, onRequest, onTrack }) {
  const [tab, setTab] = useState('track')
  const [request, setRequest] = useState(emptyRequest)
  const [code, setCode] = useState('')
  const [email, setEmail] = useState('')
  const [tracked, setTracked] = useState(null)
  const [created, setCreated] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const resultRef = useRef(null)
  const change = key => event => setRequest(current => ({ ...current, [key]: event.target.value }))

  useEffect(() => {
    if (!tracked) return
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    resultRef.current.focus({ preventScroll: true })
    resultRef.current.scrollIntoView({ behavior, block: 'start' })
  }, [tracked])

  function switchTab(next) {
    setTab(next)
    setError('')
    setTracked(null)
  }
  async function track(event) {
    event.preventDefault()
    setError('')
    setTracked(null)
    setBusy(true)
    try { setTracked(await onTrack(code.trim().toUpperCase(), email.trim().toLowerCase())) }
    catch (issue) { setError(issue.message) }
    finally { setBusy(false) }
  }
  async function create(event) {
    event.preventDefault()
    setError('')
    setCreated(null)
    setBusy(true)
    try {
      const appointment = fromLocal(request.appointment_at)
      if (!appointment || new Date(appointment) <= new Date()) throw new Error('Escolha uma data e hora futuras.')
      const data = await onRequest({ ...request, appointment_at: appointment, email: request.email.trim().toLowerCase() })
      setCreated(data)
      setRequest(emptyRequest)
      setCode(data.tracking_code)
      setEmail(data.email)
    } catch (issue) { setError(issue.message) }
    finally { setBusy(false) }
  }
  async function copy() {
    try { await copyText(created.tracking_code); setCopied(true) }
    catch { setError('Selecione e copie o código exibido.') }
  }
  return <div className="public-layout">
    <header className="public-header"><Brand onClick={() => switchTab('track')} /><Button icon={demo ? ArrowLeft : LockKeyhole} onClick={demo ? onBack : onLogin}>{demo ? 'Voltar à oficina' : 'Área da equipe'}</Button></header>
    <main className="public-main screen-enter">
      {demo && <div className="demo-banner">Portal de demonstração</div>}
      <Hero className="portal-hero" heading="h1" title={<>Seu drone <br />na <span>Drone Place</span></>} description="Solicite um agendamento ou acompanhe o serviço até a entrega." />

      <section className="panel public-panel">
        <div className="inline-tabs public-tabs">
          <button className={tab === 'track' ? 'active' : ''} aria-pressed={tab === 'track'} onClick={() => switchTab('track')} disabled={busy}><Search size={17} />Acompanhar serviço</button>
          <button className={tab === 'request' ? 'active' : ''} aria-pressed={tab === 'request'} onClick={() => switchTab('request')} disabled={busy}><CalendarDays size={17} />Solicitar agendamento</button>
        </div>
        <div key={tab} className="public-panel-body screen-enter">
          {tab === 'track' ? <>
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
          </> : <>
            <h2>Solicite um agendamento</h2><p className="muted">Escolha um horário de preferência. A oficina confirma a reserva pelo andamento no portal.</p>
            {created ? <div className="portal-confirmation">
              <SuccessMessage><strong>Solicitação {created.code} registrada</strong><br />Guarde seu código e consulte o portal para acompanhar a confirmação.</SuccessMessage>
              <div className="tracking-box"><div><strong>Código de acompanhamento</strong><code>{created.tracking_code}</code><small>{created.email}</small></div><Button icon={Copy} onClick={copy}>{copied ? 'Copiado' : 'Copiar'}</Button></div>
              <ErrorMessage message={error} /><Button variant="primary" icon={ArrowRight} onClick={() => switchTab('track')}>Acompanhar serviço</Button>
              <Button className="another-request" onClick={() => { setCreated(null); setCopied(false) }}>Nova solicitação</Button>
            </div> : <form onSubmit={create}>
              <div className="form-grid">
                <Field label="Nome completo"><input value={request.customer_name} onChange={change('customer_name')} required minLength={2} maxLength={140} placeholder="Seu nome" /></Field>
                <Field label="E-mail"><input value={request.email} onChange={change('email')} type="email" required maxLength={254} placeholder="voce@exemplo.com" /></Field>
                <Field label="Telefone"><input value={request.phone} onChange={change('phone')} type="tel" maxLength={40} placeholder="(00) 00000-0000" /></Field>
                <ModelField value={request.model} onChange={model => setRequest(current => ({ ...current, model }))} />
                <Field label="Modalidade de envio"><select value={request.delivery_method} onChange={change('delivery_method')}><SelectOptions options={deliveryLabels} /></select></Field>
                <Field label="Data e hora de preferência" hint="Horário de Brasília"><input type="datetime-local" min={dateInput()} value={request.appointment_at} onChange={change('appointment_at')} required /></Field>
                <Field label="O que está acontecendo com o drone?" wide><textarea value={request.description} onChange={change('description')} required minLength={3} maxLength={2400} rows={4} placeholder="Descreva o problema ou o serviço de que você precisa." /></Field>
              </div>
              <ErrorMessage message={error} />
              <div className="form-submit-row"><Submit icon={CalendarDays} saving={busy} busyLabel="Enviando…">Solicitar agendamento</Submit></div>
            </form>}
          </>}
        </div>
      </section>
      {tracked && <article ref={resultRef} tabIndex={-1} aria-labelledby="tracked-order-title" className="panel tracked-panel screen-enter">
        <div className="section-flex"><div><span className="tracked-code">{tracked.code}</span><h2 id="tracked-order-title">{tracked.model}</h2></div><Badge value={tracked.status} /></div>
        <TrackingSteps status={tracked.status} />
        <div className="detail-grid">
          <Detail label="Postagem" value={dateTime(tracked.shipped_at)} />
          <Detail label="Recebimento na oficina" value={dateTime(tracked.received_at)} />
          <Detail label="Entrega" value={dateTime(tracked.delivered_at)} />
          <Detail label="Agendamento" value={dateTime(tracked.appointment_at)} />
          <Detail label="Situação do agendamento"><Badge value={tracked.appointment_status} options={appointments} /></Detail>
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
      <section className="login-art"><span className="hero-label"><i aria-hidden="true" />Drone Place</span><h1>Área da oficina</h1><p>Acesse as ordens de serviço, os agendamentos e os orçamentos da equipe.</p></section>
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
