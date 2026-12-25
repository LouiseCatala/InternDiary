# InternLog

A redesigned OJT diary built with Vite, Supabase Auth, Supabase Postgres, and Vercel. It includes sign-in, daily activities, hours, and a monthly view. The design uses CSS 3D transforms and layered cards.

## Run locally

1. Create a Supabase project.
2. Run `supabase.sql` in the Supabase SQL Editor.
3. Copy `.env.example` to `.env` and set the project URL and publishable/anon key from Supabase Project Settings → API. Do not use the service role key in the browser.
4. Run `npm install` and `npm run dev`.

The confirmed `sysadmin` account is set up. Sign in with the username `sysadmin` and the generated password saved in `C:\Users\byron\Downloads\InternLog-admin-login.txt`. Move the password to a password manager and delete that file. The admin's Users page lists other accounts and can set a new password of at least 12 characters. The Supabase service key is server-only in `.env.local` and Vercel; never prefix it with `VITE_` or expose it in browser code.

Click the profile photo to edit your display name or upload a photo. Photos are stored in a private Supabase Storage bucket named `avatars`; the app uses signed links to show each user their own photo. For a new Supabase project, run `node scripts/setup-avatars.mjs` with `VITE_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` set on the server. The calendar's year and month selectors jump directly to a chosen period.


## Deploy to Vercel

The project is deployed at https://interndia.vercel.app. The local folder is linked to the Vercel project `internlog`, and its production environment has `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and the server-only `SUPABASE_SERVICE_ROLE_KEY` configured. Run `npx vercel deploy --prod` from this folder to deploy later changes.

The original `internlog.vercel.app` hostname is assigned outside the signed-in Vercel account. `interndia.vercel.app` is attached to this project and verified.

Existing accounts and entries in the original ZIP were stored inside each user's browser. They are not present in the ZIP, so they cannot be migrated automatically.
