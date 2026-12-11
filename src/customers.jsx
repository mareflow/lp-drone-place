import React, { useEffect, useId, useState } from 'react'
import { ArrowRight, Pencil, Plus, Save, Trash2, UserRoundPlus } from 'lucide-react'
import { models, normalizeEmail } from './data'
import { Avatar, Badge, Button, Detail, Empty, ErrorMessage, Field, IconButton, Modal, PageHeading, SearchField, SelectOptions, Submit, useSave } from './ui'

const types = { pf: 'Pessoa física', pj: 'Pessoa jurídica' }
const activities = { hobby: 'HOBBY', seguranca: 'SEGURANÇA', mapeamento: 'MAPEAMENTO' }
const companySizes = { mei: 'MEI', micro: 'Microempresa', small: 'Pequeno porte', medium: 'Médio porte', large: 'Grande porte' }
const states = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']
const contactFields = ['name', 'email', 'phone']
const locationFields = ['city', 'state', 'postal_code', 'street', 'street_number', 'district', 'address_extra']
const businessFields = ['legal_name', 'contact_name', 'company_size']
const profileFields = [...contactFields, 'customer_type', 'document', 'activity', ...locationFields, ...businessFields]
const fleetLimit = 100
const numberLimit = 99999

function formatDocument(document, type) {
  if (!document) return ''
  return type === 'pj'
    ? document.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5')
    : document.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
}

function formatPostalCode(code) {
  return code?.replace(/^(\d{5})(\d{3})$/, '$1-$2') || ''
}

function initialProfile(customer) {
  const fields = Object.fromEntries(profileFields.map(key => [key, customer?.[key] ?? '']))
  return {
    ...fields,
    document: formatDocument(fields.document, fields.customer_type),
    postal_code: formatPostalCode(fields.postal_code),
    fleet: (customer?.fleet || []).map(drone => ({ ...drone, key: crypto.randomUUID() })),
  }
}

function cleanProfile(values) {
  if (!Object.hasOwn(types, values.customer_type)) throw new Error('Selecione pessoa física ou pessoa jurídica.')
  const isCompany = values.customer_type === 'pj'
  const document = values.document.trim().replace(/[.\/-]|\s/g, '').toUpperCase()
  const documentFormat = isCompany ? /^[A-Z0-9]{12}\d{2}$/ : /^\d{11}$/
  if (document && !documentFormat.test(document)) {
    throw new Error(isCompany ? 'Informe um CNPJ de 14 posições.' : 'Informe um CPF com 11 dígitos.')
  }
  const postalCode = values.postal_code.trim().replace(/-|\s/g, '')
  if (postalCode && !/^\d{8}$/.test(postalCode)) throw new Error('Informe um CEP com 8 dígitos.')
  const name = values.name.trim()
  if (name.length < 2) throw new Error(isCompany ? 'Informe o nome da empresa.' : 'Informe o nome do cliente.')

  const optional = Object.fromEntries(['activity', ...locationFields].map(key => [key, values[key].trim() || null]))
  const business = Object.fromEntries(businessFields.map(key => [key, isCompany ? values[key].trim() || null : null]))
  const fleet = isCompany ? values.fleet.map(({ model, quantity }) => ({ model: model.trim(), quantity: Number(quantity) })) : []
  if (fleet.some(drone => drone.model.length < 2 || !Number.isInteger(drone.quantity) || drone.quantity < 1 || drone.quantity > numberLimit)) {
    throw new Error('Preencha o modelo e a quantidade de cada equipamento da frota.')
  }
  return {
    ...optional, ...business, name, email: normalizeEmail(values.email), phone: values.phone.trim(),
    customer_type: values.customer_type, document: document || null, postal_code: postalCode || null, fleet,
  }
}

function locality(profile) {
  return [profile.city, profile.state].filter(Boolean).join(' / ')
}

export function CustomersPage({ customers, orders, onOpen, onNew }) {
  const [search, setSearch] = useState('')
  const orderCounts = new Map()
  for (const order of orders) {
    orderCounts.set(order.customer_id, (orderCounts.get(order.customer_id) || 0) + 1)
  }
  const query = search.trim().toLowerCase()
  const filtered = customers.filter(profile => [
    profile.name, profile.email, profile.phone, locality(profile), activities[profile.activity],
  ].join(' ').toLowerCase().includes(query))
  return <>
    <PageHeading title="Clientes" description="Cadastre pessoas e empresas e consulte o histórico de serviço." actions={<Button icon={UserRoundPlus} variant="primary" onClick={onNew}>Novo cliente</Button>} />
    <section className="panel">
      <div className="list-toolbar"><SearchField value={search} onChange={setSearch} placeholder="Buscar por nome, contato, região ou atividade..." /></div>
      {!filtered.length ? <Empty icon={UserRoundPlus} title={customers.length ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado'} /> : <div className="table-scroll">
        <table className="data-table full-table customers-table">
          <thead><tr>
            <th>Cliente</th><th className="customer-segment">Perfil</th><th className="customer-location">Cidade / UF</th>
            <th className="customer-phone">Telefone</th><th className="customer-order-count">Ordens</th><th><span className="sr-only">Ficha do cliente</span></th>
          </tr></thead>
          <tbody>{filtered.map(profile => <tr key={profile.id} onClick={() => onOpen(profile.id)}>
            <td><div className="table-identity"><Avatar name={profile.name} size="small" /><div><strong>{profile.name}</strong><small>{profile.email}</small></div></div></td>
            <td className="customer-segment">{types[profile.customer_type] || '—'}{profile.activity && <small>{activities[profile.activity]}</small>}</td>
            <td className="customer-location">{locality(profile) || '—'}</td>
            <td className="customer-phone">{profile.phone || '—'}</td>
            <td>{orderCounts.get(profile.id) || 0}</td>
            <td><IconButton icon={ArrowRight} label={'Abrir ficha de ' + profile.name} onClick={event => { event.stopPropagation(); onOpen(profile.id) }} /></td>
          </tr>)}</tbody>
        </table>
      </div>}
      <div className="table-footer">{filtered.length} {filtered.length === 1 ? 'cliente' : 'clientes'}</div>
    </section>
  </>
}

function FleetFields({ fleet, setFleet }) {
  const modelIds = useId()
  const update = (key, name, value) => setFleet(fleet.map(drone => drone.key === key ? { ...drone, [name]: value } : drone))
  function addDrone() {
    setFleet([...fleet, { key: crypto.randomUUID(), model: '', quantity: '1' }])
  }
  return <section className="profile-section">
    <div className="section-flex">
      <h3>Frota da empresa</h3>
      <Button icon={Plus} onClick={addDrone} disabled={fleet.length >= fleetLimit}>Adicionar modelo</Button>
    </div>
    {fleet.length > 0 ? <div className="fleet-fields">
      <datalist id={modelIds}>{models.map(model => <option value={model} key={model} />)}</datalist>
      {fleet.map((drone, index) => <div className="fleet-row" key={drone.key}>
        <Field label="Modelo do equipamento"><input value={drone.model} list={modelIds} onChange={event => update(drone.key, 'model', event.target.value)} required minLength={2} maxLength={120} placeholder="Ex. DJI Mavic 3 Enterprise" /></Field>
        <Field label="Quantidade"><input type="number" value={drone.quantity} onChange={event => update(drone.key, 'quantity', event.target.value)} required min="1" max={numberLimit} /></Field>
        <IconButton icon={Trash2} label={'Remover modelo ' + (index + 1)} onClick={() => setFleet(fleet.filter(item => item.key !== drone.key))} />
      </div>)}
    </div> : <p className="muted">Cadastre os modelos e a quantidade de cada equipamento.</p>}
  </section>
}

export function CustomerForm({ customer, save, onDone, onClose, inline = false }) {
  const [values, setValues] = useState(() => initialProfile(customer))
  const isCompany = values.customer_type === 'pj'
  const typeSelected = Boolean(values.customer_type)
  const saving = useSave(input => save(cleanProfile(input)), onDone)
  const field = key => ({ value: values[key], onChange: event => setValues(current => ({ ...current, [key]: event.target.value })) })

  return <Modal title={customer ? 'Editar cliente' : 'Novo cliente'} onClose={onClose} wide>
    <form className="profile-form" onSubmit={event => { event.preventDefault(); saving.save(values) }}>
      <section className="profile-section">
        <h3>Identificação e contato</h3>
        <div className="form-grid">
          <Field label="Tipo de cliente"><select required value={values.customer_type} onChange={event => setValues(current => ({ ...current, customer_type: event.target.value, document: '' }))}>
            <option value="">Selecione o tipo</option>
            <option value="pf">Pessoa física (CPF)</option><option value="pj">Pessoa jurídica (CNPJ)</option>
          </select></Field>
          <Field label="Ramo de atividade"><select {...field('activity')}><option value="">Selecione a atividade</option><SelectOptions options={activities} /></select></Field>
          <Field label={isCompany ? 'Nome da empresa' : 'Nome do cliente'} wide><input {...field('name')} required minLength={2} maxLength={140} autoComplete="off" /></Field>
          {isCompany && <>
            <Field label="Razão social"><input {...field('legal_name')} maxLength={160} autoComplete="off" /></Field>
            <Field label="Responsável pelo contato"><input {...field('contact_name')} maxLength={140} autoComplete="off" /></Field>
          </>}
          {typeSelected && <Field label={isCompany ? 'CNPJ' : 'CPF'}>
            <input {...field('document')} inputMode={isCompany ? 'text' : 'numeric'} autoCapitalize="characters" maxLength={isCompany ? 18 : 14} autoComplete="off" placeholder={isCompany ? '00.000.000/0000-00' : '000.000.000-00'} />
          </Field>}
          {isCompany && <Field label="Porte da empresa"><select {...field('company_size')}><option value="">Selecione o porte</option><SelectOptions options={companySizes} /></select></Field>}
          <Field label="E-mail do cliente"><input {...field('email')} required type="email" minLength={5} maxLength={254} placeholder="cliente@exemplo.com" autoComplete="off" /></Field>
          <Field label="Telefone"><input {...field('phone')} type="tel" maxLength={40} placeholder="(00) 00000-0000" autoComplete="off" /></Field>
        </div>
      </section>
      <section className="profile-section">
        <h3>Endereço</h3>
        <div className="form-grid">
          <Field label="Cidade"><input {...field('city')} maxLength={120} autoComplete="off" /></Field>
          <Field label="Estado (UF)"><select {...field('state')}><option value="">Selecione o estado</option>{states.map(state => <option key={state}>{state}</option>)}</select></Field>
          <Field label="CEP"><input {...field('postal_code')} inputMode="numeric" maxLength={9} placeholder="00000-000" autoComplete="off" /></Field>
          <Field label="Bairro"><input {...field('district')} maxLength={100} autoComplete="off" /></Field>
          <Field label="Logradouro" wide><input {...field('street')} maxLength={160} placeholder="Rua, avenida ou estrada" autoComplete="off" /></Field>
          <Field label="Número"><input {...field('street_number')} maxLength={20} autoComplete="off" /></Field>
          <Field label="Complemento"><input {...field('address_extra')} maxLength={120} autoComplete="off" /></Field>
        </div>
      </section>
      {isCompany && <FleetFields fleet={values.fleet} setFleet={fleet => setValues(current => ({ ...current, fleet }))} />}
      <ErrorMessage message={saving.error} />
      <div className="modal-actions">
        <Button onClick={onClose}>{inline ? 'Voltar para a ordem' : 'Cancelar'}</Button>
        <Submit icon={Save} saving={saving.saving}>{inline ? 'Salvar cliente e continuar' : 'Salvar cliente'}</Submit>
      </div>
    </form>
  </Modal>
}

function CustomerDetails({ customer, orders, onOpenOrder, onNewOrder, onEdit, onClose }) {
  const isCompany = customer.customer_type === 'pj'
  const fleet = customer.fleet || []
  const fleetTotal = fleet.reduce((sum, drone) => sum + drone.quantity, 0)
  return <Modal title={customer.name} subtitle={types[customer.customer_type] || 'Ficha do cliente'} onClose={onClose} wide>
    <div className="order-detail-top"><Avatar name={customer.name} /><Button icon={Pencil} onClick={onEdit}>Editar cadastro</Button></div>
    <section className="profile-section">
      <h3>Identificação e contato</h3>
      <div className="detail-grid">
        <Detail label="Tipo de cliente" value={types[customer.customer_type]} />
        <Detail label="Ramo de atividade" value={activities[customer.activity]} />
        {customer.customer_type && <Detail label={isCompany ? 'CNPJ' : 'CPF'} value={formatDocument(customer.document, customer.customer_type)} />}
        {isCompany && <>
          <Detail label="Porte da empresa" value={companySizes[customer.company_size]} />
          <Detail label="Razão social" value={customer.legal_name} />
          <Detail label="Responsável pelo contato" value={customer.contact_name} />
        </>}
        <Detail label="E-mail" value={customer.email} />
        <Detail label="Telefone" value={customer.phone} />
      </div>
    </section>
    <section className="profile-section">
      <h3>Endereço</h3>
      <div className="detail-grid">
        <Detail label="Cidade / UF" value={locality(customer)} />
        <Detail label="CEP" value={formatPostalCode(customer.postal_code)} />
        <Detail label="Logradouro e número" value={[customer.street, customer.street_number].filter(Boolean).join(', ')} wide />
        <Detail label="Bairro" value={customer.district} />
        <Detail label="Complemento" value={customer.address_extra} />
      </div>
    </section>
    {isCompany && <section className="profile-section">
      <div className="section-flex"><h3>Frota da empresa</h3>{fleet.length > 0 && <span className="muted">{fleetTotal} {fleetTotal === 1 ? 'equipamento' : 'equipamentos'}</span>}</div>
      {fleet.length > 0 ? <div className="compact-list">{fleet.map((drone, index) => <div key={index}><span>{drone.model}</span><strong>{drone.quantity}</strong></div>)}</div> : <p className="muted">Nenhum equipamento cadastrado na frota.</p>}
    </section>}
    <section className="profile-section">
      <div className="section-flex"><h3>Histórico de ordens</h3><Button icon={Plus} onClick={onNewOrder}>Nova ordem</Button></div>
      {orders.length ? <div className="compact-list customer-orders">{orders.map(order => <div key={order.id}>
        <span><strong>{order.code}</strong><small>{order.model}</small></span>
        <Badge value={order.status} />
        <IconButton icon={ArrowRight} label={'Abrir ordem ' + order.code} onClick={() => onOpenOrder(order.id)} />
      </div>)}</div> : <p className="muted">Este cliente ainda não tem ordens de serviço.</p>}
    </section>
  </Modal>
}

export function CustomerProfileDialog({ summary, loadProfile, editing, onSave, onSaved, ...details }) {
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const { id } = summary
  useEffect(() => {
    if (!loadProfile) return
    let active = true
    loadProfile(id).then(row => {
      if (active) setProfile(row)
    }).catch(issue => {
      if (active) setError(issue.message || 'Não foi possível abrir a ficha.')
    })
    return () => { active = false }
  }, [loadProfile, id, attempt])

  const customer = loadProfile ? profile : summary
  if (!customer) {
    return <Modal title={summary.name} onClose={details.onClose}>
      {error ? <>
        <ErrorMessage message={error} />
        <div className="modal-actions"><Button onClick={() => { setError(''); setAttempt(value => value + 1) }}>Tentar novamente</Button></div>
      </> : <p className="muted" role="status">Carregando ficha do cliente…</p>}
    </Modal>
  }

  if (editing) {
    return <CustomerForm customer={customer} save={values => onSave(customer, values)} onDone={row => { setProfile(row); onSaved(row) }} onClose={details.onClose} />
  }
  return <CustomerDetails {...details} customer={customer} />
}
