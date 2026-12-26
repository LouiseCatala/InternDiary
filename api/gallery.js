import { createClient } from '@supabase/supabase-js'
import { parseAvatar } from './profile.js'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' })
  const { VITE_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env
  if (!url || !key) return res.status(503).json({ error: 'Gallery is not configured' })
  const token = /^Bearer (.+)$/i.exec(req.headers.authorization || '')?.[1]
  if (!token) return res.status(401).json({ error: 'Sign in required' })
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  try {
    const { data: { user }, error: authError } = await db.auth.getUser(token)
    if (authError || !user) return res.status(401).json({ error: 'Sign in required' })
    const path = `${user.id}/gallery.jpg`, bucket = db.storage.from('ojt-gallery')
    let caption = user.user_metadata?.gallery_caption || ''
    let shared = user.user_metadata?.gallery_shared === true
    if (req.method === 'POST') {
      if (typeof req.body?.caption !== 'string' || req.body.caption.trim().length > 240) return res.status(400).json({ error: 'Caption must be 240 characters or fewer' })
      caption = req.body.caption.trim()
      shared = true
      if (req.body.image != null) {
        const image = parseAvatar(req.body.image)
        if (!image) return res.status(400).json({ error: 'Choose a valid photo' })
        const { error } = await bucket.upload(path, image, { contentType: 'image/jpeg', upsert: true, cacheControl: '0' })
        if (error) throw error
      }
      const publicPath = `showcase/${user.id}.jpg`
      if (shared) {
        const { data: photo, error: downloadError } = await bucket.download(path)
        if (downloadError || !photo) return res.status(400).json({ error: 'Add a photo before sharing it' })
        const { error: shareError } = await bucket.upload(publicPath, photo, { contentType: 'image/jpeg', upsert: true, cacheControl: '0' })
        if (shareError) throw shareError
      } else {
        const { error: removeError } = await bucket.remove([publicPath])
        if (removeError) throw removeError
      }
      const { error } = await db.auth.admin.updateUserById(user.id, { user_metadata: { ...user.user_metadata, gallery_caption: caption, gallery_shared: shared } })
      if (error) throw error
    }
    const { data, error } = await bucket.createSignedUrl(path, 3600)
    return res.status(200).json({ photoUrl: error ? null : data.signedUrl, caption, shared })
  } catch { return res.status(500).json({ error: 'Could not save gallery photo' }) }
}
