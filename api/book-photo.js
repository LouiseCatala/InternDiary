import { createClient } from '@supabase/supabase-js'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  const { VITE_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env
  if (!url || !key) return res.status(503).json({ error: 'Gallery is not configured' })
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  try {
    const bucket = db.storage.from('ojt-gallery')
    const files = []
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await bucket.list('showcase', {
        limit: 100, offset, sortBy: { column: 'name', order: 'asc' },
      })
      if (error) throw error
      files.push(...data.filter(f => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]jpg$/i.test(f.name)))
      if (data.length < 100) break
    }
    const photos = []
    for (let i = 0; i < files.length; i += 20) {
      const batch = files.slice(i, i + 20)
      const { data: urls, error } = await bucket.createSignedUrls(
        batch.map(f => 'showcase/' + f.name), 3600)
      if (error) throw error
      const items = await Promise.all(batch.map(async (file, index) => {
        if (!urls[index]?.signedUrl || urls[index].error) return null
        const { data } = await db.auth.admin.getUserById(file.name.slice(0, -4))
        return { photoUrl: urls[index].signedUrl, caption: data?.user?.user_metadata?.gallery_caption || '' }
      }))
      photos.push(...items.filter(Boolean))
    }
    return res.status(200).json({ photos })
  } catch {
    return res.status(500).json({ error: 'Could not load book photos' })
  }
}
