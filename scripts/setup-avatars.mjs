import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) throw new Error('Supabase server configuration is missing')
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const { data: existing } = await db.storage.getBucket('avatars')
if (existing) {
  if (existing.public) throw new Error('Existing avatars bucket must be private')
  console.log('Avatars bucket already exists')
} else {
  const { error } = await db.storage.createBucket('avatars', { public: false, allowedMimeTypes: ['image/jpeg'], fileSizeLimit: 262144 })
  if (error) throw error
  console.log('Avatars bucket created')
}
