-- ============================================================================
-- DISORDER v6.7.1 — Critical Security Hardening & Server-Authoritative Wallet
-- Run in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Safe & idempotent (re-runnable without data loss)
-- Fixes:
--   1. CRIT-01: guard_profiles_sensitive_columns() -> SECURITY INVOKER + block
--      preferences.wallet + JSONB size caps
--   2. CRIT-02: Create missing public.cosmetic_catalog_prices, public.user_wallets
--      & all 7 wallet_* RPCs
--   3. HIGH-07: Drop legacy admin_grant_admin_pass_by_username(text)
-- ============================================================================

-- 1) Fix Critical Trigger Bypass (SECURITY INVOKER instead of SECURITY DEFINER)
--    + Block direct preferences.wallet injection + enforce JSONB size caps
create or replace function public.guard_profiles_sensitive_columns()
returns trigger
language plpgsql
security invoker
set search_path = public, auth
as $$
declare
  v_allowed text := coalesce(current_setting('app.allow_username_mutation', true), '');
  v_role text := coalesce(auth.role(), '');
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

-- 2) Drop legacy username-based admin pass helper (use admin_grant_admin_pass_by_uid only)
drop function if exists public.admin_grant_admin_pass_by_username(text);

-- 3) Create missing cosmetic_catalog_prices table (read-only for clients)
create table if not exists public.cosmetic_catalog_prices (
  sku_id text primary key,
  tier text not null check (tier in ('select', 'elite', 'mythic')),
  diamonds_cost integer not null check (diamonds_cost > 0),
  coins_cost integer check (coins_cost is null or coins_cost > 0),
  updated_at timestamptz not null default now()
);

alter table public.cosmetic_catalog_prices enable row level security;

drop policy if exists cosmetic_catalog_prices_select_all on public.cosmetic_catalog_prices;
create policy cosmetic_catalog_prices_select_all
  on public.cosmetic_catalog_prices
  for select
  to anon, authenticated
  using (true);

-- 4) Create missing server-authoritative user_wallets table (SELECT-only RLS for owner)
create table if not exists public.user_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  coins integer not null default 150 check (coins >= 0),
  diamonds integer not null default 0 check (diamonds >= 0),
  rewind_tickets integer not null default 2 check (rewind_tickets >= 0),
  ad_skip_tickets integer not null default 0 check (ad_skip_tickets >= 0),
  second_chance_tokens integer not null default 0 check (second_chance_tokens >= 0),
  double_run_tokens integer not null default 0 check (double_run_tokens >= 0),
  username_rename_tokens integer not null default 0 check (username_rename_tokens >= 0),
  extra_save_slots integer not null default 0 check (extra_save_slots >= 0 and extra_save_slots <= 5),
  purchased_cosmetic_skus text[] not null default '{}',
  active_trials jsonb not null default '{}'::jsonb,
  auto_logistics_run_seed integer,
  auto_logistics_until_day integer,
  streak_day integer not null default 0 check (streak_day >= 0 and streak_day <= 7),
  last_streak_date text,
  daily_date_key text not null default '',
  free_coins_ads_watched integer not null default 0 check (free_coins_ads_watched >= 0),
  diamond_ads_watched integer not null default 0 check (diamond_ads_watched >= 0),
  diamond_contract_claimed boolean not null default false,
  transactions jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_wallets enable row level security;

drop policy if exists user_wallets_select_own on public.user_wallets;
create policy user_wallets_select_own
  on public.user_wallets
  for select
  to authenticated
  using (auth.uid() = user_id);

-- 5) RPC 1: wallet_get_or_init()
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

  select * into v_row from public.user_wallets where user_id = v_uid;

  if v_row.daily_date_key <> v_today then
    update public.user_wallets
       set daily_date_key = v_today,
           free_coins_ads_watched = 0,
           diamond_ads_watched = 0,
           diamond_contract_claimed = false,
           updated_at = now()
     where user_id = v_uid
    returning * into v_row;
  end if;

  return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));
end;
$$;

-- 6) RPC 2: wallet_claim_daily_streak()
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
         updated_at = now()
   where user_id = v_uid
  returning * into v_row;

  return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));
end;
$$;

-- 7) RPC 3: wallet_claim_daily_contract()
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
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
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
         diamond_contract_claimed = true,
         diamonds = diamonds + 5,
         updated_at = now()
   where user_id = v_uid
  returning * into v_row;

  return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));
end;
$$;

-- 8) RPC 4: wallet_exchange_diamonds_to_coins(p_offer_id)
create or replace function public.wallet_exchange_diamonds_to_coins(p_offer_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.user_wallets;
  v_cost integer;
  v_grant integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
  end if;

  case p_offer_id
    when 'ex_25'  then v_cost := 25;  v_grant := 600;
    when 'ex_100' then v_cost := 100; v_grant := 2600;
    when 'ex_300' then v_cost := 300; v_grant := 8200;
    else
      return jsonb_build_object('ok', false, 'code', 'invalid_offer');
  end case;

  insert into public.user_wallets (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into v_row from public.user_wallets where user_id = v_uid for update;

  if v_row.diamonds < v_cost then
    return jsonb_build_object('ok', false, 'code', 'insufficient_diamonds', 'wallet', to_jsonb(v_row));
  end if;

  update public.user_wallets
     set diamonds = diamonds - v_cost,
         coins = coins + v_grant,
         updated_at = now()
   where user_id = v_uid
  returning * into v_row;

  return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));
end;
$$;

-- 9) RPC 5: wallet_buy_consumable(p_offer_id, p_currency, p_run_seed)
create or replace function public.wallet_buy_consumable(
  p_offer_id text,
  p_currency text,
  p_run_seed integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.user_wallets;
  v_coins_cost integer := null;
  v_diamonds_cost integer := null;
  v_cost integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
  end if;
  if p_currency not in ('coins', 'diamonds') then
    return jsonb_build_object('ok', false, 'code', 'invalid_currency');
  end if;

  case p_offer_id
    when 'rewind_1'           then v_coins_cost := 250;  v_diamonds_cost := 10;
    when 'rewind_5'           then v_coins_cost := null; v_diamonds_cost := 45;
    when 'rewind_15'          then v_coins_cost := null; v_diamonds_cost := 120;
    when 'auto_logistics_run' then v_coins_cost := 400;  v_diamonds_cost := 20;
    when 'ad_skip_5'          then v_coins_cost := null; v_diamonds_cost := 45;
    when 'ad_skip_15'         then v_coins_cost := null; v_diamonds_cost := 120;
    when 'second_chance_1'    then v_coins_cost := null; v_diamonds_cost := 35;
    when 'double_run_1'       then v_coins_cost := null; v_diamonds_cost := 15;
    when 'username_rename_1'  then v_coins_cost := null; v_diamonds_cost := 100;
    when 'extra_save_slot'    then v_coins_cost := 1500; v_diamonds_cost := 80;
    else
      return jsonb_build_object('ok', false, 'code', 'invalid_offer');
  end case;

  if p_currency = 'coins' and v_coins_cost is null then
    return jsonb_build_object('ok', false, 'code', 'diamonds_only');
  end if;

  insert into public.user_wallets (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into v_row from public.user_wallets where user_id = v_uid for update;

  if p_offer_id = 'extra_save_slot' and v_row.extra_save_slots >= 5 then
    return jsonb_build_object('ok', false, 'code', 'max_slots_reached', 'wallet', to_jsonb(v_row));
  end if;

  v_cost := case when p_currency = 'coins' then v_coins_cost else v_diamonds_cost end;
  if p_currency = 'coins' and v_row.coins < v_cost then
    return jsonb_build_object('ok', false, 'code', 'insufficient_coins', 'wallet', to_jsonb(v_row));
  end if;
  if p_currency = 'diamonds' and v_row.diamonds < v_cost then
    return jsonb_build_object('ok', false, 'code', 'insufficient_diamonds', 'wallet', to_jsonb(v_row));
  end if;

  update public.user_wallets
     set coins = coins - case when p_currency = 'coins' then v_cost else 0 end,
         diamonds = diamonds - case when p_currency = 'diamonds' then v_cost else 0 end,
         rewind_tickets = rewind_tickets + case p_offer_id when 'rewind_1' then 1 when 'rewind_5' then 5 when 'rewind_15' then 15 else 0 end,
         ad_skip_tickets = ad_skip_tickets + case p_offer_id when 'ad_skip_5' then 5 when 'ad_skip_15' then 15 else 0 end,
         second_chance_tokens = second_chance_tokens + case when p_offer_id = 'second_chance_1' then 1 else 0 end,
         double_run_tokens = double_run_tokens + case when p_offer_id = 'double_run_1' then 1 else 0 end,
         username_rename_tokens = username_rename_tokens + case when p_offer_id = 'username_rename_1' then 1 else 0 end,
         extra_save_slots = extra_save_slots + case when p_offer_id = 'extra_save_slot' then 1 else 0 end,
         auto_logistics_run_seed = case when p_offer_id = 'auto_logistics_run' then coalesce(p_run_seed, auto_logistics_run_seed, 1) else auto_logistics_run_seed end,
         auto_logistics_until_day = case when p_offer_id = 'auto_logistics_run' then null else auto_logistics_until_day end,
         updated_at = now()
   where user_id = v_uid
  returning * into v_row;

  return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));
end;
$$;

-- 10) RPC 6: wallet_buy_cosmetic(p_sku_id, p_currency)
create or replace function public.wallet_buy_cosmetic(
  p_sku_id text,
  p_currency text
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.user_wallets;
  v_price public.cosmetic_catalog_prices;
  v_cost integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
  end if;
  if p_currency not in ('coins', 'diamonds') then
    return jsonb_build_object('ok', false, 'code', 'invalid_currency');
  end if;

  select * into v_price from public.cosmetic_catalog_prices where sku_id = p_sku_id;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'invalid_sku');
  end if;
  if p_currency = 'coins' and v_price.coins_cost is null then
    return jsonb_build_object('ok', false, 'code', 'diamonds_only');
  end if;

  insert into public.user_wallets (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into v_row from public.user_wallets where user_id = v_uid for update;

  if p_sku_id = any(v_row.purchased_cosmetic_skus) then
    return jsonb_build_object('ok', true, 'code', 'already_owned', 'wallet', to_jsonb(v_row));
  end if;

  v_cost := case when p_currency = 'coins' then v_price.coins_cost else v_price.diamonds_cost end;
  if p_currency = 'coins' and v_row.coins < v_cost then
    return jsonb_build_object('ok', false, 'code', 'insufficient_coins', 'wallet', to_jsonb(v_row));
  end if;
  if p_currency = 'diamonds' and v_row.diamonds < v_cost then
    return jsonb_build_object('ok', false, 'code', 'insufficient_diamonds', 'wallet', to_jsonb(v_row));
  end if;

  update public.user_wallets
     set coins = coins - case when p_currency = 'coins' then v_cost else 0 end,
         diamonds = diamonds - case when p_currency = 'diamonds' then v_cost else 0 end,
         purchased_cosmetic_skus = array_append(purchased_cosmetic_skus, p_sku_id),
         updated_at = now()
   where user_id = v_uid
  returning * into v_row;

  return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));
end;
$$;

-- 11) RPC 7: wallet_consume_token(p_token_kind)
create or replace function public.wallet_consume_token(p_token_kind text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.user_wallets;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
  end if;
  if p_token_kind not in ('rewind', 'ad_skip', 'second_chance', 'double_run') then
    return jsonb_build_object('ok', false, 'code', 'invalid_token');
  end if;

  insert into public.user_wallets (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into v_row from public.user_wallets where user_id = v_uid for update;

  if (p_token_kind = 'rewind' and v_row.rewind_tickets <= 0)
     or (p_token_kind = 'ad_skip' and v_row.ad_skip_tickets <= 0)
     or (p_token_kind = 'second_chance' and v_row.second_chance_tokens <= 0)
     or (p_token_kind = 'double_run' and v_row.double_run_tokens <= 0) then
    return jsonb_build_object('ok', false, 'code', 'insufficient_tokens', 'wallet', to_jsonb(v_row));
  end if;

  update public.user_wallets
     set rewind_tickets = rewind_tickets - case when p_token_kind = 'rewind' then 1 else 0 end,
         ad_skip_tickets = ad_skip_tickets - case when p_token_kind = 'ad_skip' then 1 else 0 end,
         second_chance_tokens = second_chance_tokens - case when p_token_kind = 'second_chance' then 1 else 0 end,
         double_run_tokens = double_run_tokens - case when p_token_kind = 'double_run' then 1 else 0 end,
         updated_at = now()
   where user_id = v_uid
  returning * into v_row;

  return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));
end;
$$;

-- Lock down execute permissions on all 7 wallet RPCs
revoke all on function public.wallet_get_or_init() from public, anon;
revoke all on function public.wallet_claim_daily_streak() from public, anon;
revoke all on function public.wallet_claim_daily_contract() from public, anon;
revoke all on function public.wallet_exchange_diamonds_to_coins(text) from public, anon;
revoke all on function public.wallet_buy_consumable(text, text, integer) from public, anon;
revoke all on function public.wallet_buy_cosmetic(text, text) from public, anon;
revoke all on function public.wallet_consume_token(text) from public, anon;

grant execute on function public.wallet_get_or_init() to authenticated;
grant execute on function public.wallet_claim_daily_streak() to authenticated;
grant execute on function public.wallet_claim_daily_contract() to authenticated;
grant execute on function public.wallet_exchange_diamonds_to_coins(text) to authenticated;
grant execute on function public.wallet_buy_consumable(text, text, integer) to authenticated;
grant execute on function public.wallet_buy_cosmetic(text, text) to authenticated;
grant execute on function public.wallet_consume_token(text) to authenticated;
