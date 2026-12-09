import express from 'express'
import { createClient } from '@supabase/supabase-js'

const app = express()
const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_PUBLISHABLE_KEY
const portalSecret = process.env.DRONE_PORTAL_SECRET
const supabase = url && key && createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})

app.disable('x-powered-by')
app.use('/api', (_, response, next) => {
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  next()
})
app.use('/api', express.json({ limit: '16kb' }))
app.get('/api/config', (_, response) => {
  response.json({ url, key, portalReady: Boolean(supabase && portalSecret) })
})

const limits = new Map()
const retention = 15 * 60 * 1000
const day = 24 * 60 * 60 * 1000

function limitPortal(request, response, next) {
  const now = Date.now()
  for (const [identity, record] of limits) {
    if (record.expires <= now) limits.delete(identity)
  }
  const address = process.env.VERCEL ? request.get('x-vercel-forwarded-for') || request.ip : request.ip
  const identity = address + request.path
  const record = limits.get(identity) || { expires: now + retention, count: 0 }
  const maximum = request.path.endsWith('/request') ? 12 : 75
  if (record.count >= maximum) {
    return response.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' })
  }
  record.count += 1
  limits.set(identity, record)
  next()
}

function validText(value, min, max) {
  return typeof value === 'string' && value.trim().length >= min && value.length <= max
}

app.post('/api/portal/request', limitPortal, async (request, response) => {
  if (!supabase || !portalSecret) {
    return response.status(503).json({ error: 'O portal está temporariamente indisponível.' })
  }
  const { customer_name, email, phone = '', model, description, delivery_method, appointment_at } = request.body || {}
  const date = new Date(appointment_at)
  if (
    !validText(customer_name, 2, 140) || !validText(email, 5, 254)
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !validText(phone, 0, 40)
    || !validText(model, 2, 120) || !validText(description, 3, 2400)
    || !['shipping', 'dropoff'].includes(delivery_method)
    || !Number.isFinite(date.valueOf()) || date <= new Date() || date.valueOf() > Date.now() + 180 * day
  ) {
    return response.status(400).json({ error: 'Confira os dados e selecione um horário futuro nos próximos 180 dias.' })
  }
  const { data, error } = await supabase.rpc('dp_portal_request', {
    portal_secret: portalSecret,
    input: { customer_name, email, phone, model, description, delivery_method, appointment_at: date.toISOString() },
  })
  if (error) {
    console.error('Falha ao registrar solicitação:', error.code)
    return response.status(502).json({ error: 'Não foi possível registrar o agendamento. Tente novamente em instantes.' })
  }
  response.status(201).json(data)
})

app.post('/api/portal/track', limitPortal, async (request, response) => {
  if (!supabase || !portalSecret) {
    return response.status(503).json({ error: 'O portal está temporariamente indisponível.' })
  }
  const { code, email } = request.body || {}
  if (!validText(code, 23, 23) || !/^DP-[A-F\d]{20}$/i.test(code.trim()) || !validText(email, 5, 254)) {
    return response.status(404).json({ error: 'Nenhuma ordem encontrada com este código e e-mail.' })
  }
  const { data, error } = await supabase.rpc('dp_portal_track', {
    portal_secret: portalSecret,
    input_code: code,
    input_email: email,
  })
  if (error) {
    console.error('Falha na consulta de ordem:', error.code)
    return response.status(502).json({ error: 'Não foi possível consultar a ordem. Tente novamente em instantes.' })
  }
  if (!data) return response.status(404).json({ error: 'Nenhuma ordem encontrada com este código e e-mail.' })
  response.json(data)
})

app.use('/api', (_, response) => response.status(404).json({ error: 'Recurso indisponível.' }))
app.use('/api', (error, _request, response, _next) => {
  response.status(error.status === 413 ? 413 : 400).json({ error: 'Não foi possível ler os dados enviados.' })
})

export default app
