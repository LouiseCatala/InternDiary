import { createClient } from '@supabase/supabase-js'

export function parseAvatar(image) {
  if (image == null) return null
  if (typeof image !== 'string' || image.length > 350000) return false
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(image)
  if (!match) return false
  const bytes = Buffer.from(match[1], 'base64')
  if (bytes.length < 100 || bytes.length > 262144 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) return false
  return bytes
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' })
  const { VITE_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env
  if (!url || !key) return res.status(503).json({ error: 'Profile setup is incomplete' })
  const token = /^Bearer (.+)$/i.exec(req.headers.authorization || '')?.[1]
  if (!token) return res.status(401).json({ error: 'Sign in required' })
  const fullName = req.body?.fullName
  const image = req.method === 'POST' ? parseAvatar(req.body?.image) : null
  if (req.method === 'POST' && (typeof fullName !== 'string' || fullName.trim().length > 60 || image === false)) return res.status(400).json({ error: 'Enter a name under 60 characters and choose a valid photo' })
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  try {
    const { data: { user }, error: authError } = await db.auth.getUser(token)
    if (authError || !user) return res.status(401).json({ error: 'Sign in required' })
    const path = `${user.id}/avatar.jpg`
    const signedAvatar = async () => {
      if (!user.user_metadata?.has_avatar && !image) return null
      const { data, error } = await db.storage.from('avatars').createSignedUrl(path, 3600)
      if (error) return null
      return data.signedUrl
    }
    if (req.method === 'GET') return res.status(200).json({ avatarUrl: await signedAvatar() })
    const metadata = { ...user.user_metadata, full_name: fullName.trim() }
    if (image) {
      const { error } = await db.storage.from('avatars').upload(path, image, { contentType: 'image/jpeg', upsert: true, cacheControl: '60' })
      if (error) throw error
      metadata.has_avatar = true
    }
    const { error } = await db.auth.admin.updateUserById(user.id, { user_metadata: metadata })
    if (error) throw error
    return res.status(200).json({ fullName: metadata.full_name, avatarUrl: await signedAvatar() })
  } catch {
    return res.status(500).json({ error: 'Could not save profile' })
  }
}
