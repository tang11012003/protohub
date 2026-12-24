-- ============================================================================
-- ProtoHub Cloud SaaS — Initial Postgres Schema, Triggers, Storage & RLS
-- Run in Supabase Dashboard -> SQL Editor (or via `supabase db push`)
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Profiles (1:1 with auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  subscription_status text not null default 'inactive'
    check (subscription_status in ('inactive', 'active', 'lifetime', 'past_due', 'canceled', 'refunded')),
  gumroad_subscriber_id text,
  gumroad_license_key text,
  gumroad_product_id text,
  api_token text not null unique default ('ph_' || encode(gen_random_bytes(24), 'hex')),
  plan_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_email_lower on public.profiles (lower(email));
create index if not exists idx_profiles_api_token on public.profiles (api_token);
create index if not exists idx_profiles_gumroad_subscriber on public.profiles (gumroad_subscriber_id);

-- ----------------------------------------------------------------------------
-- 2. Pending Entitlements (purchased on Gumroad before signing up)
-- ----------------------------------------------------------------------------
create table if not exists public.pending_entitlements (
  email text primary key,
  plan text not null default 'pro' check (plan in ('free', 'pro')),
  subscription_status text not null default 'active'
    check (subscription_status in ('inactive', 'active', 'lifetime', 'past_due', 'canceled', 'refunded')),
  gumroad_subscriber_id text,
  gumroad_license_key text,
  gumroad_product_id text,
  claimed_at timestamptz,
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. Hosted Prototype Shares
-- ----------------------------------------------------------------------------
create table if not exists public.shares (
  id text primary key,
  user_id uuid references public.profiles(id) on delete set null,
  title text not null default 'Untitled Prototype',
  storage_path text not null,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  password_hash text,
  remove_watermark boolean not null default false,
  view_count integer not null default 0,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_shares_user_id_created on public.shares (user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 4. Stakeholder Comments
-- ----------------------------------------------------------------------------
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  share_id text not null references public.shares(id) on delete cascade,
  author text not null default 'Anonymous',
  body text not null,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_comments_share_id_created on public.comments (share_id, created_at asc);

-- ----------------------------------------------------------------------------
-- 5. Webhook Events (Idempotency & Audit Log)
-- ----------------------------------------------------------------------------
create table if not exists public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null unique,
  event_type text not null,
  email text,
  payload jsonb not null,
  processed_at timestamptz not null default now()
);

create index if not exists idx_webhook_events_email on public.webhook_events (lower(email));

-- ----------------------------------------------------------------------------
-- 6. Triggers: updated_at, Auto-create Profile (claiming pending Pro),
--    and Billing Column Protection against client-side privilege escalation
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(coalesce(new.email, ''));
  v_pending public.pending_entitlements%rowtype;
begin
  select * into v_pending
  from public.pending_entitlements
  where lower(email) = v_email and claimed_at is null
  limit 1;

  if found then
    insert into public.profiles (
      id, email, display_name, plan, subscription_status,
      gumroad_subscriber_id, gumroad_license_key, gumroad_product_id
    ) values (
      new.id,
      v_email,
      coalesce(new.raw_user_meta_data ->> 'full_name', split_part(v_email, '@', 1)),
      v_pending.plan,
      v_pending.subscription_status,
      v_pending.gumroad_subscriber_id,
      v_pending.gumroad_license_key,
      v_pending.gumroad_product_id
    );

    update public.pending_entitlements
    set claimed_at = now(), updated_at = now()
    where lower(email) = v_email;
  else
    insert into public.profiles (id, email, display_name)
    values (
      new.id,
      v_email,
      coalesce(new.raw_user_meta_data ->> 'full_name', split_part(v_email, '@', 1))
    );
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Prevent authenticated browser clients from escalating their own plan/subscription
create or replace function public.protect_profile_billing_columns()
returns trigger
language plpgsql
as $$
begin
  if current_setting('role', true) is distinct from 'service_role' then
    if new.plan is distinct from old.plan
       or new.subscription_status is distinct from old.subscription_status
       or new.gumroad_subscriber_id is distinct from old.gumroad_subscriber_id
       or new.gumroad_license_key is distinct from old.gumroad_license_key
       or new.gumroad_product_id is distinct from old.gumroad_product_id
       or new.plan_expires_at is distinct from old.plan_expires_at then
      raise exception 'Billing columns can only be updated by server webhooks';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_billing on public.profiles;
create trigger trg_protect_profile_billing
  before update on public.profiles
  for each row execute function public.protect_profile_billing_columns();

-- Helper RPC to atomically increment share view count
create or replace function public.increment_share_views(p_share_id text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.shares
  set view_count = view_count + 1
  where id = p_share_id;
$$;

-- ----------------------------------------------------------------------------
-- 7. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.pending_entitlements enable row level security;
alter table public.shares enable row level security;
alter table public.comments enable row level security;
alter table public.webhook_events enable row level security;

-- Profiles: users can read & update their own non-billing profile fields
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Shares: authenticated owners have full CRUD on their own shares
drop policy if exists "shares_select_own" on public.shares;
create policy "shares_select_own"
  on public.shares for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "shares_insert_own" on public.shares;
create policy "shares_insert_own"
  on public.shares for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "shares_update_own" on public.shares;
create policy "shares_update_own"
  on public.shares for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "shares_delete_own" on public.shares;
create policy "shares_delete_own"
  on public.shares for delete
  to authenticated
  using (auth.uid() = user_id);

-- Comments: share owners can view, resolve, and delete comments on their shares
drop policy if exists "comments_owner_select" on public.comments;
create policy "comments_owner_select"
  on public.comments for select
  to authenticated
  using (
    exists (
      select 1 from public.shares s
      where s.id = comments.share_id and s.user_id = auth.uid()
    )
  );

drop policy if exists "comments_owner_update" on public.comments;
create policy "comments_owner_update"
  on public.comments for update
  to authenticated
  using (
    exists (
      select 1 from public.shares s
      where s.id = comments.share_id and s.user_id = auth.uid()
    )
  );

drop policy if exists "comments_owner_delete" on public.comments;
create policy "comments_owner_delete"
  on public.comments for delete
  to authenticated
  using (
    exists (
      select 1 from public.shares s
      where s.id = comments.share_id and s.user_id = auth.uid()
    )
  );

-- Note: pending_entitlements and webhook_events intentionally have NO policies
-- for anon/authenticated roles — only service_role (server-side) can access them.

-- ----------------------------------------------------------------------------
-- 7.5. Explicit PostgREST Role Grants (required on newer Supabase projects
--      where "Automatically expose new tables" defaults to OFF)
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on function public.increment_share_views(text) to service_role;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.shares to authenticated;
grant select, update, delete on public.comments to authenticated;

-- ----------------------------------------------------------------------------
-- 8. Private Storage Bucket for Hosted Prototypes
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'protohub-shares',
  'protohub-shares',
  false,
  26214400, -- 25 MB
  array['text/html', 'text/plain']
)
on conflict (id) do nothing;
