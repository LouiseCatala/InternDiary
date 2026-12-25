import { createClient } from '@supabase/supabase-js'
const db = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const { data } = await db.storage.getBucket('ojt-gallery')
if (data?.public) throw new Error('Gallery bucket must be private')
if (!data) {
  const { error } = await db.storage.createBucket('ojt-gallery', { public: false, allowedMimeTypes: ['image/jpeg'], fileSizeLimit: 262144 })
  if (error) throw error
}
console.log('Private gallery bucket ready')
