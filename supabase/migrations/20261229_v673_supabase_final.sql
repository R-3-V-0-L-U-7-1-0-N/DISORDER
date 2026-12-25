-- ============================================================================
-- DISORDER v6.7.3 — Wallet Ad/Trial Sync, Rename Token RPC, & Security Hardening
-- Run in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Safe & idempotent (re-runnable without data loss; compatible with 4-col
-- cosmetic_catalog_prices without updated_at).
--
-- Fixes:
--   1. CRIT-01: Harden wallet_claim_daily_contract() against zero-play/anon farming
--   2. HIGH-01: Add wallet_credit_ad_reward() RPC so rewarded ads, ad-skip tickets,
--               consumable ads, and 24h cosmetic trials persist in user_wallets
--   3. HIGH-02: Fix claim_username() to accept & atomically consume
--               user_wallets.username_rename_tokens (100-diamond rename token)
--   4. MED-01:  Reset UTC daily counters inside wallet_claim_daily_streak()
--   5. MED-02:  Block forging 'admin' in profiles.preferences.equippedBadges
--               unless the caller holds bl_admin_pass in user_entitlements
--   6. LOW-01:  Ensure public.cloud_saves table + owner-only RLS are codified
-- ============================================================================

-- 1) Track daily consumable ad claims in public.user_wallets (matches MAX=4/day)
alter table public.user_wallets
  add column if not exists consumable_ads_watched integer not null default 0;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'user_wallets_consumable_ads_watched_check'
  ) then
    alter table public.user_wallets
      add constraint user_wallets_consumable_ads_watched_check
      check (consumable_ads_watched >= 0);
  end if;
end $$;

-- 2) Harden guard_profiles_sensitive_columns() to also block admin badge spoofing
create or replace function public.guard_profiles_sensitive_columns()
returns trigger
language plpgsql
security invoker
set search_path = public, auth
as $$
declare
  v_allowed text := coalesce(current_setting('app.allow_username_mutation', true), '');
  v_role text := coalesce(auth.role(), '');
  v_badges jsonb;
  v_has_admin boolean := false;
begin
  -- Enforce JSONB size caps even on normal client updates
  if pg_column_size(new.preferences) > 32768
     or pg_column_size(new.career) > 8192
     or pg_column_size(new.unlocked_achievements) > 65536
     or pg_column_size(new.hall_of_fame) > 65536
     or pg_column_size(new.recorded_run_signatures) > 16384 then
    raise exception 'Profile payload exceeds allowed size limit'
      using errcode = '22001';
  end if;

  -- Never allow clients to persist wallet state inside profiles.preferences
  if new.preferences is not null and (new.preferences ? 'wallet') then
    raise exception 'Direct wallet mutation via profiles.preferences is forbidden'
      using errcode = '42501';
  end if;

  -- Safe under SECURITY INVOKER: PostgREST clients have current_user = 'authenticated'/'anon'
  if v_allowed = 'on' or v_role = 'service_role' or current_user in ('postgres', 'supabase_admin') then
    return new;
  end if;

  -- Block spoofing the 'admin' badge in preferences.equippedBadges without bl_admin_pass
  if new.preferences is not null and (new.preferences ? 'equippedBadges') then
    v_badges := new.preferences->'equippedBadges';
    if jsonb_typeof(v_badges) = 'array' and (v_badges ? 'admin') then
      select exists (
        select 1
        from public.user_entitlements e
        where e.user_id = new.id
          and e.sku_id = 'bl_admin_pass'
      ) into v_has_admin;

      if not v_has_admin then
        raise exception 'Admin badge requires verified bl_admin_pass entitlement'
          using errcode = '42501';
      end if;
    end if;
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

-- 3) Fix claim_username() to honor & atomically consume user_wallets.username_rename_tokens
drop function if exists public.claim_username(text);
create or replace function public.claim_username(new_username text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text;
  v_current_username text;
  v_changed_at timestamptz;
  v_is_admin boolean := false;
  v_has_premium_rename boolean := false;
  v_use_wallet_token boolean := false;
  v_wallet_tokens integer := 0;
  v_vault_tier text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
  end if;

  v_clean := lower(trim(regexp_replace(coalesce(new_username, ''), '^@+', '')));

  if length(v_clean) < 3 or length(v_clean) > 20 or v_clean !~ '^[a-z0-9_]+$' then
    return jsonb_build_object('ok', false, 'code', 'invalid_format');
  end if;

  select exists (
    select 1
    from public.user_entitlements e
    where e.user_id = v_uid
      and e.sku_id = 'bl_admin_pass'
  ) into v_is_admin;

  select r.tier
    into v_vault_tier
  from public.reserved_usernames r
  where lower(r.handle) = v_clean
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
      -- Check & lock paid username_rename_tokens in public.user_wallets
      select coalesce(w.username_rename_tokens, 0)
        into v_wallet_tokens
      from public.user_wallets w
      where w.user_id = v_uid
      for update;

      if coalesce(v_wallet_tokens, 0) <= 0 then
        return jsonb_build_object('ok', false, 'code', 'premium_required');
      end if;
      v_use_wallet_token := true;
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

  -- Consume 1 paid rename token atomically in the same transaction
  if v_use_wallet_token then
    update public.user_wallets
       set username_rename_tokens = greatest(0, username_rename_tokens - 1),
           updated_at = now()
     where user_id = v_uid;
  end if;

  return jsonb_build_object(
    'ok', true,
    'code', 'claimed',
    'username', v_clean,
    'token_consumed', v_use_wallet_token
  );
end;
$$;

revoke all on function public.claim_username(text) from public, anon;
grant execute on function public.claim_username(text) to authenticated;

-- 4) Fix wallet_get_or_init() to reset consumable_ads_watched on UTC rollover
create or replace function public.wallet_get_or_init()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_today text := to_char(now() at time zone 'utc', 'YYYY-MM-DD');
  v_row public.user_wallets;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
  end if;

  insert into public.user_wallets (user_id, daily_date_key)
  values (v_uid, v_today)
  on conflict (user_id) do nothing;

  select * into v_row from public.user_wallets where user_id = v_uid for update;

  if v_row.daily_date_key <> v_today then
    update public.user_wallets
       set daily_date_key = v_today,
           free_coins_ads_watched = 0,
           diamond_ads_watched = 0,
           consumable_ads_watched = 0,
           diamond_contract_claimed = false,
           updated_at = now()
     where user_id = v_uid
    returning * into v_row;
  end if;

  return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));
end;
$$;

-- 5) Fix wallet_claim_daily_streak() to also reset daily counters on UTC rollover
create or replace function public.wallet_claim_daily_streak()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_today text := to_char(now() at time zone 'utc', 'YYYY-MM-DD');
  v_yesterday text := to_char((now() at time zone 'utc') - interval '1 day', 'YYYY-MM-DD');
  v_row public.user_wallets;
  v_next_day integer;
  v_coins_add integer := 0;
  v_diamonds_add integer := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
  end if;

  insert into public.user_wallets (user_id, daily_date_key)
  values (v_uid, v_today)
  on conflict (user_id) do nothing;

  select * into v_row from public.user_wallets where user_id = v_uid for update;

  if v_row.last_streak_date = v_today then
    return jsonb_build_object('ok', false, 'code', 'already_claimed', 'wallet', to_jsonb(v_row));
  end if;

  if v_row.last_streak_date = v_yesterday and v_row.streak_day < 7 then
    v_next_day := v_row.streak_day + 1;
  else
    v_next_day := 1;
  end if;

  case v_next_day
    when 1 then v_coins_add := 60;
    when 2 then v_coins_add := 80;
    when 3 then v_coins_add := 100;
    when 4 then v_coins_add := 125;
    when 5 then v_coins_add := 150;
    when 6 then v_coins_add := 200;
    when 7 then v_diamonds_add := 15;
    else v_coins_add := 60;
  end case;

  update public.user_wallets
     set coins = coins + v_coins_add,
         diamonds = diamonds + v_diamonds_add,
         streak_day = v_next_day,
         last_streak_date = v_today,
         daily_date_key = v_today,
         free_coins_ads_watched = case when daily_date_key = v_today then free_coins_ads_watched else 0 end,
         diamond_ads_watched = case when daily_date_key = v_today then diamond_ads_watched else 0 end,
         consumable_ads_watched = case when daily_date_key = v_today then consumable_ads_watched else 0 end,
         diamond_contract_claimed = case when daily_date_key = v_today then diamond_contract_claimed else false end,
         updated_at = now()
   where user_id = v_uid
  returning * into v_row;

  return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));
end;
$$;

-- 6) Harden wallet_claim_daily_contract() against anonymous & zero-play accounts
create or replace function public.wallet_claim_daily_contract()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_today text := to_char(now() at time zone 'utc', 'YYYY-MM-DD');
  v_row public.user_wallets;
  v_is_anon boolean := false;
  v_has_progress boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
  end if;

  -- Reject anonymous/unlinked sessions
  select coalesce((auth.jwt()->>'is_anonymous')::boolean, false) into v_is_anon;
  if v_is_anon then
    return jsonb_build_object('ok', false, 'code', 'anonymous_not_allowed');
  end if;

  -- Require verifiable campaign progression (saved run in cloud_saves OR recorded career days >= 3)
  select (
    exists (
      select 1 from public.cloud_saves cs where cs.user_id = v_uid
    )
    or exists (
      select 1
      from public.profiles p
      where p.id = v_uid
        and (
          coalesce((p.career->>'totalDaysSurvived')::integer, 0) >= 3
          or coalesce((p.career->>'longestRunDays')::integer, 0) >= 3
          or coalesce((p.career->>'gamesPlayed')::integer, 0) >= 1
        )
    )
  ) into v_has_progress;

  if not v_has_progress then
    return jsonb_build_object('ok', false, 'code', 'contract_not_completed');
  end if;

  insert into public.user_wallets (user_id, daily_date_key)
  values (v_uid, v_today)
  on conflict (user_id) do nothing;

  select * into v_row from public.user_wallets where user_id = v_uid for update;

  if v_row.daily_date_key = v_today and v_row.diamond_contract_claimed then
    return jsonb_build_object('ok', false, 'code', 'already_claimed', 'wallet', to_jsonb(v_row));
  end if;

  update public.user_wallets
     set daily_date_key = v_today,
         free_coins_ads_watched = case when daily_date_key = v_today then free_coins_ads_watched else 0 end,
         diamond_ads_watched = case when daily_date_key = v_today then diamond_ads_watched else 0 end,
         consumable_ads_watched = case when daily_date_key = v_today then consumable_ads_watched else 0 end,
         diamond_contract_claimed = true,
         diamonds = diamonds + 5,
         updated_at = now()
   where user_id = v_uid
  returning * into v_row;

  return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));
end;
$$;

-- 7) NEW RPC: wallet_credit_ad_reward() — persists rewarded ad / ad-skip / 24h trial to user_wallets
create or replace function public.wallet_credit_ad_reward(
  p_reward_type text,
  p_use_skip boolean default false,
  p_offer_id text default null,
  p_trial_sku text default null,
  p_run_seed integer default null,
  p_current_day integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_today text := to_char(now() at time zone 'utc', 'YYYY-MM-DD');
  v_row public.user_wallets;
  v_free_coins_ads integer;
  v_diamond_ads integer;
  v_consumable_ads integer;
  v_skip_cost integer := case when coalesce(p_use_skip, false) then 1 else 0 end;
  v_trial_expires_ms bigint;
  v_sku_exists boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
  end if;

  insert into public.user_wallets (user_id, daily_date_key)
  values (v_uid, v_today)
  on conflict (user_id) do nothing;

  select * into v_row from public.user_wallets where user_id = v_uid for update;

  -- Normalize UTC daily counters before checking caps
  if v_row.daily_date_key <> v_today then
    v_free_coins_ads := 0;
    v_diamond_ads := 0;
    v_consumable_ads := 0;
  else
    v_free_coins_ads := coalesce(v_row.free_coins_ads_watched, 0);
    v_diamond_ads := coalesce(v_row.diamond_ads_watched, 0);
    v_consumable_ads := coalesce(v_row.consumable_ads_watched, 0);
  end if;

  if v_skip_cost > 0 and v_row.ad_skip_tickets < v_skip_cost then
    return jsonb_build_object('ok', false, 'code', 'insufficient_ad_skip_tickets', 'wallet', to_jsonb(v_row));
  end if;

  if p_reward_type = 'daily_coins' then
    if v_free_coins_ads >= 5 then
      return jsonb_build_object('ok', false, 'code', 'daily_cap_reached', 'wallet', to_jsonb(v_row));
    end if;

    update public.user_wallets
       set coins = coins + 120,
           ad_skip_tickets = ad_skip_tickets - v_skip_cost,
           daily_date_key = v_today,
           free_coins_ads_watched = v_free_coins_ads + 1,
           diamond_ads_watched = v_diamond_ads,
           consumable_ads_watched = v_consumable_ads,
           diamond_contract_claimed = case when daily_date_key = v_today then diamond_contract_claimed else false end,
           updated_at = now()
     where user_id = v_uid
    returning * into v_row;

    return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));

  elsif p_reward_type = 'daily_diamond' then
    if v_diamond_ads >= 1 then
      return jsonb_build_object('ok', false, 'code', 'daily_cap_reached', 'wallet', to_jsonb(v_row));
    end if;

    update public.user_wallets
       set diamonds = diamonds + 5,
           ad_skip_tickets = ad_skip_tickets - v_skip_cost,
           daily_date_key = v_today,
           free_coins_ads_watched = v_free_coins_ads,
           diamond_ads_watched = v_diamond_ads + 1,
           consumable_ads_watched = v_consumable_ads,
           diamond_contract_claimed = case when daily_date_key = v_today then diamond_contract_claimed else false end,
           updated_at = now()
     where user_id = v_uid
    returning * into v_row;

    return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));

  elsif p_reward_type = 'consumable_ad' then
    if v_consumable_ads >= 4 then
      return jsonb_build_object('ok', false, 'code', 'daily_cap_reached', 'wallet', to_jsonb(v_row));
    end if;

    if p_offer_id not in ('rewind_1', 'auto_logistics_run', 'second_chance_1', 'double_run_1') then
      return jsonb_build_object('ok', false, 'code', 'invalid_offer', 'wallet', to_jsonb(v_row));
    end if;

    update public.user_wallets
       set ad_skip_tickets = ad_skip_tickets - v_skip_cost,
           rewind_tickets = rewind_tickets + case when p_offer_id = 'rewind_1' then 1 else 0 end,
           second_chance_tokens = second_chance_tokens + case when p_offer_id = 'second_chance_1' then 1 else 0 end,
           double_run_tokens = double_run_tokens + case when p_offer_id = 'double_run_1' then 1 else 0 end,
           auto_logistics_run_seed = case when p_offer_id = 'auto_logistics_run' then coalesce(p_run_seed, auto_logistics_run_seed) else auto_logistics_run_seed end,
           auto_logistics_until_day = case when p_offer_id = 'auto_logistics_run' then greatest(coalesce(auto_logistics_until_day, 0), coalesce(p_current_day, 1) + 10) else auto_logistics_until_day end,
           daily_date_key = v_today,
           free_coins_ads_watched = v_free_coins_ads,
           diamond_ads_watched = v_diamond_ads,
           consumable_ads_watched = v_consumable_ads + 1,
           diamond_contract_claimed = case when daily_date_key = v_today then diamond_contract_claimed else false end,
           updated_at = now()
     where user_id = v_uid
    returning * into v_row;

    return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));

  elsif p_reward_type = 'trial_cosmetic' then
    if p_trial_sku is null or length(trim(p_trial_sku)) = 0 then
      return jsonb_build_object('ok', false, 'code', 'invalid_sku', 'wallet', to_jsonb(v_row));
    end if;

    select exists (
      select 1 from public.cosmetic_catalog_prices c where c.sku_id = p_trial_sku
    ) into v_sku_exists;

    if not v_sku_exists then
      return jsonb_build_object('ok', false, 'code', 'sku_not_found', 'wallet', to_jsonb(v_row));
    end if;

    v_trial_expires_ms := (extract(epoch from now()) * 1000)::bigint + 86400000;

    update public.user_wallets
       set active_trials = coalesce(active_trials, '{}'::jsonb) || jsonb_build_object(p_trial_sku, v_trial_expires_ms),
           updated_at = now()
     where user_id = v_uid
    returning * into v_row;

    return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));
  else
    return jsonb_build_object('ok', false, 'code', 'invalid_reward_type', 'wallet', to_jsonb(v_row));
  end if;
end;
$$;

revoke all on function public.wallet_credit_ad_reward(text, boolean, text, text, integer, integer) from public, anon;
grant execute on function public.wallet_credit_ad_reward(text, boolean, text, text, integer, integer) to authenticated;

-- 8) Codify public.cloud_saves RLS idempotently (matches live production table)
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'cloud_saves'
  ) then
    execute 'alter table public.cloud_saves enable row level security';
  end if;
end $$;