-- Black Ledger v3.2.5: Account Security & Premium @Username Change Gate
-- Run this in Supabase Dashboard -> SQL Editor -> New query -> Run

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

  if v_clean !~ '^[a-z0-9](?:[a-z0-9]|_(?!_))*[a-z0-9]$' then
    return jsonb_build_object('ok', false, 'code', 'invalid_format');
  end if;

  -- Check Premium Vault reservation (if table exists)
  if to_regclass('public.reserved_usernames') is not null then
    select r.tier into v_vault_tier
    from public.reserved_usernames r
    where lower(r.username) = v_clean
    limit 1;

    if v_vault_tier is not null then
      return jsonb_build_object('ok', false, 'code', 'premium_vault', 'tier', v_vault_tier);
    end if;
  end if;

  select p.username, p.username_changed_at
    into v_current_username, v_changed_at
  from public.profiles p
  where p.id = v_uid;

  if v_current_username is not null and lower(v_current_username) = v_clean then
    return jsonb_build_object('ok', true, 'code', 'unchanged', 'username', v_current_username);
  end if;

  -- First-time handle claim is FREE. Changing an existing @Username requires Premium entitlement!
  if v_current_username is not null then
    if to_regclass('public.user_entitlements') is not null then
      select exists (
        select 1
        from public.user_entitlements e
        where e.user_id = v_uid
          and e.sku_id in ('bl_premium_pass', 'bl_username_change', 'bl_rename_token')
      ) into v_has_premium_rename;
    end if;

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

  -- Uniqueness check (case-insensitive)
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

  select p.id
    into v_user_id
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
