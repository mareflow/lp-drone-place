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

function limitPortal(request, response, next) {
  const now = Date.now()
  for (const [identity, record] of limits) {
    if (record.expires <= now) limits.delete(identity)
  }
  const address = process.env.VERCEL ? request.get('x-vercel-forwarded-for') || request.ip : request.ip
  const identity = address + request.path
  const record = limits.get(identity) || { expires: now + retention, count: 0 }
  if (record.count >= 75) {
    return response.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' })
  }
  record.count += 1
  limits.set(identity, record)
  next()
}

function validText(value, min, max) {
  return typeof value === 'string' && value.trim().length >= min && value.length <= max
}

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
