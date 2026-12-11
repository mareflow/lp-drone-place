import React, { useEffect, useId, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronRight, CircleAlert, ClipboardList, Drone, LoaderCircle, Search, X } from 'lucide-react'
import { dateTime, eventLabel, initials, statuses } from './data'

export function Brand({ onClick }) {
  const content = <>
    <span className="brand-mark"><Drone size={24} strokeWidth={1.85} aria-hidden="true" /></span>
    <span className="brand-text"><strong>Drone<span>Place</span></strong><small>ASSISTÊNCIA DJI</small></span>
  </>
  return onClick ? <button className="brand" onClick={onClick} aria-label="Drone Place, início">{content}</button> : <div className="brand">{content}</div>
}

export function Hero({ title, description, className = '', heading: Heading = 'h2', children }) {
  const titleId = useId()
  const artRef = useRef(null)

  function shiftArt(event) {
    if (event.pointerType !== 'mouse' || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 12
    const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 8
    artRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`
  }

  return <section
    className={`hero ${className}`}
    aria-labelledby={titleId}
    onPointerMove={shiftArt}
    onPointerLeave={() => artRef.current.style.removeProperty('transform')}
  >
    <div className="hero-image" ref={artRef} aria-hidden="true" />
    <div className="hero-hud" aria-hidden="true"><span /></div>
    <div className="hero-inner">
      <span className="hero-label"><i aria-hidden="true" />Assistência especializada DJI</span>
      <Heading id={titleId}>{title}</Heading>
      <p>{description}</p>
      {children}
    </div>
  </section>
}

export function Button({ icon: Icon, children, variant = 'secondary', className = '', ...props }) {
  return <button type="button" className={`button button-${variant} ${className}`} {...props}>{Icon && <Icon size={17} strokeWidth={1.9} aria-hidden="true" />}{children}</button>
}

export function IconButton({ icon: Icon, label, className = '', ...props }) {
  return <button type="button" title={label} aria-label={label} className={`icon-button ${className}`} {...props}><Icon size={19} strokeWidth={1.8} aria-hidden="true" /></button>
}

export function Badge({ value, options = statuses }) {
  const item = options[value] || { label: value || '—', color: 'slate' }
  return <span className={`badge tone-${item.color}`}><i aria-hidden="true" />{item.label}</span>
}

export function Avatar({ name, size = '', color = '' }) {
  return <span className={`avatar ${size} ${color}`} aria-hidden="true">{initials(name)}</span>
}

export function PageHeading({ title, description, actions }) {
  return <div className="page-heading">
    <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {actions && <div className="heading-actions">{actions}</div>}
  </div>
}

export function PanelHeading({ icon: Icon, title, description, actions }) {
  return <div className="panel-heading">
    <div className="panel-title">
      {Icon && <span className="panel-title-icon"><Icon size={18} /></span>}
      <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
    </div>
    {actions}
  </div>
}

export function Empty({ icon: Icon = ClipboardList, title, text, action }) {
  return <div className="empty"><span><Icon size={24} strokeWidth={1.65} /></span><h3>{title}</h3>{text && <p>{text}</p>}{action}</div>
}

export function ErrorMessage({ message }) {
  return message && <div className="error-message" role="alert"><CircleAlert size={17} />{message}</div>
}

export function SuccessMessage({ children }) {
  return <div className="success-message" role="status"><Check size={18} /> <div>{children}</div></div>
}

export function Field({ label, children, wide = false, hint }) {
  return <label className={`field ${wide ? 'wide' : ''}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
}

export function Detail({ label, value, children, wide = false }) {
  return <div className={`detail-item ${wide ? 'wide' : ''}`}><span>{label}</span>{children || <strong>{value || '—'}</strong>}</div>
}

export function useSave(onSave, onDone) {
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

export function SearchField({ value, onChange, placeholder = 'Buscar por ordem, cliente ou drone...' }) {
  return <label className="search-field">
    <Search size={17} aria-hidden="true" />
    <input type="search" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} aria-label={placeholder} />
  </label>
}

export function SelectOptions({ options }) {
  return Object.entries(options).map(([value, item]) => <option key={value} value={value}>{item.label || item}</option>)
}

export function Modal({ title, subtitle, children, onClose, wide = false }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [])
  return <dialog ref={ref} className={`modal ${wide ? 'modal-wide' : ''}`} aria-labelledby="modal-title" onCancel={event => { event.preventDefault(); onClose() }} onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="modal-inner">
      <div className="modal-heading"><div><h2 id="modal-title">{title}</h2>{subtitle && <p>{subtitle}</p>}</div><IconButton icon={X} label="Fechar" onClick={onClose} /></div>
      {children}
    </div>
  </dialog>
}

export function Submit({ children, saving, icon, variant = 'primary', busyLabel = 'Salvando…' }) {
  return <Button type="submit" variant={variant} icon={saving ? LoaderCircle : icon} disabled={saving} className={saving ? 'spinning-icon' : ''}>{saving ? busyLabel : children}</Button>
}

export function Timeline({ entries = [] }) {
  const updates = entries.filter(entry => !entry.kind.startsWith('appointment_'))
  return updates.length ? <ol className="timeline">{updates.map((entry, index) => <li key={entry.id || `${entry.kind}-${index}`}>
    <i aria-hidden="true"><Check size={12} /></i><div><strong>{eventLabel(entry.kind)}</strong><time dateTime={entry.created_at}>{dateTime(entry.created_at)}</time>{entry.note && <p>{entry.note}</p>}</div>
  </li>)}</ol> : <p className="muted">Nenhuma atualização registrada.</p>
}

export function LinkButton({ children, onClick, direction = 'right' }) {
  return <button type="button" className="link-button" onClick={onClick}>{children}{direction === 'up' ? <ArrowUpRight size={15} /> : <ChevronRight size={15} />}</button>
}

export async function copyText(value) {
  if (navigator.clipboard) return navigator.clipboard.writeText(value)
  const input = document.createElement('textarea')
  input.value = value
  document.body.appendChild(input)
  input.select()
  const copied = document.execCommand('copy')
  input.remove()
  if (!copied) throw new Error('Copie o código exibido.')
}
