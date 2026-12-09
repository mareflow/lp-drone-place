import React, { useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, CalendarDays, Check, ClipboardList, Copy, Download, FileText, Mail, Package, Pencil, Plus, Save, Trash2, UserRoundPlus, Wallet } from 'lucide-react'
import { appointments, blankOrder, dateDays, dateInput, dateOnly, dateTime, deliveryLabels, fromLocal, models, money, quoteStatuses, roles, statuses, timeOnly, today, totalQuote } from './data'
import { Avatar, Badge, Button, Empty, ErrorMessage, Field, IconButton, Modal, PageHeading, SearchField, SelectOptions, Submit, Timeline, copyText } from './ui'

const eventFields = { shipped: 'shipped_at', received: 'received_at', delivered: 'delivered_at' }
const dateFields = ['appointment_at', 'shipped_at', 'received_at', 'delivered_at']

function useSave(onSave, onDone) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  async function save(values) {
    setError('')
    setSaving(true)
    try {
      const row = await onSave(values)
      onDone(row)
    } catch (issue) {
      setError(issue.message || 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }
  return { save, saving, error }
}

export function ModelField({ value, onChange, id = 'drone-models' }) {
  return <Field label="Modelo do drone">
    <input list={id} placeholder="Ex. DJI Mini 4 Pro" value={value} required minLength={2} maxLength={120} onChange={event => onChange(event.target.value)} />
    <datalist id={id}>{models.map(model => <option value={model} key={model} />)}</datalist>
  </Field>
}

export function OrderForm({ order, staff, save, onDone, onClose, scheduling = false }) {
  const [values, setValues] = useState(() => ({
    ...blankOrder,
    ...(order && Object.fromEntries(Object.keys(blankOrder).map(key => [key, order[key]]))),
    ...Object.fromEntries(dateFields.map(key => [key, order?.[key] ? dateInput(order[key]) : ''])),
    ...(scheduling && !order ? { appointment_status: 'confirmed' } : {}),
  }))
  const [advanced, setAdvanced] = useState(Boolean(order) || scheduling)
  const [validation, setValidation] = useState('')
  const saving = useSave(save, onDone)
  const change = (key, value) => setValues(current => ({ ...current, [key]: value }))
  const attr = key => ({ value: values[key] || '', onChange: event => change(key, event.target.value) })
  function changeStatus(event) {
    const status = event.target.value
    const field = eventFields[status]
    setValues(current => ({ ...current, status, ...(field && !current[field] ? { [field]: dateInput() } : {}) }))
    if (field) setAdvanced(true)
  }
  function submit(event) {
    event.preventDefault()
    setValidation('')
    const clean = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]))
    for (const key of dateFields) clean[key] = fromLocal(clean[key])
    clean.email = clean.email.toLowerCase()
    clean.assigned_to ||= null
    if (['completed', 'confirmed', 'requested'].includes(clean.appointment_status) && !clean.appointment_at) {
      setAdvanced(true)
      setValidation('Informe a data e hora do agendamento.')
      return
    }
    if (eventFields[clean.status] && !clean[eventFields[clean.status]]) {
      setValidation('Informe a data e hora da etapa selecionada.')
      return
    }
    if ((clean.shipped_at && clean.received_at && clean.received_at < clean.shipped_at) ||
      (clean.received_at && clean.delivered_at && clean.delivered_at < clean.received_at)) {
      setValidation('Confira a ordem das datas de postagem, recebimento e entrega.')
      return
    }
    saving.save(clean)
  }
  return <Modal title={order ? 'Editar ' + order.code : scheduling ? 'Novo agendamento' : 'Nova ordem de serviço'} subtitle="Horários exibidos no fuso de Brasília." onClose={onClose} wide>
    <form onSubmit={submit}>
      <div className="form-grid">
        <Field label="Nome do cliente"><input {...attr('customer_name')} required minLength={2} maxLength={140} placeholder="Nome completo" /></Field>
        <Field label="E-mail do cliente"><input {...attr('email')} required type="email" maxLength={254} placeholder="cliente@exemplo.com" /></Field>
        <Field label="Telefone"><input {...attr('phone')} type="tel" maxLength={40} placeholder="(00) 00000-0000" /></Field>
        <ModelField value={values.model} onChange={value => change('model', value)} />
        <Field label="Número de série"><input {...attr('serial')} maxLength={100} placeholder="Opcional" /></Field>
        <Field label="Técnico responsável"><select {...attr('assigned_to')}><option value="">Sem responsável</option>{staff.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}</select></Field>
        <Field label="Motivo do serviço" wide><textarea {...attr('description')} required minLength={3} maxLength={2400} rows={3} placeholder="Descreva o problema ou serviço solicitado." /></Field>
        <Field label="Status da ordem"><select value={values.status} onChange={changeStatus}><SelectOptions options={statuses} /></select></Field>
        <Field label="Modalidade"><select {...attr('delivery_method')}><SelectOptions options={deliveryLabels} /></select></Field>
      </div>
      {!advanced && <Button className="advanced-toggle" icon={CalendarDays} onClick={() => setAdvanced(true)}>Adicionar agendamento e logística</Button>}
      {advanced && <>
        <h3 className="form-section-title">Agendamento e logística</h3>
        <div className="form-grid">
          <Field label="Situação do agendamento"><select {...attr('appointment_status')}><SelectOptions options={appointments} /></select></Field>
          <Field label="Data e hora do agendamento"><input type="datetime-local" {...attr('appointment_at')} required={['requested', 'confirmed', 'completed'].includes(values.appointment_status)} /></Field>
          <Field label="Data e hora da postagem"><input type="datetime-local" {...attr('shipped_at')} required={values.status === 'shipped'} /></Field>
          <Field label="Rastreio da postagem"><input {...attr('inbound_tracking')} maxLength={100} placeholder="Código dos Correios ou transportadora" /></Field>
          <Field label="Data e hora do recebimento"><input type="datetime-local" {...attr('received_at')} required={values.status === 'received'} /></Field>
          <Field label="Rastreio da devolução"><input {...attr('outbound_tracking')} maxLength={100} placeholder="Código dos Correios ou transportadora" /></Field>
          <Field label="Data e hora da entrega"><input type="datetime-local" {...attr('delivered_at')} required={values.status === 'delivered'} /></Field>
        </div>
      </>}
      <h3 className="form-section-title">Informações do serviço</h3>
      <div className="form-grid">
        <Field label="Atualização para o cliente" hint="Aparece na linha do tempo do portal."><textarea {...attr('public_note')} rows={3} maxLength={1200} placeholder="Ex. Iniciamos a avaliação do gimbal." /></Field>
        <Field label="Observações internas" hint="Visível para a equipe da oficina."><textarea {...attr('internal_note')} rows={3} maxLength={5000} placeholder="Diagnóstico, peças ou instruções internas." /></Field>
      </div>
      <ErrorMessage message={validation || saving.error} />
      <div className="modal-actions"><Button onClick={onClose}>Cancelar</Button><Submit icon={Save} saving={saving.saving}>{order ? 'Salvar alterações' : scheduling ? 'Criar agendamento' : 'Criar ordem'}</Submit></div>
    </form>
  </Modal>
}

export function OrderDetails({ order, quotes, staff, loadEvents, onClose, onEdit, onQuote, onDownload, onNotify }) {
  const [history, setHistory] = useState({ entries: order.events || [], loading: !order.events, error: '' })
  useEffect(() => {
    if (order.events) return
    let active = true
    loadEvents(order.id).then(entries => { if (active) setHistory({ entries, loading: false, error: '' }) })
      .catch(error => { if (active) setHistory({ entries: [], loading: false, error: error.message }) })
    return () => { active = false }
  }, [order, loadEvents])
  async function copyCode() {
    try { await copyText(order.tracking_code); onNotify('Código de acompanhamento copiado.') }
    catch { onNotify('Selecione e copie o código exibido.', 'error') }
  }
  return <Modal title={order.code + ' · ' + order.model} subtitle={order.customer_name} onClose={onClose} wide>
    <div className="order-detail-top"><Badge value={order.status} /><Button icon={Pencil} onClick={onEdit}>Editar ordem</Button></div>
    <div className="detail-grid">
      <Detail label="E-mail" value={order.email} />
      <Detail label="Telefone" value={order.phone} />
      <Detail label="Modelo" value={order.model} />
      <Detail label="Nº de série" value={order.serial} />
      <Detail label="Técnico responsável" value={staff.find(member => member.id === order.assigned_to)?.name} />
      <Detail label="Modalidade" value={deliveryLabels[order.delivery_method]} />
      <Detail label="Agendamento" value={order.appointment_at ? dateTime(order.appointment_at) : ''} />
      <Detail label="Situação do agendamento"><Badge value={order.appointment_status} options={appointments} /></Detail>
      <Detail label="Postado em" value={dateTime(order.shipped_at)} />
      <Detail label="Recebido em" value={dateTime(order.received_at)} />
      <Detail label="Entregue em" value={dateTime(order.delivered_at)} />
      <Detail label="Rastreio da postagem" value={order.inbound_tracking} />
      {order.outbound_tracking && <Detail label="Rastreio da devolução" value={order.outbound_tracking} />}
      <Detail label="Motivo do serviço" value={order.description} wide />
      {order.internal_note && <Detail label="Observações internas" value={order.internal_note} wide />}
    </div>
    <section className="tracking-box"><div><strong>Código de acompanhamento</strong><code>{order.tracking_code}</code><small>Compartilhe com o cliente para que consulte o andamento pelo portal.</small></div><Button icon={Copy} onClick={copyCode}>Copiar</Button></section>
    <section className="detail-section"><div className="section-flex"><h3>Orçamentos</h3><Button icon={Plus} onClick={onQuote}>Criar orçamento</Button></div>
      {quotes.length ? <div className="compact-list">{quotes.map(quote => <div key={quote.id}><span><strong>{quote.code}</strong><small>{money(totalQuote(quote))}</small></span><Badge value={quote.status} options={quoteStatuses} /><IconButton icon={Download} label={'Baixar PDF ' + quote.code} onClick={() => onDownload(quote, order)} /></div>)}</div> : <p className="muted">Nenhum orçamento para esta ordem.</p>}
    </section>
    <section className="detail-section"><h3>Histórico da ordem</h3><ErrorMessage message={history.error} />{history.loading ? <p className="muted">Carregando histórico…</p> : <Timeline entries={history.entries} />}</section>
  </Modal>
}

export function Detail({ label, value, children, wide = false }) {
  return <div className={`detail-item ${wide ? 'wide' : ''}`}><span>{label}</span>{children || <strong>{value || '—'}</strong>}</div>
}

export function AppointmentsPage({ orders, onOpen, onNew }) {
  const [tab, setTab] = useState('pending')
  const scheduled = orders.filter(order => order.appointment_status !== 'none').sort((a, b) => (a.appointment_at || '').localeCompare(b.appointment_at || ''))
  const filtered = tab === 'pending' ? scheduled.filter(order => ['requested', 'confirmed'].includes(order.appointment_status)) : scheduled
  return <>
    <PageHeading title="Agendamentos" description="Confira solicitações e reserve horários para a oficina." actions={<Button variant="primary" icon={Plus} onClick={onNew}>Novo agendamento</Button>} />
    <section className="panel">
      <div className="inline-tabs"><button className={tab === 'pending' ? 'active' : ''} onClick={() => setTab('pending')}>Pendentes</button><button className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>Todos os agendamentos</button></div>
      {!filtered.length ? <Empty icon={CalendarDays} title="Nenhum agendamento" text="As solicitações feitas pelo portal aparecem aqui." /> : <div className="table-scroll"><table className="data-table full-table"><thead><tr><th>Data e hora</th><th>Cliente</th><th>Equipamento</th><th>Situação</th><th>Ordem</th></tr></thead><tbody>
        {filtered.map(order => <tr key={order.id}><td><strong>{dateOnly(order.appointment_at)}</strong><small>{timeOnly(order.appointment_at)}</small></td><td>{order.customer_name}</td><td>{order.model}</td><td><Badge value={order.appointment_status} options={appointments} /></td><td><button className="plain-link" onClick={() => onOpen(order.id)}>{order.code}</button></td></tr>)}
      </tbody></table></div>}
    </section>
  </>
}

export function CustomersPage({ orders, onOpen }) {
  const [search, setSearch] = useState('')
  const customers = new Map()
  for (const order of orders) {
    const key = order.email.trim().toLowerCase()
    if (!customers.has(key)) customers.set(key, { name: order.customer_name, email: order.email, phone: order.phone, orders: [] })
    customers.get(key).orders.push(order)
  }
  const filtered = [...customers.values()].filter(customer => [customer.name, customer.email, customer.phone].join(' ').toLowerCase().includes(search.toLowerCase().trim()))
  return <>
    <PageHeading title="Clientes" description="Consulte os contatos cadastrados nas ordens da oficina." />
    <section className="panel">
      <div className="list-toolbar"><SearchField value={search} onChange={setSearch} placeholder="Buscar por nome, e-mail ou telefone..." /></div>
      {!filtered.length ? <Empty icon={UserRoundPlus} title="Nenhum cliente encontrado" /> : <div className="table-scroll"><table className="data-table full-table"><thead><tr><th>Cliente</th><th>E-mail</th><th>Telefone</th><th>Ordens</th><th>Última ordem</th></tr></thead><tbody>
        {filtered.map(customer => <tr key={customer.email}><td><div className="table-identity"><Avatar name={customer.name} size="small" /><strong>{customer.name}</strong></div></td><td>{customer.email}</td><td>{customer.phone || '—'}</td><td>{customer.orders.length}</td><td><button className="plain-link" onClick={() => onOpen(customer.orders[0].id)}>{customer.orders[0].code}</button></td></tr>)}
      </tbody></table></div>}
    </section>
  </>
}

export function QuotesPage({ quotes, orders, onEdit, onCreate, onDownload }) {
  const lookup = new Map(orders.map(order => [order.id, order]))
  return <>
    <PageHeading title="Orçamentos" description="Monte propostas de serviço e gere PDFs para enviar aos clientes." actions={<Button variant="primary" icon={Plus} onClick={onCreate}>Novo orçamento</Button>} />
    <section className="panel">
      {!quotes.length ? <Empty icon={FileText} title="Nenhum orçamento cadastrado" text="Vincule o primeiro orçamento a uma ordem de serviço." action={<Button icon={Plus} onClick={onCreate}>Criar orçamento</Button>} /> : <div className="table-scroll"><table className="data-table full-table"><thead><tr><th>Orçamento</th><th>Ordem / Cliente</th><th>Status</th><th>Validade</th><th>Valor</th><th>Ações</th></tr></thead><tbody>
        {quotes.map(quote => {
          const order = lookup.get(quote.order_id)
          return <tr key={quote.id}><td><strong>{quote.code}</strong></td><td><strong>{order?.code}</strong><small>{order?.customer_name}</small></td><td><Badge value={quote.status} options={quoteStatuses} /></td><td>{dateOnly(quote.valid_until)}</td><td><strong>{money(totalQuote(quote))}</strong></td><td><div className="table-actions"><IconButton icon={Pencil} label={'Editar ' + quote.code} onClick={() => onEdit(quote)} /><IconButton icon={Download} label={'Baixar PDF ' + quote.code} disabled={!order} onClick={() => onDownload(quote, order)} /></div></td></tr>
        })}
      </tbody></table></div>}
    </section>
  </>
}

const blankItem = () => ({ description: '', quantity: '1', price: '' })
export function QuoteForm({ quote, orderId, orders, onClose, onDone, save }) {
  const [selected, select] = useState(quote?.order_id || orderId || '')
  const [status, setStatus] = useState(quote?.status || 'draft')
  const [deadline, setDeadline] = useState(quote?.valid_until || dateDays(7).slice(0, 10))
  const [terms, setTerms] = useState(quote?.terms || '')
  const [items, setItems] = useState(quote?.items.map(item => ({ ...item, price: item.unit_cents / 100 })) || [blankItem()])
  const [validation, setValidation] = useState('')
  const saving = useSave(save, onDone)
  const changeItem = (index, key, value) => setItems(current => current.map((item, i) => i === index ? { ...item, [key]: value } : item))
  const cleanItems = items.map(item => ({ description: item.description.trim(), quantity: Number(item.quantity), unit_cents: Math.round(Number(item.price) * 100) }))
  function submit(event) {
    event.preventDefault()
    if (cleanItems.some(item => !item.description)) {
      setValidation('Preencha a descrição de todos os itens.')
      return
    }
    setValidation('')
    saving.save({ ...(!quote ? { order_id: selected } : {}), status, valid_until: deadline, terms: terms.trim(), items: cleanItems })
  }
  return <Modal title={quote ? 'Editar ' + quote.code : 'Novo orçamento'} subtitle="Informe os valores para compor o PDF da Drone Place." onClose={onClose} wide>
    {!orders.length ? <Empty icon={ClipboardList} title="Nenhuma ordem de serviço" text="Crie uma ordem antes de adicionar um orçamento." /> : <form onSubmit={submit}>
      <div className="form-grid">
        <Field label="Ordem de serviço" wide><select required value={selected} disabled={Boolean(quote || orderId)} onChange={event => select(event.target.value)}><option value="">Selecione uma ordem</option>{orders.map(order => <option key={order.id} value={order.id}>{order.code} · {order.customer_name} · {order.model}</option>)}</select></Field>
        <Field label="Validade"><input type="date" value={deadline} required onChange={event => setDeadline(event.target.value)} /></Field>
        <Field label="Status"><select value={status} onChange={event => setStatus(event.target.value)}><SelectOptions options={quoteStatuses} /></select></Field>
      </div>
      <h3 className="form-section-title">Itens do orçamento</h3>
      <div className="quote-items">{items.map((item, index) => <div key={index} className="quote-item">
        <Field label="Descrição"><input value={item.description} required maxLength={240} onChange={event => changeItem(index, 'description', event.target.value)} placeholder="Ex. Troca do gimbal" /></Field>
        <Field label="Qtd."><input type="number" min="1" max="9999" required value={item.quantity} onChange={event => changeItem(index, 'quantity', event.target.value)} /></Field>
        <Field label="Valor unit. (R$)"><input type="number" min="0" max="9999999.99" step=".01" required value={item.price} onChange={event => changeItem(index, 'price', event.target.value)} placeholder="0,00" /></Field>
        <IconButton icon={Trash2} label={'Remover item ' + (index + 1)} disabled={items.length === 1} onClick={() => setItems(current => current.filter((_, i) => i !== index))} />
      </div>)}</div>
      <div className="quote-add-row"><Button icon={Plus} disabled={items.length >= 40} onClick={() => setItems(current => [...current, blankItem()])}>Adicionar item</Button><span>Total <strong>{money(totalQuote({ items: cleanItems }))}</strong></span></div>
      <Field label="Condições e observações"><textarea rows={3} value={terms} maxLength={2400} onChange={event => setTerms(event.target.value)} placeholder="Prazo, forma de pagamento ou observações sobre o serviço." /></Field>
      <ErrorMessage message={validation || saving.error} />
      <div className="modal-actions"><Button onClick={onClose}>Cancelar</Button><Submit icon={Save} saving={saving.saving}>Salvar orçamento</Submit></div>
    </form>}
  </Modal>
}

const financeTypes = { income: 'Receita', expense: 'Despesa' }
const financeStatus = { paid: { label: 'Liquidado', color: 'green' }, pending: { label: 'Em aberto', color: 'amber' }, expired: { label: 'Vencido', color: 'red' } }

export function FinancePage({ transactions, orders, onCreate, onEdit }) {
  const [filter, setFilter] = useState('all')
  const lookup = new Map(orders.map(order => [order.id, order.code]))
  const sum = (kind, paid) => transactions.filter(row => row.kind === kind && Boolean(row.paid_on) === paid).reduce((total, row) => total + Number(row.amount_cents), 0)
  const incoming = sum('income', true)
  const outgoing = sum('expense', true)
  const cards = [
    ['Total recebido', incoming, ArrowDownLeft, 'green'], ['Total pago', outgoing, ArrowUpRight, 'red'],
    ['Saldo realizado', incoming - outgoing, Wallet, 'blue'], ['A receber', sum('income', false), CalendarDays, 'amber'],
  ]
  const filtered = transactions.filter(row => filter === 'all' || filter === row.kind)
  return <>
    <PageHeading title="Financeiro" description="Registre recebimentos e despesas e acompanhe o saldo da oficina." actions={<Button variant="primary" icon={Plus} onClick={onCreate}>Novo lançamento</Button>} />
    <div className="stats-grid finance-stats">{cards.map(([label, amount, Icon, color]) => <div className="stat-card" key={label}><div className={`stat-icon tone-${color}`}><Icon size={20} /></div><span className="stat-label">{label}</span><strong>{money(amount)}</strong></div>)}</div>
    <section className="panel">
      <div className="inline-tabs">{Object.entries({ all: 'Todos', income: 'Receitas', expense: 'Despesas' }).map(([key, label]) => <button key={key} className={key === filter ? 'active' : ''} onClick={() => setFilter(key)}>{label}</button>)}</div>
      {!filtered.length ? <Empty icon={Wallet} title="Nenhum lançamento" text="As movimentações registradas serão exibidas aqui." /> : <div className="table-scroll"><table className="data-table full-table"><thead><tr><th>Lançamento</th><th>Vencimento</th><th>Liquidação</th><th>Valor</th><th>Situação</th><th>Ações</th></tr></thead><tbody>
        {filtered.map(row => <tr key={row.id}><td><strong>{row.description}</strong><small>{financeTypes[row.kind]}{row.order_id ? ' · ' + (lookup.get(row.order_id) || '') : ''}</small></td><td>{dateOnly(row.due_on)}</td><td>{dateOnly(row.paid_on)}</td><td><strong className={row.kind === 'income' ? 'money-in' : ''}>{row.kind === 'expense' ? '− ' : ''}{money(row.amount_cents)}</strong></td><td><Badge value={row.paid_on ? 'paid' : row.due_on < today() ? 'expired' : 'pending'} options={financeStatus} /></td><td><IconButton icon={Pencil} label={'Editar ' + row.description} onClick={() => onEdit(row)} /></td></tr>)}
      </tbody></table></div>}
    </section>
  </>
}

export function TransactionForm({ row, orders, save, onDone, onClose }) {
  const [values, setValues] = useState({
    kind: row?.kind || 'income', description: row?.description || '', amount: row ? row.amount_cents / 100 : '',
    due_on: row?.due_on || today(), paid_on: row?.paid_on || '', method: row?.method || '', order_id: row?.order_id || '',
  })
  const saving = useSave(save, onDone)
  const attr = key => ({ value: values[key], onChange: event => setValues(current => ({ ...current, [key]: event.target.value })) })
  function submit(event) {
    event.preventDefault()
    const { amount, ...clean } = values
    saving.save({ ...clean, description: clean.description.trim(), amount_cents: Math.round(Number(amount) * 100), paid_on: clean.paid_on || null, order_id: clean.order_id || null })
  }
  return <Modal title={row ? 'Editar lançamento' : 'Novo lançamento'} onClose={onClose}>
    <form onSubmit={submit}>
      <div className="form-grid">
        <Field label="Tipo"><select {...attr('kind')}><SelectOptions options={financeTypes} /></select></Field>
        <Field label="Valor (R$)"><input {...attr('amount')} type="number" required min=".01" max="9999999999.99" step=".01" placeholder="0,00" /></Field>
        <Field label="Descrição" wide><input {...attr('description')} required minLength={2} maxLength={240} /></Field>
        <Field label="Vencimento"><input {...attr('due_on')} type="date" required /></Field>
        <Field label="Data de liquidação" hint="Preencha quando houver pagamento."><input {...attr('paid_on')} type="date" max={today()} /></Field>
        <Field label="Ordem de serviço" wide><select {...attr('order_id')}><option value="">Sem ordem vinculada</option>{orders.map(order => <option key={order.id} value={order.id}>{order.code} · {order.customer_name}</option>)}</select></Field>
        <Field label="Forma de pagamento" wide><input {...attr('method')} maxLength={80} placeholder="Ex. Pix, cartão ou dinheiro" /></Field>
      </div>
      <ErrorMessage message={saving.error} />
      <div className="modal-actions"><Button onClick={onClose}>Cancelar</Button><Submit icon={Save} saving={saving.saving}>Salvar lançamento</Submit></div>
    </form>
  </Modal>
}

export function TeamPage({ staff, onInvite }) {
  return <>
    <PageHeading title="Equipe" description="Consulte os acessos e convide pessoas para a oficina." actions={<Button variant="primary" icon={UserRoundPlus} onClick={onInvite}>Convidar pessoa</Button>} />
    <section className="panel"><div className="team-list">{staff.map(member => <div key={member.id}>
      <Avatar name={member.name} /><span><strong>{member.name}</strong><small>{member.email}</small></span><Badge options={{ owner: { label: 'Proprietário', color: 'blue' }, technician: { label: 'Técnico', color: 'violet' } }} value={member.role} />
    </div>)}</div></section>
  </>
}

export function InviteForm({ demo, invite, onClose, onNotify }) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('technician')
  const [code, setCode] = useState('')
  const saving = useSave(({ email, role }) => invite(email, role), setCode)
  async function copy() {
    try { await copyText(code); onNotify('Código de convite copiado.') } catch { onNotify('Selecione e copie o código exibido.', 'error') }
  }
  return <Modal title="Convidar para a oficina" subtitle={demo ? 'Simulação de convite da equipe.' : 'O código de uso único é válido por sete dias para o e-mail informado.'} onClose={onClose}>
    {code ? <div className="invite-result"><Check size={24} /><h3>Convite gerado</h3><p>Compartilhe o código com {email} e indique a opção “Ativar convite” na tela de entrada.</p><code>{code}</code><Button icon={Copy} onClick={copy}>Copiar código</Button></div> :
      <form onSubmit={event => { event.preventDefault(); saving.save({ email: email.trim(), role }) }}>
        <div className="form-grid">
          <Field label="E-mail da pessoa" wide><input type="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} /></Field>
          <Field label="Perfil de acesso" wide><select value={role} onChange={event => setRole(event.target.value)}><SelectOptions options={roles} /></select></Field>
        </div>
        <ErrorMessage message={saving.error} />
        <div className="modal-actions"><Button onClick={onClose}>Cancelar</Button><Submit icon={Mail} saving={saving.saving}>Gerar convite</Submit></div>
      </form>}
  </Modal>
}
