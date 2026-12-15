-- ============================================================================
-- Black Ledger v3.8.0 — Server-Authoritative ADMIN Pass & Profile Badges System
-- Run in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Safe & idempotent (can be re-run without affecting existing user data)
-- ============================================================================

-- 1. Upgrade claim_username RPC so `bl_admin_pass` satisfies Premium rename AND bypasses the 30-day cooldown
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

  select p.username, p.username_changed_at
    into v_current_username, v_changed_at
  from public.profiles p
  where p.id = v_uid;

  if v_current_username is not null and lower(v_current_username) = v_clean then
    return jsonb_build_object('ok', true, 'code', 'unchanged', 'username', v_current_username);
  end if;

  -- First-time handle claim is FREE. Changing an existing @Username requires Premium (or ADMIN pass).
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

-- 2. Service-Role Admin Helpers to Grant/Revoke `bl_admin_pass` or Official Badges (`bl_badge_*`)
--    (Strictly inaccessible to players/anon/authenticated; runnable only from Supabase SQL Editor / service_role)

create or replace function public.admin_grant_entitlement(
  target_user_id uuid,
  p_sku_id text,
  p_source text default 'admin_grant'
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_sku text := lower(trim(coalesce(p_sku_id, '')));
begin
  if target_user_id is null or v_sku = '' then
    raise exception 'target_user_id and p_sku_id are required';
  end if;

  if not exists (select 1 from auth.users where id = target_user_id) then
    raise exception 'User % not found in auth.users', target_user_id;
  end if;

  insert into public.user_entitlements (user_id, sku_id, source)
  values (target_user_id, v_sku, coalesce(nullif(trim(p_source), ''), 'admin_grant'))
  on conflict (user_id, sku_id) do nothing;

  return jsonb_build_object('ok', true, 'user_id', target_user_id, 'sku_id', v_sku);
end;
$$;

create or replace function public.admin_revoke_entitlement(
  target_user_id uuid,
  p_sku_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_sku text := lower(trim(coalesce(p_sku_id, '')));
begin
  delete from public.user_entitlements
  where user_id = target_user_id
    and sku_id = v_sku;

  return jsonb_build_object('ok', true, 'user_id', target_user_id, 'revoked_sku', v_sku);
end;
$$;

create or replace function public.admin_grant_admin_pass_by_username(
  target_username text
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_clean text := lower(regexp_replace(trim(coalesce(target_username, '')), '^@+', ''));
  v_uid uuid;
begin
  select p.id into v_uid
  from public.profiles p
  where lower(p.username) = v_clean
  limit 1;

  if v_uid is null then
    raise exception 'No profile found with username @%', v_clean;
  end if;

  perform public.admin_grant_entitlement(v_uid, 'bl_admin_pass', 'studio_admin');
  perform public.admin_grant_entitlement(v_uid, 'bl_badge_admin', 'studio_admin');

  return jsonb_build_object(
    'ok', true,
    'username', v_clean,
    'user_id', v_uid,
    'granted', jsonb_build_array('bl_admin_pass', 'bl_badge_admin')
  );
end;
$$;

revoke all on function public.admin_grant_entitlement(uuid, text, text) from public, anon, authenticated;
revoke all on function public.admin_revoke_entitlement(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_grant_admin_pass_by_username(text) from public, anon, authenticated;

grant execute on function public.admin_grant_entitlement(uuid, text, text) to service_role;
grant execute on function public.admin_revoke_entitlement(uuid, text) to service_role;
grant execute on function public.admin_grant_admin_pass_by_username(text) to service_role;

-- ============================================================================
-- QUICK ACTIVATION FOR @revolution (Run right after the migration above):
--   select public.admin_grant_admin_pass_by_username('revolution');
--
-- Available Official Badge SKUs for future staff / testers / VIPs:
--   bl_admin_pass            -> Full ADMIN access (all avatars, titles, frames, badges & unlimited renames)
--   bl_badge_admin           -> ADMIN badge
--   bl_badge_founder         -> FOUNDER badge
--   bl_badge_verified        -> VERIFIED badge
--   bl_badge_bug_hunter      -> BUG HUNTER badge
--   bl_badge_early_syndicate -> OG SYNDICATE badge
--   bl_badge_vip             -> VIP Premium badge
--   bl_badge_high_roller     -> HIGH ROLLER Premium badge
--   bl_badge_black_diamond   -> BLACK DIAMOND Premium badge
--   bl_badge_slots_6         -> Premium Upgrade: Expand max equipped badges from 3 to 6
-- ============================================================================
