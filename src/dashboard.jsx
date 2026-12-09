import React, { useMemo, useState } from 'react'
import { ArrowRight, ArrowUpRight, CalendarRange, CheckCircle2, ChevronDown, ClipboardList, Clock3, Drone, ListFilter, PackageCheck, Plus, Radar, Tag, Wrench } from 'lucide-react'
import { dateInput, leadSourceLabel, leadSources, relativeDate, statuses, timeOnly, today } from './data'
import { Badge, Button, Empty, Hero, IconButton, LinkButton, PageHeading, PanelHeading, SearchField, SelectOptions } from './ui'

const stats = [
  { title: 'Ordens abertas', icon: ClipboardList, color: 'blue', note: 'Em acompanhamento', filter: 'open' },
  { title: 'Em manutenção', icon: Wrench, color: 'violet', note: 'Na bancada técnica', filter: 'repair' },
  { title: 'Aguardando aprovação', icon: Clock3, color: 'amber', note: 'Orçamentos em análise', filter: 'awaiting_approval' },
  { title: 'Concluídas no mês', icon: CheckCircle2, color: 'green', note: 'Entregues ao cliente', filter: 'this-month' },
]
const flow = [
  { name: 'Envio e recebimento', filter: 'reception', statuses: ['awaiting_shipping', 'shipped', 'received'], color: 'sky' },
  { name: 'Em diagnóstico', filter: 'diagnosis', statuses: ['diagnosis'], color: 'violet' },
  { name: 'Aguardando aprovação', filter: 'awaiting_approval', statuses: ['awaiting_approval'], color: 'amber' },
  { name: 'Manutenção e testes', filter: 'workbench', statuses: ['repair', 'testing'], color: 'blue' },
  { name: 'Pronto para entrega', filter: 'ready', statuses: ['ready'], color: 'green' },
]
const flowFilters = new Map(flow.filter(step => step.statuses.length > 1).map(step => [step.filter, step]))
const filters = {
  all: 'Todos os status', open: 'Ordens abertas', 'this-month': 'Concluídas no mês',
  ...Object.fromEntries([...flowFilters].map(([key, step]) => [key, step.name])),
  ...Object.fromEntries(Object.entries(statuses).map(([key, { label }]) => [key, label])),
}
const sourceFilters = { all: 'Todas as origens', ...leadSources, unreported: 'Origem não informada' }

export const isOpen = order => !['cancelled', 'delivered'].includes(order.status)
export const isDeliveredThisMonth = order => order.status === 'delivered' && order.delivered_at && dateInput(order.delivered_at).slice(0, 7) === today().slice(0, 7)
const includes = (text, search) => text.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '').includes(search.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, ''))

export function OrderTable({ orders, onOpen, full = false }) {
  if (!orders.length) return <Empty icon={ClipboardList} title="Nenhuma ordem encontrada" text="As ordens correspondentes aparecem aqui." />
  return <div className="table-scroll">
    <table className={`data-table orders-table ${full ? 'full-table' : ''}`}>
      <thead><tr><th>Ordem / Equipamento</th><th className="table-customer">Cliente</th><th>Status</th>{full && <th className="table-origin">Origem</th>}<th className="table-receipt">Recebimento</th><th><span className="sr-only">Detalhes</span></th></tr></thead>
      <tbody>{orders.map(order => <tr key={order.id} onClick={() => onOpen(order.id)}>
        <td>
          <div className="table-identity">
            <span className="equipment-icon"><Drone size={19} strokeWidth={1.7} aria-hidden="true" /></span>
            <div><strong className="order-code">{order.code}</strong><small>{order.model}</small><small className="order-mobile-meta">{order.customer_name}</small></div>
          </div>
        </td>
        <td className="table-customer">{order.customer_name}</td>
        <td><Badge value={order.status} />{full && <small className="order-mobile-meta">{leadSourceLabel(order.lead_source)}</small>}</td>
        {full && <td className="table-origin"><span className="lead-source">{leadSourceLabel(order.lead_source)}</span></td>}
        <td className="table-receipt"><span className="table-date">{relativeDate(order.received_at)}</span>{order.received_at && <small>{timeOnly(order.received_at)}</small>}</td>
        <td><IconButton icon={ArrowRight} label={'Abrir ordem ' + order.code} className="row-arrow" onClick={event => { event.stopPropagation(); onOpen(order.id) }} /></td>
      </tr>)}</tbody>
    </table>
  </div>
}

function MaintenanceFlow({ open, onOrders }) {
  const [hovered, setHovered] = useState(null)
  const [focused, setFocused] = useState(null)
  const active = hovered ?? focused
  const steps = flow.map(step => ({
    ...step,
    count: open.filter(order => step.statuses.includes(order.status)).length,
  }))
  const selected = steps.find(step => step.filter === active)
  let angle = 0
  const arcs = steps.filter(step => step.count > 0).map(step => {
    const start = angle
    angle += step.count / open.length * 360
    const gap = Math.min(3, (angle - start) * 0.2)
    const color = `var(--flow-${step.color})`
    const fill = active && active !== step.filter ? `color-mix(in srgb, ${color} 24%, var(--ring-rail))` : color
    return `${fill} ${start}deg ${angle - gap}deg, var(--ring-rail) ${angle - gap}deg ${angle}deg`
  })
  const ring = arcs.length ? `conic-gradient(from -90deg, ${arcs.join(', ')})` : 'var(--ring-rail)'

  return <section className="panel flow-panel">
    <PanelHeading icon={Radar} title="Fluxo de manutenção" description="Ordens abertas por etapa." />
    <div className="flow-body">
      <div className="flow-ring" aria-hidden="true">
        <span className="flow-ring-arc" style={{ background: ring }} />
        <div className="flow-ring-value"><strong>{selected?.count ?? open.length}</strong><small>{selected ? 'Nesta etapa' : 'Em aberto'}</small></div>
      </div>
      <div className="flow-list" aria-label="Filtrar ordens por etapa">
        {steps.map(step => <button
          key={step.filter}
          type="button"
          className={`flow-item ${step.filter === active ? 'is-highlighted' : ''}`}
          style={{ '--stage-color': `var(--flow-${step.color})` }}
          onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(step.filter) }}
          onPointerLeave={() => setHovered(null)}
          onFocus={() => setFocused(step.filter)}
          onBlur={() => setFocused(null)}
          onClick={() => onOrders(step.filter)}
        >
          <span className="flow-dot" aria-hidden="true" /><span>{step.name}</span><strong>{step.count}</strong>
        </button>)}
      </div>
    </div>
  </section>
}

export function Dashboard({ data, role, onNew, onOrders, onOpen }) {
  const [range, setRange] = useState(30)
  const [rangeOpen, setRangeOpen] = useState(false)
  const orders = data.orders
  const open = orders.filter(isOpen)
  const monthly = orders.filter(isDeliveredThisMonth).length
  const values = [open.length, orders.filter(row => row.status === 'repair').length, orders.filter(row => row.status === 'awaiting_approval').length, monthly]
  const ready = orders.filter(order => order.status === 'ready').slice(0, 3)
  const recent = orders.filter(order => new Date(order.created_at) >= new Date(Date.now() - range * 86400000)).slice(0, 5)
  return <>
    <PageHeading title={role === 'owner' ? 'Visão geral' : 'Bancada técnica'} description={role === 'owner' ? 'Acompanhe a operação da sua assistência técnica.' : 'Organize os diagnósticos e as manutenções da oficina.'} actions={<>
      <div className="popover-anchor">
        <Button icon={CalendarRange} aria-expanded={rangeOpen} onClick={() => setRangeOpen(!rangeOpen)}>Últimos {range} dias <ChevronDown size={14} /></Button>
        {rangeOpen && <div className="popover range-popover">{[7, 15, 30, 90].map(days => <button key={days} className={days === range ? 'selected' : ''} onClick={() => { setRange(days); setRangeOpen(false) }}>Últimos {days} dias</button>)}</div>}
      </div>
      <Button variant="primary" icon={Plus} onClick={onNew}>Nova ordem</Button>
    </>} />

    <Hero className="dashboard-hero" title={<>Central de <br /><span>manutenção</span></>} description="Acompanhe cada drone da entrada na oficina à entrega.">
      <Button icon={ArrowRight} className="hero-link" onClick={() => onOrders('all')}>Ver ordens de serviço</Button>
    </Hero>

    <section className="stats-grid" aria-label="Indicadores da oficina">
      {stats.map(({ title, icon: Icon, color, note, filter }, index) => <button className={`stat-card metric-${color}`} key={title} onClick={() => onOrders(filter)}>
        <div className="stat-top"><div className={`stat-icon tone-${color}`}><Icon size={18} strokeWidth={1.65} aria-hidden="true" /></div><ArrowUpRight className="stat-arrow" size={16} aria-hidden="true" /></div>
        <span className="stat-label">{title}</span>
        <strong>{values[index]}</strong>
        <span className="stat-note">{note}</span>
      </button>)}
    </section>

    <div className="dashboard-grid">
      <section className="panel recent-panel">
        <PanelHeading icon={ClipboardList} title="Ordens recentes" description={`Entradas nos últimos ${range} dias.`} actions={<LinkButton onClick={() => onOrders('all')}>Ver todas</LinkButton>} />
        <OrderTable orders={recent} onOpen={onOpen} />
      </section>

      <div className="dashboard-side">
        <MaintenanceFlow open={open} onOrders={onOrders} />
        <section className="panel delivery-panel">
          <PanelHeading icon={PackageCheck} title="Prontos para entrega" actions={<LinkButton onClick={() => onOrders('ready')}>Ver ordens</LinkButton>} />
          {ready.length ? <div className="delivery-list">{ready.map(order => <button key={order.id} onClick={() => onOpen(order.id)}>
            <span className="delivery-order-code">{order.code}</span>
            <span><strong>{order.customer_name}</strong><small>{order.model}</small></span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>)}</div> : <p className="panel-note">Nenhum equipamento pronto para entrega.</p>}
        </section>
      </div>
    </div>
  </>
}

export function OrdersPage({ orders, filter, setFilter, onNew, onOpen }) {
  const [search, setSearch] = useState('')
  const [source, setSource] = useState('all')
  const filtered = useMemo(() => orders.filter(row => {
    const group = flowFilters.get(filter)
    let matching = filter === 'all' || row.status === filter
    if (filter === 'open') matching = isOpen(row)
    if (filter === 'this-month') matching = isDeliveredThisMonth(row)
    if (group) matching = group.statuses.includes(row.status)
    const sourceMatch = source === 'all' || (source === 'unreported' ? !row.lead_source : row.lead_source === source)
    return matching && sourceMatch && includes([row.code, row.customer_name, row.model, row.email, row.serial].join(' '), search.trim())
  }), [orders, filter, source, search])
  return <>
    <PageHeading title="Ordens de serviço" description="Registre e acompanhe o reparo de cada equipamento." actions={<Button icon={Plus} variant="primary" onClick={onNew}>Nova ordem</Button>} />
    <section className="panel">
      <div className="list-toolbar">
        <SearchField value={search} onChange={setSearch} />
        <div className="order-filters">
          <label className="filter-field"><ListFilter size={17} aria-hidden="true" /><select aria-label="Filtrar por status" value={filter} onChange={event => setFilter(event.target.value)}><SelectOptions options={filters} /></select></label>
          <label className="filter-field"><Tag size={17} aria-hidden="true" /><select aria-label="Filtrar por origem" value={source} onChange={event => setSource(event.target.value)}><SelectOptions options={sourceFilters} /></select></label>
        </div>
      </div>
      <OrderTable orders={filtered} full onOpen={onOpen} />
      <div className="table-footer">{filtered.length} {filtered.length === 1 ? 'ordem' : 'ordens'}</div>
    </section>
  </>
}
