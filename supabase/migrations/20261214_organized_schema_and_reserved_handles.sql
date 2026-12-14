-- ============================================================================
-- Black Ledger v3.7.2 — Organized Supabase Schema, RLS & Reserved Handles Manager
-- Run in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Safe & idempotent (can be re-run without destroying existing user data)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. CORE TABLES
-- ----------------------------------------------------------------------------

-- 1A. Player Boss Profiles (1-to-1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  profile_code text,
  guest_tag text,
  username text,
  username_changed_at timestamptz,
  character_name text not null default 'The Boss',
  avatar_id text not null default 'noir_fedora',
  title_id text not null default 'street_dealer',
  frame_id text not null default 'obsidian_matte',
  career jsonb not null default '{}'::jsonb,
  unlocked_achievements jsonb not null default '{}'::jsonb,
  hall_of_fame jsonb not null default '[]'::jsonb,
  recorded_run_signatures text[] not null default '{}'::text[],
  preferences jsonb not null default '{"autoResumeLastRun": false}'::jsonb,
  sync_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Case-insensitive unique handle index
create unique index if not exists profiles_username_lower_uniq
  on public.profiles (lower(username))
  where username is not null;

-- 1B. Server-Authoritative Paid Entitlements (IAP / Store SKUs)
create table if not exists public.user_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  sku_id text not null,
  source text not null default 'store',
  transaction_id text,
  granted_at timestamptz not null default now(),
  unique (user_id, sku_id)
);

create index if not exists user_entitlements_user_idx
  on public.user_entitlements (user_id);

-- 1C. Reserved System Handles & Rare Premium Vault Handles
create table if not exists public.reserved_usernames (
  username text primary key,
  tier text not null default 'system' check (tier in ('system', 'mythic', 'legendary', 'rare')),
  notes text,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. SEED SYSTEM & VAULT HANDLES (Idempotent)
-- ----------------------------------------------------------------------------
insert into public.reserved_usernames (username, tier, notes) values
  -- Official Staff & Brand Handles (tier = 'system')
  ('admin', 'system', 'Official Admin'),
  ('administrator', 'system', 'Official Admin'),
  ('mod', 'system', 'Official Moderator'),
  ('moderator', 'system', 'Official Moderator'),
  ('support', 'system', 'Official Support'),
  ('staff', 'system', 'Official Staff'),
  ('official', 'system', 'Official Brand'),
  ('revolution', 'system', 'Revolution Games Official'),
  ('revolutiongames', 'system', 'Revolution Games Studio'),
  ('blackledger', 'system', 'Black Ledger Official'),
  ('black_ledger', 'system', 'Black Ledger Official'),
  ('system', 'system', 'System Reserved'),
  ('guest', 'system', 'System Guest'),
  ('root', 'system', 'System Root'),
  ('developer', 'system', 'Studio Developer'),
  ('dev', 'system', 'Studio Developer'),
  ('owner', 'system', 'Studio Owner'),
  ('godfather_official', 'system', 'Official Event Account'),
  ('help', 'system', 'Help Desk'),
  ('security', 'system', 'Security Team'),

  -- Iconic Rare / Mythic Vault Handles (tier in 'mythic' | 'legendary' | 'rare')
  ('godfather', 'mythic', 'Mythic Vault Handle'),
  ('don', 'mythic', 'Mythic Vault Handle'),
  ('boss', 'mythic', 'Mythic Vault Handle'),
  ('kingpin', 'mythic', 'Mythic Vault Handle'),
  ('sovereign', 'mythic', 'Mythic Vault Handle'),
  ('emperor', 'mythic', 'Mythic Vault Handle'),
  ('el_patron', 'legendary', 'Legendary Vault Handle'),
  ('capo', 'legendary', 'Legendary Vault Handle'),
  ('consigliere', 'legendary', 'Legendary Vault Handle'),
  ('cartel', 'legendary', 'Legendary Vault Handle'),
  ('mafia', 'legendary', 'Legendary Vault Handle'),
  ('syndicate', 'legendary', 'Legendary Vault Handle'),
  ('shadow', 'legendary', 'Legendary Vault Handle'),
  ('ghost', 'legendary', 'Legendary Vault Handle'),
  ('ironman', 'legendary', 'Legendary Vault Handle'),
  ('phantom', 'rare', 'Rare Vault Handle'),
  ('viper', 'rare', 'Rare Vault Handle'),
  ('cobra', 'rare', 'Rare Vault Handle'),
  ('raven', 'rare', 'Rare Vault Handle'),
  ('wolf', 'rare', 'Rare Vault Handle'),
  ('lion', 'rare', 'Rare Vault Handle'),
  ('titan', 'rare', 'Rare Vault Handle')
on conflict (username) do nothing;

-- ----------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.user_entitlements enable row level security;
alter table public.reserved_usernames enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "entitlements_select_own" on public.user_entitlements;
create policy "entitlements_select_own"
  on public.user_entitlements for select
  to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 4. SECURITY DEFINER RPC FUNCTIONS
-- ----------------------------------------------------------------------------

-- 4A. Live @Username Availability Checker
create or replace function public.check_username_available(candidate text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_clean text := lower(regexp_replace(trim(coalesce(candidate, '')), '^@+', ''));
  v_vault_tier text;
begin
  if length(v_clean) < 3 or length(v_clean) > 20 then
    return jsonb_build_object('available', false, 'normalized', v_clean, 'code', 'invalid_length');
  end if;

  if v_clean !~ '^[a-z0-9](?:[a-z0-9]|_(?!_))*[a-z0-9]$' or v_clean like 'guest\_%' then
    return jsonb_build_object('available', false, 'normalized', v_clean, 'code', 'invalid_format');
  end if;

  select r.tier into v_vault_tier
  from public.reserved_usernames r
  where lower(r.username) = v_clean
  limit 1;

  if v_vault_tier is not null then
    if v_vault_tier = 'system' then
      return jsonb_build_object('available', false, 'normalized', v_clean, 'code', 'reserved', 'tier', 'system');
    end if;
    return jsonb_build_object('available', false, 'normalized', v_clean, 'code', 'premium_vault', 'tier', v_vault_tier);
  end if;

  if exists (
    select 1 from public.profiles p
    where lower(p.username) = v_clean
      and p.id is distinct from auth.uid()
  ) then
    return jsonb_build_object('available', false, 'normalized', v_clean, 'code', 'taken');
  end if;

  return jsonb_build_object('available', true, 'normalized', v_clean, 'code', 'ok');
end;
$$;

grant execute on function public.check_username_available(text) to anon, authenticated;

-- 4B. Claim / Premium Rename @Username
create or replace function public.claim_username(new_username text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := lower(regexp_replace(trim(coalesce(new_username, '')), '^@+', ''));
  v_current_username text;
  v_changed_at timestamptz;
  v_vault_tier text;
  v_has_premium_rename boolean := false;
  v_is_anon boolean := false;
  v_email text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
  end if;

  select coalesce(u.is_anonymous, false), u.email
    into v_is_anon, v_email
  from auth.users u
  where u.id = v_uid;

  if v_is_anon and v_email is null then
    return jsonb_build_object('ok', false, 'code', 'guest_not_allowed');
  end if;

  if length(v_clean) < 3 or length(v_clean) > 20 then
    return jsonb_build_object('ok', false, 'code', 'invalid_length');
  end if;

  if v_clean !~ '^[a-z0-9](?:[a-z0-9]|_(?!_))*[a-z0-9]$' or v_clean like 'guest\_%' then
    return jsonb_build_object('ok', false, 'code', 'invalid_format');
  end if;

  select r.tier into v_vault_tier
  from public.reserved_usernames r
  where lower(r.username) = v_clean
  limit 1;

  if v_vault_tier is not null then
    if v_vault_tier = 'system' then
      return jsonb_build_object('ok', false, 'code', 'reserved', 'tier', 'system');
    end if;
    return jsonb_build_object('ok', false, 'code', 'premium_vault', 'tier', v_vault_tier);
  end if;

  select p.username, p.username_changed_at
    into v_current_username, v_changed_at
  from public.profiles p
  where p.id = v_uid;

  if v_current_username is not null and lower(v_current_username) = v_clean then
    return jsonb_build_object('ok', true, 'code', 'unchanged', 'username', v_current_username);
  end if;

  -- First-time handle claim is FREE. Changing an existing @Username requires Premium!
  if v_current_username is not null then
    select exists (
      select 1
      from public.user_entitlements e
      where e.user_id = v_uid
        and e.sku_id in ('bl_premium_pass', 'bl_username_change', 'bl_rename_token')
    ) into v_has_premium_rename;

    if not v_has_premium_rename then
      return jsonb_build_object('ok', false, 'code', 'premium_required');
    end if;

    if v_changed_at is not null and v_changed_at + interval '30 days' > now() then
      return jsonb_build_object(
        'ok', false,
        'code', 'cooldown_active',
        'next_allowed_at', (v_changed_at + interval '30 days')
      );
    end if;
  end if;

  if exists (
    select 1
    from public.profiles p
    where lower(p.username) = v_clean
      and p.id <> v_uid
  ) then
    return jsonb_build_object('ok', false, 'code', 'taken');
  end if;

  insert into public.profiles (id, username, username_changed_at, updated_at)
  values (v_uid, v_clean, now(), now())
  on conflict (id) do update
    set username = excluded.username,
        username_changed_at = now(),
        updated_at = now();

  return jsonb_build_object('ok', true, 'code', 'claimed', 'username', v_clean);
end;
$$;

grant execute on function public.claim_username(text) to authenticated;

-- 4C. Resolve @Username -> Auth Login Email
create or replace function public.resolve_username_login(p_username text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_clean text := lower(regexp_replace(trim(coalesce(p_username, '')), '^@+', ''));
  v_user_id uuid;
  v_email text;
  v_has_password boolean;
begin
  if v_clean = '' then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  select p.id into v_user_id
  from public.profiles p
  where lower(p.username) = v_clean
  limit 1;

  if v_user_id is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  select u.email,
         (u.encrypted_password is not null and length(u.encrypted_password) > 0)
    into v_email, v_has_password
  from auth.users u
  where u.id = v_user_id
  limit 1;

  if v_email is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  if not v_has_password
     and v_email not like '%@users.blackledger.app'
     and v_email not like '%@auth.blackledger.invalid' then
    return jsonb_build_object('ok', false, 'code', 'oauth_only');
  end if;

  return jsonb_build_object('ok', true, 'login_email', v_email);
end;
$$;

grant execute on function public.resolve_username_login(text) to anon, authenticated;

-- 4D. Permanent Self-Service Account Deletion (Google Play Compliant)
create or replace function public.delete_my_account()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
  end if;

  delete from public.user_entitlements where user_id = v_uid;
  delete from public.profiles where id = v_uid;
  delete from auth.users where id = v_uid;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.delete_my_account() to authenticated;

-- 4E. Admin-Only Helper to Assign a Reserved / Vault @Username to Your Own Account
-- Usage in Supabase SQL Editor:
--   select public.admin_assign_reserved_username('YOUR-USER-UUID-HERE', 'revolution');
create or replace function public.admin_assign_reserved_username(
  target_user_id uuid,
  desired_username text
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_clean text := lower(regexp_replace(trim(coalesce(desired_username, '')), '^@+', ''));
begin
  if target_user_id is null then
    raise exception 'target_user_id cannot be null';
  end if;

  if length(v_clean) < 3 or length(v_clean) > 20 or v_clean !~ '^[a-z0-9](?:[a-z0-9]|_(?!_))*[a-z0-9]$' then
    raise exception 'Invalid username format: %', v_clean;
  end if;

  if not exists (select 1 from auth.users where id = target_user_id) then
    raise exception 'User % does not exist in auth.users', target_user_id;
  end if;

  if exists (select 1 from public.profiles where lower(username) = v_clean and id <> target_user_id) then
    raise exception 'Username @% is already owned by another user', v_clean;
  end if;

  -- Remove from reserved vault so the owner can hold it cleanly
  delete from public.reserved_usernames where lower(username) = v_clean;

  insert into public.profiles (id, username, username_changed_at, updated_at)
  values (target_user_id, v_clean, now(), now())
  on conflict (id) do update
    set username = excluded.username,
        username_changed_at = now(),
        updated_at = now();

  return jsonb_build_object('ok', true, 'user_id', target_user_id, 'username', v_clean);
end;
$$;

revoke all on function public.admin_assign_reserved_username(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_assign_reserved_username(uuid, text) to service_role;
