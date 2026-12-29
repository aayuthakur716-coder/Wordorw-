# Wordorw

A mobile-first digital wardrobe and outfit planner. Add photos of clothes, remove their backgrounds in the browser, keep private wardrobe images in Supabase Storage, and generate outfit combinations from the items you own.

## Stack
- React + Vite
- Supabase Auth, Postgres (RLS), and private Storage
- Browser-side background removal with `@imgly/background-removal`

## Supabase setup
The schema and private `closet-images` bucket/policies have already been applied to project `egcwdsswisgjoyvgudao`. The reproducible SQL is in `supabase/schema.sql`.

## Run locally
1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (use the project's publishable key; never put a service-role/secret key in a browser app).
3. Run `npm install`, then `npm run dev`.

## Deploy on Vercel
Import this GitHub repository into Vercel, use the Vite preset, and add the two environment variables above for Production and Preview. Deploy.

## Current MVP notes
- Email/password sign-up and sign-in.
- Add, browse, filter, and delete wardrobe items.
- Background removal runs in the browser before upload; transparent PNGs are stored in the user's private Storage folder.
- Outfit planner creates combinations from wardrobe categories and the selected situation/style.
- AI Stylist chat uses a Supabase Edge Function connected to Google's Gemini API. The API key is kept server-side and is never exposed in the browser.

## Enable the AI Stylist
1. Create a Gemini API key using an account that is eligible under the provider's current terms and free-tier availability. Free usage has quotas and may not be available for every account or project.
2. In Supabase Dashboard, open Project Settings → Edge Functions → Secrets (or the Edge Function secrets page) and add `GEMINI_API_KEY` with the API key value. Never put this key in a `VITE_` variable, GitHub, or chat.
3. The `wordorw-stylist` Edge Function is deployed with JWT verification enabled. Once the secret is set, the Stylist chat in Wordorw can call it. If the provider account requires an adult account, ask a parent or guardian to manage the key.

- No AI try-on/person-photo generation is included yet.
