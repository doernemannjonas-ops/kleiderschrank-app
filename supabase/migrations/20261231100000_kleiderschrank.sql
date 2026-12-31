-- Kleiderschrank: Tabellen, Zugriffsregeln und privater Bildspeicher.
-- Zugriff hat nur das Konto, dessen E-Mail in private.owner steht. Diese Zeile wird von Hand
-- eingetragen und gehört nicht ins öffentliche Repo.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.owner (
  email text primary key check (email = lower(email))
);
alter table private.owner enable row level security;

create function private.is_owner() returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join private.owner o on o.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  )
$$;
revoke all on function private.is_owner() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_owner() to authenticated;

-- Zweites Schloss neben „Registrierung aus“: Fremde Konten kann niemand anlegen.
create function private.reject_strangers() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from private.owner where email = lower(new.email)) then
    raise exception 'Registrierung ist deaktiviert';
  end if;
  return new;
end
$$;
revoke all on function private.reject_strangers() from public, anon, authenticated;
create trigger reject_strangers before insert on auth.users
  for each row execute function private.reject_strangers();

create table public.garments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 80),
  category text not null check (category in ('bottoms', 'shoes', 'tops', 'jackets', 'accessories')),
  brand text not null default '' check (length(brand) <= 80),
  color text not null default '' check (length(color) <= 40),
  material text not null default '' check (length(material) <= 200),
  size text not null default '' check (length(size) <= 40),
  seasons text[] not null default '{}' check (seasons <@ array['spring', 'summer', 'autumn', 'winter']),
  care text not null default '' check (length(care) <= 1000),
  note text not null default '' check (length(note) <= 2000),
  favorite boolean not null default false,
  -- Pfade im Bucket „bilder“
  product_path text,
  -- Eigenes Produktfoto. Ohne stammt das Produktbild vom Bild am Körper.
  product_photo_path text,
  label_path text,
  created_at timestamptz not null default now()
);

-- Ein Bild am Körper je Variante, mit Lage und Größe auf der Puppe
create table public.garment_variants (
  garment_id uuid not null references public.garments on delete cascade,
  id text not null check (length(id) between 1 and 40),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  label text not null check (length(label) between 1 and 40),
  tucked boolean not null default false,
  anchor_x real not null default 0.5,
  anchor_y real not null default 0.5,
  fit_x real not null default 0,
  fit_y real not null default 0,
  fit_scale real not null default 1,
  photo_path text not null,
  cutout_path text not null,
  layer_path text,
  product_path text not null,
  created_at timestamptz not null default now(),
  primary key (garment_id, id)
);

-- Das eine feste Bild. setup beschreibt die Aufnahme, damit neue Fotos deckungsgleich liegen.
create table public.base_pictures (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  photo_path text not null,
  cutout_path text not null,
  setup jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 80),
  layers jsonb not null check (jsonb_typeof(layers) = 'array'),
  updated_at timestamptz not null default now()
);

create index garments_user on public.garments (user_id);
create index garment_variants_user on public.garment_variants (user_id);
create index outfits_user on public.outfits (user_id);

do $$
declare
  name text;
begin
  foreach name in array array['garments', 'garment_variants', 'base_pictures', 'outfits'] loop
    execute format('alter table public.%I enable row level security', name);
    execute format('alter table public.%I force row level security', name);
    execute format('revoke all on public.%I from anon, authenticated', name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', name);
    execute format(
      'create policy "nur eigene Daten" on public.%I for all to authenticated
         using (user_id = (select auth.uid()) and (select private.is_owner()))
         with check (user_id = (select auth.uid()) and (select private.is_owner()))', name);
  end loop;
end
$$;

-- Eine Variante darf nur an einem eigenen Teil hängen.
create policy "nur an eigenen Teilen" on public.garment_variants as restrictive for insert to authenticated
  with check (exists (select 1 from public.garments g where g.id = garment_id and g.user_id = (select auth.uid())));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bilder', 'bilder', false, 10485760, array['image/webp', 'image/png', 'image/jpeg']);

-- Jeder Pfad beginnt mit der Konto-ID. Bilder werden nie überschrieben, deshalb keine Regel für update.
create policy "eigene Bilder sehen" on storage.objects for select to authenticated
  using (bucket_id = 'bilder' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_owner()));
create policy "eigene Bilder hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'bilder' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_owner()));
create policy "eigene Bilder löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'bilder' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_owner()));
