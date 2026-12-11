export const timeZone = 'America/Sao_Paulo'
export const roles = { owner: 'Proprietário', technician: 'Técnico' }
export const statuses = {
  awaiting_shipping: { label: 'Aguardando envio', color: 'slate' },
  shipped: { label: 'Em transporte', color: 'sky' },
  received: { label: 'Recebido', color: 'sky' },
  diagnosis: { label: 'Em diagnóstico', color: 'violet' },
  awaiting_approval: { label: 'Aguardando aprovação', color: 'amber' },
  repair: { label: 'Em manutenção', color: 'blue' },
  testing: { label: 'Em testes', color: 'violet' },
  ready: { label: 'Pronto para entrega', color: 'green' },
  delivered: { label: 'Entregue', color: 'green' },
  cancelled: { label: 'Cancelado', color: 'red' },
}
export const leadSources = {
  google: 'GOOGLE',
  facebook: 'FACEBOOK',
  instagram: 'INSTAGRAM',
  indicacao: 'INDICAÇÃO',
  cliente: 'CLIENTE',
  passante: 'PASSANTE',
  outros: 'OUTROS',
}
export const leadSourceLabel = source => leadSources[source] || 'Não informada'
export const normalizeEmail = email => (email || '').trim().toLowerCase()
export const quoteStatuses = {
  draft: { label: 'Rascunho', color: 'slate' },
  sent: { label: 'Enviado', color: 'blue' },
  approved: { label: 'Aprovado', color: 'green' },
  declined: { label: 'Recusado', color: 'red' },
}
export const events = {
  created: 'Ordem registrada',
  update: 'Atualização da oficina',
}
export const deliveryLabels = { shipping: 'Envio por transportadora ou Correios', dropoff: 'Entrega na oficina' }
export const models = [
  'DJI Mini 2', 'DJI Mini 2 SE', 'DJI Mini 3', 'DJI Mini 3 Pro', 'DJI Mini 4K',
  'DJI Mini 4 Pro', 'DJI Mini 5 Pro', 'DJI Air 2S', 'DJI Air 3', 'DJI Air 3S',
  'DJI Mavic 3', 'DJI Mavic 3 Pro', 'DJI Mavic 4 Pro', 'DJI Avata', 'DJI Avata 2', 'DJI Neo', 'DJI Flip',
]

const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' })
export const dateInput = (value = new Date()) => localDate.format(new Date(value)).replace(' ', 'T')
export const today = () => dateInput().slice(0, 10)
export const dateOnly = value => value ? new Intl.DateTimeFormat('pt-BR', { timeZone, day: '2-digit', month: 'short' }).format(new Date(value.length === 10 ? value + 'T12:00:00-03:00' : value)).replace(' de ', ' ').replace('.', '') : '—'
export const dateTime = value => value ? new Intl.DateTimeFormat('pt-BR', { timeZone, dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—'
export const timeOnly = value => value ? new Intl.DateTimeFormat('pt-BR', { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : '—'
export const money = cents => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(cents) / 100)
export const initials = name => (name || 'DP').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
export const totalQuote = quote => quote.items.reduce((total, item) => total + item.quantity * item.unit_cents, 0)
export const fromLocal = value => value ? new Date(value + ':00-03:00').toISOString() : null
export const eventLabel = kind => events[kind] || statuses[kind]?.label || kind
export const trackingToken = () => 'DP-' + crypto.randomUUID().replaceAll('-', '').slice(0, 20).toUpperCase()
export const dateDays = (offset, time = '12:00') => `${dateInput(new Date(Date.now() + offset * 86400000)).slice(0, 10)}T${time}:00-03:00`

export function relativeDate(value) {
  if (!value) return '—'
  const date = dateInput(value).slice(0, 10)
  if (date === today()) return 'Hoje'
  if (date === dateInput(new Date(Date.now() - 86400000)).slice(0, 10)) return 'Ontem'
  return dateOnly(value)
}

const demoStaff = [
  { id: 'admin', name: 'Marcos Lima', role: 'owner', email: 'marcos@droneplace.example' },
  { id: 'tech', name: 'Lucas Teixeira', role: 'technician', email: 'lucas@droneplace.example' },
  { id: 'tech2', name: 'Fernanda Alves', role: 'technician', email: 'fernanda@droneplace.example' },
]
const demoSources = Object.keys(leadSources)

function withDemoCustomers(data) {
  const byEmail = new Map((data.customers || []).map(profile => [profile.email, profile]))
  const orders = data.orders.map(order => {
    if (order.customer_id) return order
    const email = normalizeEmail(order.email)
    if (!email) return order
    if (!byEmail.has(email)) {
      byEmail.set(email, {
        id: 'cliente-' + order.id, name: order.customer_name, email, phone: order.phone || '',
        created_at: order.created_at, updated_at: order.updated_at,
      })
    }
    return { ...order, customer_id: byEmail.get(email).id }
  })
  return { ...data, orders, customers: [...byEmail.values()] }
}

function initialDemo() {
  const people = [
    ['Rafael Mendes', 'DJI Mini 4 Pro', 'diagnosis', 0, '09:42'],
    ['Camila Rocha', 'DJI Air 3', 'awaiting_approval', -1, '16:15'],
    ['Bruno Almeida', 'DJI Mavic 3 Pro', 'repair', -1, '14:20'],
    ['Juliana Costa', 'DJI Avata 2', 'received', -2, '11:08'],
    ['Felipe Santos', 'DJI Mini 3 Pro', 'ready', -2, '09:55'],
    ['Mariana Nunes', 'DJI Mini 4 Pro', 'awaiting_shipping', -2, '08:30'],
    ['Pedro Martins', 'DJI Air 3S', 'shipped', -3, '14:00'],
    ['Beatriz Ribeiro', 'DJI Mini 3', 'awaiting_shipping', -3, '10:00'],
  ]
  const otherNames = ['André Melo', 'Paula Gomes', 'Eduardo Pires', 'Carolina Souza', 'Gabriel Dias', 'Letícia Silva', 'Thiago Cruz', 'Amanda Pinto', 'Diego Castro', 'Larissa Leal', 'Leandro Moura', 'Cíntia Barros', 'Marcelo Duarte', 'Patrícia Reis', 'Ricardo Freitas', 'Luana Vieira', 'Renato Prado', 'Ana Carvalho', 'João Ramos', 'Daniela Lopes', 'Caio Nogueira', 'Roberta Melo']
  const otherStates = [...Array(6).fill('repair'), ...Array(3).fill('awaiting_approval'), 'diagnosis', ...Array(12).fill('delivered')]
  const rows = [...people, ...otherNames.map((name, index) => [
    name, models[index % models.length], otherStates[index], -3 - Math.floor(index / 5), '09:00',
  ])]
  const demoDescription = ['A câmera apresenta falhas de estabilização após uma queda.', 'Avaliação do gimbal e checagem de sensores.', 'Substituição do braço frontal e teste de voo.', 'Inspeção do drone após pouso de emergência.']
  const orders = rows.map(([customer, model, status, offset, time], index) => {
    const created = dateDays(offset, time)
    const isReceived = !['shipped', 'awaiting_shipping'].includes(status)
    return {
      id: `demo-${index + 1}`, code: `DP-${1048 - index}`,
      tracking_code: index === 0 ? 'DP-EXEMPLO1048' : `DP-EXEMPLO${1048 - index}`,
      customer_name: customer, email: index === 0 ? 'rafael@exemplo.com' : `${customer.split(' ')[0].toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')}@exemplo.com`,
      phone: '', serial: '', model,
      description: demoDescription[index % demoDescription.length], delivery_method: index % 2 ? 'dropoff' : 'shipping',
      status, lead_source: demoSources[index % demoSources.length],
      shipped_at: isReceived || status === 'shipped' ? dateDays(offset - 1, '15:30') : null,
      received_at: isReceived ? created : null, delivered_at: status === 'delivered' ? dateDays(-index % 6, time) : null,
      inbound_tracking: '', outbound_tracking: '', assigned_to: index % 2 ? 'tech2' : 'tech',
      created_at: created, updated_at: created, public_note: '', internal_note: '',
      events: [
        ...(status !== 'awaiting_shipping' ? [{ id: `${index}-a`, kind: status, created_at: created, note: '' }] : []),
        ...(isReceived && status !== 'received' ? [{ id: `${index}-b`, kind: 'received', created_at: created, note: '' }] : []),
        { id: `${index}-c`, kind: 'created', created_at: dateDays(offset - 2, '10:00'), note: '' },
      ],
    }
  })
  const quotes = [
    { id: 'quote-1', code: 'ORC-302', status: 'sent', order_id: 'demo-2', valid_until: dateDays(7).slice(0, 10), items: [{ description: 'Substituição do conjunto do gimbal', quantity: 1, unit_cents: 64000 }, { description: 'Mão de obra e calibração', quantity: 1, unit_cents: 15000 }], terms: 'Prazo estimado de 5 dias úteis após aprovação. Pagamento via Pix ou cartão.', created_at: dateDays(-1), updated_at: dateDays(-1) },
    { id: 'quote-2', code: 'ORC-301', status: 'approved', order_id: 'demo-3', valid_until: dateDays(5).slice(0, 10), items: [{ description: 'Braço frontal e teste funcional', quantity: 1, unit_cents: 96000 }], terms: '', created_at: dateDays(-2), updated_at: dateDays(-2) },
  ]
  const transactions = [
    { id: 'fin-1', order_id: 'demo-3', kind: 'income', description: 'Manutenção e troca de braço', amount_cents: 96000, due_on: today(), paid_on: today(), method: 'Pix' },
    { id: 'fin-2', order_id: 'demo-2', kind: 'income', description: 'Reparo do conjunto do gimbal', amount_cents: 79000, due_on: dateDays(7).slice(0, 10), paid_on: null, method: '' },
    { id: 'fin-3', order_id: null, kind: 'expense', description: 'Peças e insumos da oficina', amount_cents: 28600, due_on: today(), paid_on: today(), method: 'Cartão' },
  ]
  return withDemoCustomers({ orders, quotes, transactions, staff: demoStaff })
}

export function loadDemo() {
  try {
    const stored = JSON.parse(localStorage.getItem('drone-place-demo-1'))
    if (stored?.orders && stored?.quotes) return withDemoCustomers(stored)
  } catch {
    // A fresh simulation works when this browser disables local storage.
  }
  return initialDemo()
}

export function storeDemo(data) {
  try { localStorage.setItem('drone-place-demo-1', JSON.stringify(data)) } catch { /* browser storage unavailable */ }
}

export const blankOrder = {
  model: '', serial: '', description: '',
  status: 'awaiting_shipping', lead_source: null, delivery_method: 'shipping',
  shipped_at: null, received_at: null, delivered_at: null,
  inbound_tracking: '', outbound_tracking: '', assigned_to: null, public_note: '', internal_note: '',
}

export function applyDemoChange(data, collection, original, values) {
  const entries = data[collection]
  const now = new Date().toISOString()
  const row = { ...original, ...values, updated_at: now }
  if (collection === 'customers') {
    const otherProfiles = entries.filter(profile => profile.id !== original?.id)
    if (otherProfiles.some(profile => profile.email === row.email)) {
      throw new Error('Já existe um cliente cadastrado com este e-mail.')
    }
    if (row.document && otherProfiles.some(profile => profile.document === row.document)) {
      throw new Error('Já existe um cliente cadastrado com este CPF ou CNPJ.')
    }
  }
  if (!original) {
    row.id = crypto.randomUUID()
    row.created_at = now
    if (collection === 'orders') {
      const profile = data.customers.find(customer => customer.id === row.customer_id)
      if (!profile) throw new Error('Selecione um cliente cadastrado.')
      row.customer_id = profile.id
      row.customer_name = profile.name
      row.email = profile.email
      row.phone = profile.phone
      row.code = `DP-${Math.max(1048, ...entries.map(entry => Number(entry.code.slice(3)) || 0)) + 1}`
      row.tracking_code = trackingToken()
    }
    if (collection === 'quotes') row.code = `ORC-${Math.max(302, ...entries.map(entry => Number(entry.code.slice(4)) || 0)) + 1}`
  }
  if (collection === 'orders') {
    const newEvents = []
    const add = (kind, note = '') => newEvents.unshift({ id: crypto.randomUUID(), kind, note, created_at: now })
    if (!original) add('created')
    if (row.status !== (original?.status || 'awaiting_shipping')) add(row.status)
    if (row.public_note && row.public_note !== original?.public_note) add('update', row.public_note)
    row.events = [...newEvents, ...(original?.events || [])]
  }
  const updated = original ? entries.map(entry => entry.id === original.id ? row : entry) : [row, ...entries]
  return [{ ...data, [collection]: updated }, row]
}

export async function initDatabase() {
  const config = await fetch('/api/config').then(response => response.json())
  if (!config.url || !config.key) return null
  const { createClient } = await import('@supabase/supabase-js')
  return createClient(config.url, config.key)
}

const tables = { orders: 'dp_orders', customers: 'dp_customers', quotes: 'dp_quotes', transactions: 'dp_transactions', staff: 'dp_staff' }
const customerListColumns = ['id', 'name', 'email', 'phone', 'customer_type', 'activity', 'city', 'state', 'created_at', 'updated_at']
export const customerSummary = profile => Object.fromEntries(customerListColumns.map(key => [key, profile[key]]))

export const result = ({ data, error }) => {
  if (error) throw error
  return data
}

async function readPages(client, collection, withCreatedAt) {
  let rows = []
  const size = 200
  const columns = collection === 'customers' ? customerListColumns.join(',') : '*'
  for (let start = 0; ; start += size) {
    const sortColumn = withCreatedAt ? 'created_at' : 'id'
    let query = client.from(tables[collection]).select(columns).order(sortColumn, { ascending: false })
    if (withCreatedAt) query = query.order('id', { ascending: false })
    const page = result(await query.range(start, start + size - 1))
    rows = rows.concat(page)
    if (page.length < size) return rows
  }
}

export async function loadLive(client, isOwner) {
  const [orders, customers, quotes, transactions, staff] = await Promise.all([
    readPages(client, 'orders', true), readPages(client, 'customers', true), readPages(client, 'quotes', true),
    isOwner ? readPages(client, 'transactions', true) : [], readPages(client, 'staff', false),
  ])
  return { orders, customers, quotes, transactions, staff }
}

export async function saveLive(client, collection, row, values) {
  let query = client.from(tables[collection])
  if (row) {
    query = query.update(values).eq('id', row.id).eq('updated_at', row.updated_at)
  } else {
    query = query.insert(values)
  }
  const response = await query.select().maybeSingle()
  if (collection === 'customers' && response.error?.code === '23505') {
    if (response.error.message.includes('dp_customers_document_key')) {
      throw new Error('Já existe um cliente cadastrado com este CPF ou CNPJ.')
    }
    throw new Error('Já existe um cliente cadastrado com este e-mail.')
  }
  const saved = result(response)
  if (!saved) throw new Error('Este registro foi atualizado em outra sessão. Feche o formulário e atualize a página antes de tentar novamente.')
  return saved
}

export async function fetchCustomer(client, id) {
  return result(await client.from(tables.customers).select('*').eq('id', id).single())
}

export async function fetchEvents(client, orderId) {
  return result(await client.from('dp_order_events').select('id,kind,note,created_at').eq('order_id', orderId).order('id', { ascending: false }).limit(100))
}

export async function trackOrder(code, email) {
  const response = await fetch('/api/portal/track', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, email }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a operação.')
  return data
}
