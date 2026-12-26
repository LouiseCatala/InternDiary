import { createClient } from '@supabase/supabase-js'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  const { VITE_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env
  if (!url || !key) return res.status(503).json({ error: 'Gallery is not configured' })
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  try {
    const bucket = db.storage.from('ojt-gallery')
    const { data: files, error } = await bucket.list('showcase', { limit: 1, sortBy: { column: 'updated_at', order: 'desc' } })
    if (error) throw error
    const file = files?.[0]
    if (!file || !/^[0-9a-f-]{36}\.jpg$/i.test(file.name)) return res.status(200).json({ photoUrl: null })
    const { data: signed, error: signError } = await bucket.createSignedUrl(`showcase/${file.name}`, 60)
    if (signError) throw signError
    const { data: owner } = await db.auth.admin.getUserById(file.name.slice(0, -4))
    return res.status(200).json({ photoUrl: signed.signedUrl, caption: owner?.user?.user_metadata?.gallery_caption || '' })
  } catch { return res.status(500).json({ error: 'Could not load book photo' }) }
}
