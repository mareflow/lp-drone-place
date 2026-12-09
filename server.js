import express from 'express'
import { resolve } from 'node:path'
import api from './server/api.js'

const app = express()
const port = Number(process.env.PORT || 3000)

app.disable('x-powered-by')
app.use(api)
app.get('/agendamentos', (request, response) => response.redirect(request.query.demo === undefined ? '/ordens' : '/ordens?demo=1'))

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(resolve('dist')))
  app.get('/{*path}', (_, response) => response.sendFile(resolve('dist/index.html')))
} else {
  const { createServer } = await import('vite')
  const vite = await createServer({
    server: { middlewareMode: true, allowedHosts: ['.preview.chatgpt.site'] },
    appType: 'spa',
  })
  app.use(vite.middlewares)
}

app.listen(port, '0.0.0.0', () => console.log(`Drone Place disponível na porta ${port}`))
