import { randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) throw new Error('Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first')

const password = randomBytes(24).toString('base64url')
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const { error } = await db.auth.admin.createUser({ email: 'sysadmin@interndia.local', email_confirm: true, password })
if (error) throw error
console.log('Admin username: sysadmin')
console.log(`Initial password: ${password}`)
console.log('Save this password in a password manager. It will not be shown again.')
