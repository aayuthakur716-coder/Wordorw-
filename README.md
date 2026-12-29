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
- Outfit suggestions are generated from wardrobe categories and the selected situation/style. Live trend research and an LLM-powered stylist chat are planned integrations, not yet enabled in this MVP.
- No AI try-on/person-photo generation is included yet.
