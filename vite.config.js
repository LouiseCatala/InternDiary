import { defineConfig, loadEnv } from 'vite'
import gallery from './api/gallery.js'
import bookPhoto from './api/book-photo.js'
import leaderboard from './api/leaderboard.js'
import admin from './api/admin.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const name of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) {
    if (!process.env[name] && env[name]) process.env[name] = env[name]
  }
  return {
    plugins: [{
      name: 'local-gallery-api',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          const route = req.url?.split('?')[0]
          if (!['/api/gallery', '/api/book-photo', '/api/leaderboard', '/api/admin'].includes(route)) return next()
          req.query = Object.fromEntries(new URL(req.url, 'http://localhost').searchParams)
          res.status = code => { res.statusCode = code; return res }
          res.json = data => {
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify(data))
          }
          try {
            if (req.method === 'POST') {
              let body = ''
              for await (const chunk of req) {
                body += chunk
                if (body.length > 360000) return res.status(413).json({ error: 'Photo is too large' })
              }
              req.body = JSON.parse(body)
            }
            const handlers = {
              '/api/book-photo': bookPhoto,
              '/api/leaderboard': leaderboard,
              '/api/admin': admin,
              '/api/gallery': gallery,
            }
            await handlers[route](req, res)
          } catch {
            if (!res.writableEnded) res.status(400).json({ error: 'Invalid gallery request' })
          }
        })
      }
    }]
  }
})
