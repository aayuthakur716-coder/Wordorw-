-- Already applied to Supabase project egcwdsswisgjoyvgudao.
-- This file is kept in the repo for reproducible setup.
create table if not exists public.wardrobe_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null check (category in ('Tops','Bottoms','Shoes','Outerwear','Full body','Accessories')),
  color text,
  season text[] not null default '{}',
  occasion text[] not null default '{}',
  notes text,
  image_path text not null,
  created_at timestamptz not null default now()
);
create index if not exists wardrobe_items_user_created_idx on public.wardrobe_items(user_id, created_at desc);
alter table public.wardrobe_items enable row level security;
drop policy if exists "Users manage their own wardrobe items" on public.wardrobe_items;
create policy "Users manage their own wardrobe items" on public.wardrobe_items for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.wardrobe_items to authenticated;

create table if not exists public.saved_outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  situation text,
  style text,
  item_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists saved_outfits_user_created_idx on public.saved_outfits(user_id, created_at desc);
alter table public.saved_outfits enable row level security;
drop policy if exists "Users manage their own saved outfits" on public.saved_outfits;
create policy "Users manage their own saved outfits" on public.saved_outfits for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.saved_outfits to authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('closet-images','closet-images',false,10485760,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists "Users upload their own closet images" on storage.objects;
create policy "Users upload their own closet images" on storage.objects for insert to authenticated with check (bucket_id='closet-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Users read their own closet images" on storage.objects;
create policy "Users read their own closet images" on storage.objects for select to authenticated using (bucket_id='closet-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Users update their own closet images" on storage.objects;
create policy "Users update their own closet images" on storage.objects for update to authenticated using (bucket_id='closet-images' and (storage.foldername(name))[1]=(select auth.uid())::text) with check (bucket_id='closet-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Users delete their own closet images" on storage.objects;
create policy "Users delete their own closet images" on storage.objects for delete to authenticated using (bucket_id='closet-images' and (storage.foldername(name))[1]=(select auth.uid())::text);