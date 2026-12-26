import { createClient } from '@supabase/supabase-js'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  const { VITE_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env
  if (!url || !key) return res.status(503).json({ error: 'Leaderboard is not configured' })
  const token = /^Bearer (.+)$/i.exec(req.headers.authorization || '')?.[1]
  if (!token) return res.status(401).json({ error: 'Sign in required' })
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  try {
    const { data: { user }, error: authError } = await db.auth.getUser(token)
    if (authError || !user) return res.status(401).json({ error: 'Sign in required' })
    const page = Number(req.query?.page || 1)
    if (!Number.isSafeInteger(page) || page < 1) return res.status(400).json({ error: 'Invalid page' })
    const totals = new Map()
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await db.from('entries').select('user_id,hours')
        .order('id').range(offset, offset + 999)
      if (error) throw error
      for (const entry of data) {
        totals.set(entry.user_id, (totals.get(entry.user_id) || 0) + Number(entry.hours))
      }
      if (data.length < 1000) break
    }
    const users = []
    for (let index = 1; ; index++) {
      const { data, error } = await db.auth.admin.listUsers({ page: index, perPage: 1000 })
      if (error) throw error
      users.push(...data.users.filter(u => u.email?.toLowerCase() !== 'sysadmin@interndia.local'))
      if (data.users.length < 1000) break
    }
    const ranked = users.map(u => ({
      id: u.id,
      name: String(u.user_metadata?.full_name || '').trim() || `Intern ${u.id.slice(0, 4)}`,
      hours: Math.round((totals.get(u.id) || 0) * 100) / 100,
      hasAvatar: u.user_metadata?.has_avatar === true,
    })).sort((a, b) => b.hours - a.hours || a.id.localeCompare(b.id))
    const start = (page - 1) * 50
    const results = await Promise.all(ranked.slice(start, start + 50).map(async (u, i) => {
      let avatarUrl = null
      if (u.hasAvatar) {
        const { data } = await db.storage.from('avatars').createSignedUrl(`${u.id}/avatar.jpg`, 3600)
        avatarUrl = data?.signedUrl || null
      }
      return { id: u.id, name: u.name, hours: u.hours, rank: start + i + 1, avatarUrl }
    }))
    return res.status(200).json({ users: results, hasMore: start + 50 < ranked.length, viewerId: user.id })
  } catch {
    return res.status(500).json({ error: 'Could not load leaderboard' })
  }
}
