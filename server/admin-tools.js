import { parseAvatar } from '../api/profile.js'

const validId = id => typeof id === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)

export async function adminTools(req, res, db) {
  const view = req.query?.view
  const page = Number(req.query?.page || 1)
  if (!Number.isSafeInteger(page) || page < 1) return res.status(400).json({ error: 'Invalid page' })
  if (view === 'gallery' && req.method === 'GET') {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 50 })
    if (error) throw error
    const bucket = db.storage.from('ojt-gallery')
    const users = data.users
    if (!users.length) return res.status(200).json({ photos: [], page, hasMore: false })
    const { data: urls, error: signError } = await bucket.createSignedUrls(
      users.map(u => `${u.id}/gallery.jpg`), 3600
    )
    if (signError) throw signError
    const photos = users.flatMap((u, i) => urls?.[i]?.signedUrl && !urls[i].error ? [{
      id: u.id,
      name: u.user_metadata?.full_name || 'Intern',
      caption: u.user_metadata?.gallery_caption || '',
      photoUrl: urls[i].signedUrl,
    }] : [])
    return res.status(200).json({ photos, page, hasMore: users.length === 50 })
  }
  if (view === 'user' && req.method === 'GET') {
    const id = req.query?.id
    if (!validId(id)) return res.status(400).json({ error: 'Invalid user' })
    const { data: userData, error } = await db.auth.admin.getUserById(id)
    if (error) throw error
    const user = userData?.user
    if (!user) return res.status(404).json({ error: 'User not found' })
    const entries = []
    for (let offset = 0; ; offset += 1000) {
      const { data, error: entryError } = await db.from('entries')
        .select('id,entry_date,activities,hours').eq('user_id', id)
        .order('entry_date', { ascending: false }).range(offset, offset + 999)
      if (entryError) throw entryError
      entries.push(...data)
      if (data.length < 1000) break
    }
    const avatar = user.user_metadata?.has_avatar
      ? await db.storage.from('avatars').createSignedUrl(`${id}/avatar.jpg`, 3600) : null
    return res.status(200).json({
      user: { id, name: user.user_metadata?.full_name || 'Intern', email: user.email,
        createdAt: user.created_at, avatarUrl: avatar?.data?.signedUrl || null },
      entries,
      hours: Math.round(entries.reduce((n, e) => n + Number(e.hours), 0) * 100) / 100,
    })
  }
  if (view === 'gallery' && req.method === 'POST') {
    const { userId, action, caption, image } = req.body || {}
    if (!validId(userId) || !['edit', 'delete'].includes(action)) {
      return res.status(400).json({ error: 'Invalid gallery action' })
    }
    const { data: { user }, error: userError } = await db.auth.admin.getUserById(userId)
    if (userError || !user) return res.status(404).json({ error: 'User not found' })
    const bucket = db.storage.from('ojt-gallery')
    const path = `${userId}/gallery.jpg`
    const showcase = `showcase/${userId}.jpg`
    const metadata = { ...user.user_metadata }
    if (action === 'delete') {
      const { error } = await bucket.remove([path, showcase])
      if (error) throw error
      metadata.gallery_caption = ''
      metadata.gallery_shared = false
    } else {
      if (typeof caption !== 'string' || caption.trim().length > 240) {
        return res.status(400).json({ error: 'Caption must be 240 characters or fewer' })
      }
      if (image != null) {
        const bytes = parseAvatar(image)
        if (!bytes) return res.status(400).json({ error: 'Choose a valid photo' })
        const { error } = await bucket.upload(path, bytes, {
          contentType: 'image/jpeg', upsert: true, cacheControl: '0',
        })
        if (error) throw error
        if (metadata.gallery_shared) {
          const { error: shareError } = await bucket.upload(showcase, bytes, {
            contentType: 'image/jpeg', upsert: true, cacheControl: '0',
          })
          if (shareError) throw shareError
        }
      }
      metadata.gallery_caption = caption.trim()
    }
    const { error } = await db.auth.admin.updateUserById(userId, { user_metadata: metadata })
    if (error) throw error
    return res.status(200).json({ ok: true })
  }
  return res.status(400).json({ error: 'Unknown admin action' })
}
