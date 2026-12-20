-- ============================================================================
-- DISORDER v5.4.1 — Security Hardening Migration (RLS Trigger, Auth & Concurrency)
-- Run in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Safe & idempotent (re-runnable without data loss)
-- Fixes:
--   1. CRIT-02: Blocks direct PostgREST INSERT/UPDATE to profiles.username & username_changed_at
--      so authenticated/anonymous clients CANNOT bypass claim_username or hijack reserved handles.
--   2. HIGH-02: Prevents unauthenticated PII email harvesting in resolve_username_login by
--      never returning real personal recovery/OAuth emails (synthetic @users.disorder.app only).
--   3. MED-15: Locks caller profile row (FOR UPDATE) & handles unique_violation (23505) cleanly
--      in claim_username, honors bl_admin_pass in check_username_available, adds UUID-based
--      admin_grant_admin_pass_by_uid, and revokes PUBLIC/anon execute on auth-only RPCs.
-- ============================================================================

-- 1. Trigger Guard on public.profiles: username & username_changed_at may ONLY be mutated
--    by trusted RPCs (setting transaction-local app.allow_username_mutation = 'on') or service_role.
create or replace function public.guard_profiles_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_allowed text := coalesce(current_setting('app.allow_username_mutation', true), '');
  v_role text := coalesce(auth.role(), '');
begin
  if v_allowed = 'on' or v_role = 'service_role' or current_user in ('postgres', 'supabase_admin') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.username is not null or new.username_changed_at is not null then
      raise exception 'Direct username assignment is forbidden; use claim_username RPC'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.username is distinct from old.username
       or new.username_changed_at is distinct from old.username_changed_at then
      raise exception 'Direct username mutation is forbidden; use claim_username RPC'
        using errcode = '42501';
    end if;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_profiles_sensitive_columns on public.profiles;
create trigger trg_guard_profiles_sensitive_columns
  before insert or update on public.profiles
  for each row
  execute function public.guard_profiles_sensitive_columns();

-- 2. Upgrade check_username_available so signed-in ADMIN pass holders see reserved handles as available
create or replace function public.check_username_available(candidate text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_clean text := lower(regexp_replace(trim(coalesce(candidate, '')), '^@+', ''));
  v_vault_tier text;
  v_uid uuid := auth.uid();
  v_is_admin boolean := false;
begin
  if length(v_clean) < 3 or length(v_clean) > 20 then
    return jsonb_build_object('available', false, 'normalized', v_clean, 'code', 'invalid_length');
  end if;

  if v_clean !~ '^[a-z0-9](?:[a-z0-9]|_(?!_))*[a-z0-9]$' or v_clean like 'guest\_%' then
    return jsonb_build_object('available', false, 'normalized', v_clean, 'code', 'invalid_format');
  end if;

  if v_uid is not null then
    select exists (
      select 1
      from public.user_entitlements e
      where e.user_id = v_uid
        and e.sku_id = 'bl_admin_pass'
    ) into v_is_admin;
  end if;

  select r.tier into v_vault_tier
  from public.reserved_usernames r
  where lower(r.username) = v_clean
  limit 1;

  if v_vault_tier is not null and not v_is_admin then
    if v_vault_tier = 'system' then
      return jsonb_build_object('available', false, 'normalized', v_clean, 'code', 'reserved', 'tier', 'system');
    end if;
    return jsonb_build_object('available', false, 'normalized', v_clean, 'code', 'premium_vault', 'tier', v_vault_tier);
  end if;

  if exists (
    select 1 from public.profiles p
    where lower(p.username) = v_clean
      and p.id is distinct from v_uid
  ) then
    return jsonb_build_object('available', false, 'normalized', v_clean, 'code', 'taken');
  end if;

  return jsonb_build_object('available', true, 'normalized', v_clean, 'code', 'ok');
end;
$$;

revoke all on function public.check_username_available(text) from public;
grant execute on function public.check_username_available(text) to anon, authenticated;

-- 3. Harden claim_username: FOR UPDATE row lock, transaction-local trigger authorization,
--    unique_violation (23505) handling, and strict revoke from PUBLIC/anon.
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
  v_is_admin boolean := false;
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

  select exists (
    select 1
    from public.user_entitlements e
    where e.user_id = v_uid
      and e.sku_id = 'bl_admin_pass'
  ) into v_is_admin;

  select r.tier into v_vault_tier
  from public.reserved_usernames r
  where lower(r.username) = v_clean
  limit 1;

  if v_vault_tier is not null and not v_is_admin then
    if v_vault_tier = 'system' then
      return jsonb_build_object('ok', false, 'code', 'reserved', 'tier', 'system');
    end if;
    return jsonb_build_object('ok', false, 'code', 'premium_vault', 'tier', v_vault_tier);
  end if;

  -- Lock caller's profile row to prevent concurrent rename races
  select p.username, p.username_changed_at
    into v_current_username, v_changed_at
  from public.profiles p
  where p.id = v_uid
  for update;

  if v_current_username is not null and lower(v_current_username) = v_clean then
    return jsonb_build_object('ok', true, 'code', 'unchanged', 'username', v_current_username);
  end if;

  if v_current_username is not null and not v_is_admin then
    select exists (
      select 1
      from public.user_entitlements e
      where e.user_id = v_uid
        and e.sku_id in ('bl_admin_pass', 'bl_premium_pass', 'bl_username_change', 'bl_rename_token')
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

  perform set_config('app.allow_username_mutation', 'on', true);

  begin
    insert into public.profiles (id, username, username_changed_at, updated_at)
    values (v_uid, v_clean, now(), now())
    on conflict (id) do update
      set username = excluded.username,
          username_changed_at = now(),
          updated_at = now();
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'code', 'taken');
  end;

  return jsonb_build_object('ok', true, 'code', 'claimed', 'username', v_clean);
end;
$$;

revoke all on function public.claim_username(text) from public, anon;
grant execute on function public.claim_username(text) to authenticated;

-- 4. Update admin_assign_reserved_username to authorize trigger mutation cleanly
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

  delete from public.reserved_usernames where lower(username) = v_clean;

  perform set_config('app.allow_username_mutation', 'on', true);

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

-- 5. Safe UUID-based Admin Pass helper (preferred over username lookup) + harden username helper
create or replace function public.admin_grant_admin_pass_by_uid(
  target_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if target_user_id is null then
    raise exception 'target_user_id is required';
  end if;

  if not exists (
    select 1 from auth.users u
    where u.id = target_user_id
      and coalesce(u.is_anonymous, false) = false
  ) then
    raise exception 'Non-anonymous auth user % not found', target_user_id;
  end if;

  perform public.admin_grant_entitlement(target_user_id, 'bl_admin_pass', 'studio_admin');
  perform public.admin_grant_entitlement(target_user_id, 'bl_badge_admin', 'studio_admin');

  return jsonb_build_object(
    'ok', true,
    'user_id', target_user_id,
    'granted', jsonb_build_array('bl_admin_pass', 'bl_badge_admin')
  );
end;
$$;

revoke all on function public.admin_grant_admin_pass_by_uid(uuid) from public, anon, authenticated;
grant execute on function public.admin_grant_admin_pass_by_uid(uuid) to service_role;

-- 6. Harden resolve_username_login: NEVER leak personal recovery/OAuth PII email addresses unauthenticated!
--    Only synthetic shadow emails (*@users.disorder.app) may be returned for direct client login;
--    accounts with real personal emails must sign in via their email or a server-side Edge Function.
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

  if not v_has_password and v_email not like '%@users.disorder.app' then
    return jsonb_build_object('ok', false, 'code', 'oauth_only');
  end if;

  -- Never disclose real personal PII emails to unauthenticated callers
  if v_email not like '%@users.disorder.app' then
    return jsonb_build_object('ok', false, 'code', 'use_email_login');
  end if;

  return jsonb_build_object('ok', true, 'login_email', v_email);
end;
$$;

revoke all on function public.resolve_username_login(text) from public;
grant execute on function public.resolve_username_login(text) to anon, authenticated;

-- 7. Explicitly revoke PUBLIC & anon execute on delete_my_account
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
