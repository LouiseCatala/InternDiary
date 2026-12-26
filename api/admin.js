import { adminTools } from '../server/admin-tools.js'
import { createClient } from '@supabase/supabase-js'

export const isAdmin = (user, email) => Boolean(user?.email_confirmed_at && email && user.email?.toLowerCase() === email.toLowerCase())
const adminEmail = 'sysadmin@interndia.local'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' })
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: key } = process.env
  if (!url || !anon) return res.status(503).json({ error: 'Admin authentication is not configured' })
  const token = /^Bearer (.+)$/i.exec(req.headers.authorization || '')?.[1]
  if (!token) return res.status(401).json({ error: 'Sign in required' })
  const authClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
  try {
    const { data: { user }, error: authError } = await authClient.auth.getUser(token)
    if (authError || !user) return res.status(401).json({ error: 'Sign in required' })
    if (!isAdmin(user, adminEmail)) return res.status(403).json({ error: 'Admin access required' })
    if (req.method === 'GET' && req.query?.check === '1') {
      return res.status(200).json({ isAdmin: true })
    }
    if (!key) return res.status(503).json({ error: 'Admin service is not configured' })
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    if (req.query?.view) return await adminTools(req, res, db)
    if (req.method === 'GET') {
      const page = Number(req.query?.page || 1)
      if (!Number.isSafeInteger(page) || page < 1) return res.status(400).json({ error: 'Invalid page' })
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 25 })
      if (error) throw error
      return res.status(200).json({ users: data.users.filter(u => u.id !== user.id).map(u => ({ id: u.id, email: u.email, created_at: u.created_at, last_sign_in_at: u.last_sign_in_at })), page, hasMore: data.users.length === 25 })
    }
    const { userId, password } = req.body || {}
    if (typeof userId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId) || typeof password !== 'string' || password.length < 12 || password.length > 72) return res.status(400).json({ error: 'Choose a password of 12–72 characters for a valid user' })
    if (userId === user.id) return res.status(400).json({ error: 'Use account recovery to change the admin password' })
    const { error } = await db.auth.admin.updateUserById(userId, { password })
    if (error) return res.status(400).json({ error: error.message })
    return res.status(200).json({ ok: true })
  } catch (error) {
    console.error('Admin operation failed', { view: req.query?.view || 'users', code: error?.code || error?.status || 'unknown' })
    return res.status(500).json({ error: 'Could not load or update admin data. Please try again.' })
  }
}
