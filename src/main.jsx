import React, { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUpRight, Building2, CheckCircle2, ChevronDown, ChevronRight, ClipboardList, FileText, LayoutDashboard, LogIn, LogOut, Menu, ShieldCheck, UserRound, Users, Wallet, Wrench, X } from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './styles.css'
import { applyDemoChange, customerSummary, fetchCustomer, fetchEvents, initDatabase, loadDemo, loadLive, result, roles, saveLive, storeDemo, trackOrder } from './data'
import { Dashboard, OrdersPage } from './dashboard'
import { CustomerForm, CustomerProfileDialog, CustomersPage } from './customers'
import { FinancePage, InviteForm, OrderDetails, OrderForm, QuoteForm, QuotesPage, TeamPage, TransactionForm } from './workshop'
import { LoginPage, PortalPage } from './portal'
import { downloadQuote } from './pdf'
import { Avatar, Brand, Button, Empty, ErrorMessage, IconButton } from './ui'

const navigation = [
  { path: '/', label: 'Visão geral', icon: LayoutDashboard },
  { path: '/ordens', label: 'Ordens de serviço', icon: ClipboardList },
  { path: '/clientes', label: 'Clientes', icon: Users },
  { path: '/orcamentos', label: 'Orçamentos', icon: FileText },
  { path: '/financeiro', label: 'Financeiro', icon: Wallet, owner: true },
]
const settings = [{ path: '/equipe', label: 'Equipe', icon: ShieldCheck, owner: true }]
const currentLocation = () => ({ path: window.location.pathname.replace(/\/$/, '') || '/', demo: new URLSearchParams(window.location.search).has('demo') })
const blankData = { orders: [], customers: [], quotes: [], transactions: [], staff: [] }

function Shell({ route, role, person, demo, navigate, onRole, onLogin, onPortal, onSignOut, children }) {
  const [popover, setPopover] = useState('')
  const [mobile, setMobile] = useState(false)
  const mainRef = useRef(null)
  const previousRoute = useRef(route)
  const canSee = row => !row.owner || role === 'owner'
  const group = array => array.filter(canSee).map(item => <button type="button" key={item.path} className={`nav-item ${route === item.path ? 'active' : ''}`} aria-current={route === item.path ? 'page' : undefined} onClick={() => open(item.path)}>
    <item.icon size={19} strokeWidth={1.8} /><span>{item.path === '/' && role === 'technician' ? 'Bancada técnica' : item.label}</span>
    {route === item.path && <span className="nav-indicator" />}
  </button>)
  const page = [...navigation, ...settings].find(item => item.path === route)
  const label = route === '/' && role === 'technician' ? 'Bancada técnica' : page?.label || 'Operação'
  function open(path) {
    setPopover('')
    setMobile(false)
    navigate(path)
  }
  useEffect(() => {
    function outside(event) {
      if (!event.target.closest('[data-menu-area]')) setPopover('')
    }
    function escape(event) {
      if (event.key === 'Escape') {
        setPopover('')
        setMobile(false)
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  useEffect(() => {
    if (previousRoute.current !== route) {
      previousRoute.current = route
      mainRef.current.focus({ preventScroll: true })
    }
  }, [route])

  const profileMenu = <div className="popover profile-popover">
    <div className="profile-popover-title"><strong>{person.name}</strong><small>{roles[role]}</small></div>
    {demo ? <>
      <button className={role === 'owner' ? 'selected' : ''} onClick={() => { onRole('owner'); setPopover(''); setMobile(false) }}><ShieldCheck size={17} />Visão do proprietário</button>
      <button className={role === 'technician' ? 'selected' : ''} onClick={() => { onRole('technician'); setPopover(''); setMobile(false) }}><Wrench size={17} />Visão do técnico</button>
      <button onClick={onPortal}><UserRound size={17} />Visão do cliente</button>
      <button onClick={onLogin}><LogIn size={17} />Entrar na oficina</button>
    </> : <button onClick={onSignOut}><LogOut size={17} />Sair da oficina</button>}
  </div>

  return <div className="app-shell">
    {mobile && <button className="mobile-shade" aria-label="Fechar menu" onClick={() => setMobile(false)} />}
    <aside className={`sidebar ${mobile ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand"><Brand onClick={() => open('/')} /><IconButton icon={X} label="Fechar menu" className="mobile-close" onClick={() => setMobile(false)} /></div>
      <div className="workspace-card">
        <span className="workspace-icon"><Building2 size={17} strokeWidth={1.8} /></span>
        <div><strong>Oficina Drone Place</strong><small><i aria-hidden="true" />{demo ? 'Modo demonstração' : 'Ambiente da oficina'}</small></div>
      </div>
      <nav aria-label="Menu da oficina" className="sidebar-nav">
        <div className="nav-group"><div className="nav-caption">OPERAÇÃO</div>{group(navigation)}</div>
        {role === 'owner' && <div className="nav-group"><div className="nav-caption">ADMINISTRAÇÃO</div>{group(settings)}</div>}
      </nav>
      <div className="sidebar-bottom">
        {demo && <button className="sidebar-login" onClick={onLogin}><LogIn size={17} /><span>Entrar na oficina</span><ArrowUpRight size={15} /></button>}
        <div className="popover-anchor sidebar-profile" data-menu-area>
          {popover === 'side-profile' && profileMenu}
          <button className="profile-button" onClick={() => setPopover(popover === 'side-profile' ? '' : 'side-profile')} aria-expanded={popover === 'side-profile'} aria-label="Perfil e visões de acesso">
            <Avatar name={person.name} /><span><strong>{person.name}</strong><small>{roles[role]}</small></span><ChevronDown size={15} />
          </button>
        </div>
      </div>
    </aside>

    <div className="app-content">
      <header className="topbar">
        <div className="breadcrumb">
          <IconButton icon={Menu} label="Abrir menu" className="mobile-menu" aria-expanded={mobile} onClick={() => setMobile(true)} />
          <span>{route === '/equipe' ? 'Administração' : 'Operação'}</span><ChevronRight size={14} aria-hidden="true" /><strong>{label}</strong>
          <span className="mobile-brand">Drone<span>Place</span></span>
        </div>
        <div className="top-actions">
          <Button className="portal-button" aria-label="Portal do cliente" onClick={onPortal}>
            <span className="portal-label">Portal do cliente</span><span className="portal-label-compact">Portal</span><ArrowUpRight size={16} aria-hidden="true" />
          </Button>
          <div className="top-divider" />
          <div className="popover-anchor" data-menu-area>
            <button className="top-avatar" onClick={() => setPopover(popover === 'profile' ? '' : 'profile')} aria-label="Abrir menu de perfil" aria-expanded={popover === 'profile'}><Avatar name={person.name} size="small" /></button>
            {popover === 'profile' && profileMenu}
          </div>
        </div>
      </header>
      <main key={route} id="main" ref={mainRef} tabIndex={-1} aria-label={label} className="main-area screen-enter">{children}</main>
    </div>
  </div>
}

function App() {
  const [location, setLocation] = useState(currentLocation)
  const [demoData, setDemoData] = useState(loadDemo)
  const [demoRole, setDemoRole] = useState('owner')
  const [client, setClient] = useState(null)
  const [session, setSession] = useState(null)
  const [member, setMember] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [liveData, setLiveData] = useState(blankData)
  const [dataLoading, setDataLoading] = useState(false)
  const [dataError, setDataError] = useState('')
  const [dialog, setDialog] = useState(null)
  const [orderFilter, setOrderFilter] = useState('all')
  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)
  const toastRef = useRef(null)
  const loadingAccount = useRef(null)
  const demo = !member || location.demo
  const data = demo ? demoData : liveData
  const role = demo ? demoRole : member.role
  const person = demo ? demoData.staff.find(user => user.role === demoRole) : member
  const path = location.path

  function go(path, demoMode = location.demo) {
    const next = path + (demoMode ? '?demo=1' : '')
    if (window.location.pathname + window.location.search !== next) window.history.pushState({}, '', next)
    setLocation(currentLocation())
    setDialog(null)
    window.scrollTo(0, 0)
  }
  function notify(message, tone = 'success') {
    clearTimeout(toastTimer.current)
    if (toastRef.current?.matches(':popover-open')) toastRef.current.hidePopover()
    setToast({ message, tone })
    toastTimer.current = setTimeout(() => setToast(null), 3800)
  }

  useEffect(() => {
    function back() {
      setLocation(currentLocation())
      setDialog(null)
    }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])

  useEffect(() => {
    if (toast && toastRef.current?.showPopover) toastRef.current.showPopover()
  }, [toast])

  useEffect(() => {
    let active = true
    let subscription
    initDatabase().then(database => {
      if (!active || !database) {
        if (active) setAuthLoading(false)
        return
      }
      setClient(database)
      subscription = database.auth.onAuthStateChange((event, current) => {
        if (!active) return
        setSession(current)
        if (!current) {
          setMember(null)
          setLiveData(blankData)
          setAuthLoading(false)
        }
      }).data.subscription
    }).catch(() => { if (active) setAuthLoading(false) })
    return () => {
      active = false
      subscription?.unsubscribe()
    }
  }, [])

  const readMember = useCallback(async userId => {
    if (!client || !userId) return null
    return result(await client.from('dp_staff').select('*').eq('id', userId).maybeSingle())
  }, [client])

  useEffect(() => {
    const userId = session?.user?.id
    if (!client || !userId) return
    let active = true
    loadingAccount.current = userId
    setAuthLoading(true)
    readMember(userId).then(user => { if (active) setMember(user) })
      .catch(error => { if (active) notify(error.message, 'error') })
      .finally(() => { if (active) setAuthLoading(false) })
    return () => { active = false }
  }, [client, readMember, session?.user?.id])

  const refresh = useCallback(async function () {
    if (!client || !member) return
    const id = member.id
    setDataError('')
    setDataLoading(true)
    try {
      const loaded = await loadLive(client, member.role === 'owner')
      if (loadingAccount.current === id) setLiveData(loaded)
    } catch (error) {
      if (loadingAccount.current === id) setDataError(error.message || 'Não foi possível carregar os dados da oficina.')
    } finally {
      if (loadingAccount.current === id) setDataLoading(false)
    }
  }, [client, member])

  useEffect(() => { if (!demo) refresh() }, [demo, refresh])

  useEffect(() => {
    if (path === '/entrar' && member) {
      window.history.replaceState({}, '', '/')
      setLocation(currentLocation())
      window.scrollTo(0, 0)
    }
  }, [path, member])

  async function access() {
    const { session: current } = result(await client.auth.getSession())
    const user = await readMember(current?.user?.id)
    setMember(user)
    if (user) go('/', false)
    return user
  }

  async function signOut() {
    try {
      result(await client.auth.signOut())
      loadingAccount.current = null
      setMember(null)
      setSession(null)
      setLiveData(blankData)
      go('/', false)
    } catch (error) {
      notify(error.message, 'error')
    }
  }

  async function save(collection, existing, values) {
    if (demo) {
      const [updated, row] = applyDemoChange(demoData, collection, existing, values)
      setDemoData(updated)
      storeDemo(updated)
      return row
    }
    const row = await saveLive(client, collection, existing, values)
    const listRow = collection === 'customers' ? customerSummary(row) : row
    setLiveData(previous => ({
      ...previous,
      [collection]: existing ? previous[collection].map(item => item.id === listRow.id ? listRow : item) : [listRow, ...previous[collection]],
    }))
    return row
  }

  const events = useCallback(id => fetchEvents(client, id), [client])
  const loadCustomer = useCallback(id => fetchCustomer(client, id), [client])
  const openOrder = id => setDialog({ type: 'order', id })
  const openCustomer = id => setDialog({ type: 'customer', id })
  const close = () => setDialog(null)
  const addOrder = customerId => setDialog({ type: 'edit-order', customerId })
  const openOrders = filter => { setOrderFilter(filter); go('/ordens') }
  const openLogin = () => go('/entrar', false)
  const openPortal = () => go('/portal', demo)
  const chooseRole = next => { setDemoRole(next); go('/', true) }
  const newQuote = orderId => setDialog({ type: 'quote', orderId })

  async function exportQuote(quote, order) {
    try { await downloadQuote(quote, order); notify('Orçamento em PDF gerado.') }
    catch { notify('Não foi possível gerar o PDF. Tente novamente.', 'error') }
  }
  async function track(code, email) {
    if (!location.demo) return trackOrder(code, email)
    const row = demoData.orders.find(item => item.tracking_code.toUpperCase() === code && item.email.toLowerCase() === email)
    if (!row) throw new Error('Nenhuma ordem encontrada com este código e e-mail.')
    return row
  }

  const openedOrder = data.orders.find(row => row.id === dialog?.id)
  const openedCustomer = data.customers.find(row => row.id === dialog?.id)
  const orderCustomer = openedOrder && data.customers.find(row => row.id === openedOrder.customer_id)
  const visiblePage = [...navigation, ...settings].find(page => page.path === path && (!page.owner || role === 'owner'))
  const afterSave = message => () => { close(); notify(message) }

  return <>
    {path === '/portal' ? <PortalPage key={String(location.demo)} demo={location.demo} onBack={() => go('/', true)} onLogin={openLogin} onTrack={track} />
      : path === '/entrar' ? <LoginPage client={client} session={session} onAccess={access} onBack={() => go('/', true)} onPortal={() => go('/portal', false)} onSignOut={signOut} loading={authLoading} />
      : <Shell route={path} role={role} person={person} demo={demo} navigate={next => { if (next === '/ordens') setOrderFilter('all'); go(next) }} onRole={chooseRole} onLogin={openLogin} onPortal={openPortal} onSignOut={signOut}>
        {!demo && <ErrorMessage message={dataError} />}
        {!demo && dataError && <Button onClick={refresh}>Recarregar dados</Button>}
        {!demo && dataLoading && <div className="loading-line" role="status">Carregando dados da oficina…</div>}
        {!visiblePage ? <section className="panel"><Empty title="Página indisponível" text="Abra uma das páginas do seu perfil no menu." action={<Button onClick={() => go('/')}>Voltar à visão geral</Button>} /></section> : <>
          {path === '/' && <Dashboard data={data} role={role} onNew={() => addOrder()} onOrders={openOrders} onOpen={openOrder} />}
          {path === '/ordens' && <OrdersPage orders={data.orders} filter={orderFilter} setFilter={setOrderFilter} onNew={() => addOrder()} onOpen={openOrder} />}
          {path === '/clientes' && <CustomersPage customers={data.customers} orders={data.orders} onOpen={openCustomer} onNew={() => setDialog({ type: 'edit-customer' })} />}
          {path === '/orcamentos' && <QuotesPage quotes={data.quotes} orders={data.orders} onCreate={() => newQuote()} onEdit={quote => setDialog({ type: 'quote', quote })} onDownload={exportQuote} />}
          {path === '/financeiro' && <FinancePage transactions={data.transactions} orders={data.orders} onCreate={() => setDialog({ type: 'transaction' })} onEdit={row => setDialog({ type: 'transaction', row })} />}
          {path === '/equipe' && <TeamPage staff={data.staff} onInvite={() => setDialog({ type: 'invite' })} />}
        </>}
      </Shell>}

    {dialog?.type === 'order' && openedOrder && <OrderDetails key={openedOrder.id} order={openedOrder} quotes={data.quotes.filter(quote => quote.order_id === openedOrder.id)} staff={data.staff} loadEvents={events} onClose={close} onEdit={() => setDialog({ type: 'edit-order', id: openedOrder.id })} onCustomer={orderCustomer ? () => openCustomer(orderCustomer.id) : undefined} onQuote={() => newQuote(openedOrder.id)} onDownload={exportQuote} onNotify={notify} />}
    {dialog?.type === 'edit-order' && <OrderForm order={openedOrder} customerId={dialog.customerId} customers={data.customers} staff={data.staff} save={values => save('orders', openedOrder, values)} registerCustomer={values => save('customers', null, values)} onDone={row => { openOrder(row.id); notify(openedOrder ? 'Ordem atualizada.' : 'Ordem cadastrada.') }} onClose={close} />}
    {openedCustomer && ['customer', 'edit-customer'].includes(dialog?.type) && <CustomerProfileDialog
      key={openedCustomer.id} summary={openedCustomer} editing={dialog.type === 'edit-customer'} loadProfile={demo ? undefined : loadCustomer}
      orders={data.orders.filter(order => order.customer_id === openedCustomer.id)} onOpenOrder={openOrder} onNewOrder={() => addOrder(openedCustomer.id)}
      onEdit={() => setDialog({ type: 'edit-customer', id: openedCustomer.id })}
      onSave={(profile, values) => save('customers', profile, values)}
      onSaved={row => { openCustomer(row.id); notify('Cadastro atualizado.') }}
      onClose={dialog.type === 'edit-customer' ? () => openCustomer(openedCustomer.id) : close}
    />}
    {dialog?.type === 'edit-customer' && !dialog.id && <CustomerForm save={values => save('customers', null, values)} onDone={row => { openCustomer(row.id); notify('Cliente cadastrado.') }} onClose={close} />}
    {dialog?.type === 'quote' && <QuoteForm quote={dialog.quote} orderId={dialog.orderId} orders={data.orders} save={values => save('quotes', dialog.quote, values)} onDone={row => { if (dialog.orderId) openOrder(row.order_id); else close(); notify('Orçamento salvo.') }} onClose={close} />}
    {dialog?.type === 'transaction' && role === 'owner' && <TransactionForm row={dialog.row} orders={data.orders} save={values => save('transactions', dialog.row, values)} onDone={afterSave('Lançamento salvo.')} onClose={close} />}
    {dialog?.type === 'invite' && role === 'owner' && <InviteForm demo={demo} invite={async (email, role) => {
      if (demo) return 'CONVITE-DEMONSTRACAO'
      return result(await client.rpc('dp_issue_invite', { invited_email: email, invited_role: role }))
    }} onClose={close} onNotify={notify} />}
    {toast && <div ref={toastRef} popover="manual" className={`toast ${toast.tone}`} role="status"><CheckCircle2 size={18} />{toast.message}</div>}
  </>
}

createRoot(document.getElementById('root')).render(<App />)
