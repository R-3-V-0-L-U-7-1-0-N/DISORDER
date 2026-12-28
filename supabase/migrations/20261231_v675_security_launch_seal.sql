-- ============================================================================
-- DISORDER v6.7.5 — Pre-Launch Security Seal (P0 Billing Lock + P1 Run Cap)
-- Safe & idempotent: run once in Supabase SQL Editor after 20261230_v675_play_billing_and_run_sync.sql.
-- ============================================================================

-- 1) Lock down legacy client-callable Play purchase RPC immediately (P0-1)
--    Clients MUST go through the `verify-play-purchase` Edge Function which validates
--    the receipt directly against Google Play Android Publisher API before crediting.
revoke all on function public.wallet_record_play_purchase(text, text, text) from public, anon, authenticated;

-- 2) Service-role-only verified purchase credit RPC (called exclusively by Edge Function)
create or replace function public.wallet_record_play_purchase_verified(
  p_user_id uuid,
  p_sku_id text,
  p_purchase_token text,
  p_order_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_today text := to_char(now() at time zone 'utc', 'YYYY-MM-DD');
  v_row public.user_wallets;
  v_sku text := trim(coalesce(p_sku_id, ''));
  v_token text := trim(coalesce(p_purchase_token, ''));
  v_order text := nullif(trim(coalesce(p_order_id, '')), '');
  v_existing_owner uuid;
  v_diamonds_grant integer := 0;
  v_already_owned boolean := false;
  v_ents text[];
begin
  if p_user_id is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
  end if;

  if v_sku not in (
    'disorder_remove_ads',
    'disorder_sandbox_pro',
    'disorder_founder_pack',
    'disorder_diamonds_50',
    'disorder_diamonds_160',
    'disorder_diamonds_280',
    'disorder_diamonds_600',
    'disorder_diamonds_1250',
    'disorder_diamonds_3300'
  ) then
    return jsonb_build_object('ok', false, 'code', 'invalid_sku');
  end if;

  -- Every verified Google Play purchase (consumable or permanent) MUST carry a real purchaseToken
  if length(v_token) < 12 then
    return jsonb_build_object('ok', false, 'code', 'invalid_receipt');
  end if;

  insert into public.user_wallets (user_id, daily_date_key)
  values (p_user_id, v_today)
  on conflict (user_id) do nothing;

  select * into v_row from public.user_wallets where user_id = p_user_id for update;

  -- Check if this exact purchaseToken was already recorded
  select r.user_id
    into v_existing_owner
    from public.play_purchase_receipts r
   where r.purchase_token = v_token
   for update;

  if v_existing_owner is not null then
    if v_existing_owner <> p_user_id then
      return jsonb_build_object(
        'ok', false,
        'code', 'receipt_already_claimed_by_other_account'
      );
    end if;

    select coalesce(array_agg(e.sku_id), '{}')
      into v_ents
      from public.user_entitlements e
     where e.user_id = p_user_id;

    return jsonb_build_object(
      'ok', true,
      'code', 'already_credited',
      'wallet', to_jsonb(v_row),
      'entitlements', to_jsonb(v_ents)
    );
  end if;

  -- Record verified receipt atomically before granting rewards
  insert into public.play_purchase_receipts (purchase_token, user_id, sku_id, order_id)
  values (v_token, p_user_id, v_sku, v_order);

  if v_sku = 'disorder_remove_ads' then
    insert into public.user_entitlements (user_id, sku_id, source, transaction_id)
    values (p_user_id, 'disorder_remove_ads', 'google_play_verified', v_order)
    on conflict (user_id, sku_id) do nothing;

  elsif v_sku = 'disorder_sandbox_pro' then
    insert into public.user_entitlements (user_id, sku_id, source, transaction_id)
    values (p_user_id, 'disorder_sandbox_pro', 'google_play_verified', v_order)
    on conflict (user_id, sku_id) do nothing;

  elsif v_sku = 'disorder_founder_pack' then
    select exists (
      select 1 from public.user_entitlements e
      where e.user_id = p_user_id and e.sku_id = 'disorder_founder_pack'
    ) into v_already_owned;

    insert into public.user_entitlements (user_id, sku_id, source, transaction_id)
    values
      (p_user_id, 'disorder_founder_pack', 'google_play_verified', v_order),
      (p_user_id, 'disorder_remove_ads', 'google_play_verified', v_order),
      (p_user_id, 'disorder_sandbox_pro', 'google_play_verified', v_order),
      (p_user_id, 'bl_badge_slots_6', 'google_play_verified', v_order)
    on conflict (user_id, sku_id) do nothing;

    if not v_already_owned then
      v_diamonds_grant := 150;
    end if;

  else
    v_diamonds_grant := case v_sku
      when 'disorder_diamonds_50' then 50
      when 'disorder_diamonds_160' then 160
      when 'disorder_diamonds_280' then 280
      when 'disorder_diamonds_600' then 600
      when 'disorder_diamonds_1250' then 1250
      when 'disorder_diamonds_3300' then 3300
      else 0
    end;
  end if;

  if v_diamonds_grant > 0 then
    update public.user_wallets
       set diamonds = diamonds + v_diamonds_grant,
           updated_at = now()
     where user_id = p_user_id
    returning * into v_row;
  end if;

  select coalesce(array_agg(e.sku_id), '{}')
    into v_ents
    from public.user_entitlements e
   where e.user_id = p_user_id;

  return jsonb_build_object(
    'ok', true,
    'code', 'ok',
    'wallet', to_jsonb(v_row),
    'entitlements', to_jsonb(v_ents)
  );
end;
$$;

revoke all on function public.wallet_record_play_purchase_verified(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.wallet_record_play_purchase_verified(uuid, text, text, text) to service_role;

-- 3) Add daily run reward cap (6/UTC day) + 3-minute cooldown against coin farming (P1-3)
alter table public.user_wallets
  add column if not exists run_rewards_claimed_today integer not null default 0,
  add column if not exists last_run_reward_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'user_wallets_run_rewards_claimed_today_check'
  ) then
    alter table public.user_wallets
      add constraint user_wallets_run_rewards_claimed_today_check
      check (run_rewards_claimed_today >= 0);
  end if;
end $$;

create or replace function public.wallet_credit_run_reward(
  p_run_sig text,
  p_day integer,
  p_victory boolean,
  p_difficulty text default 'medium',
  p_pure_ironman boolean default false,
  p_use_double_run boolean default false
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
  v_clean_sig text := left(trim(coalesce(p_run_sig, '')), 64);
  v_day integer := greatest(1, least(365, coalesce(p_day, 1)));
  v_diff_mult numeric := case lower(coalesce(p_difficulty, 'medium'))
    when 'legendary' then 1.5
    when 'hard' then 1.25
    when 'easy' then 0.8
    else 1.0
  end;
  v_runs_today integer;
  v_free_coins_ads integer;
  v_diamond_ads integer;
  v_consumable_ads integer;
  v_contract_claimed boolean;
  v_base integer;
  v_mult integer := 1;
  v_burn_double integer := 0;
  v_coins_grant integer;
  v_sigs text[];
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthenticated');
  end if;

  if length(v_clean_sig) < 5 then
    return jsonb_build_object('ok', false, 'code', 'invalid_run_sig');
  end if;

  insert into public.user_wallets (user_id, daily_date_key)
  values (v_uid, v_today)
  on conflict (user_id) do nothing;

  select * into v_row from public.user_wallets where user_id = v_uid for update;

  if v_clean_sig = any(coalesce(v_row.credited_run_signatures, '{}')) then
    return jsonb_build_object('ok', false, 'code', 'already_credited', 'wallet', to_jsonb(v_row));
  end if;

  -- Normalize UTC daily counters cleanly
  if v_row.daily_date_key <> v_today then
    v_runs_today := 0;
    v_free_coins_ads := 0;
    v_diamond_ads := 0;
    v_consumable_ads := 0;
    v_contract_claimed := false;
  else
    v_runs_today := coalesce(v_row.run_rewards_claimed_today, 0);
    v_free_coins_ads := coalesce(v_row.free_coins_ads_watched, 0);
    v_diamond_ads := coalesce(v_row.diamond_ads_watched, 0);
    v_consumable_ads := coalesce(v_row.consumable_ads_watched, 0);
    v_contract_claimed := coalesce(v_row.diamond_contract_claimed, false);
  end if;

  -- Max 6 rewarded campaign completions per UTC day
  if v_runs_today >= 6 then
    return jsonb_build_object('ok', false, 'code', 'daily_cap_reached', 'wallet', to_jsonb(v_row));
  end if;

  -- Minimum 3-minute cooldown between end-of-run coin claims
  if v_row.last_run_reward_at is not null
     and extract(epoch from (now() - v_row.last_run_reward_at)) < 180 then
    return jsonb_build_object('ok', false, 'code', 'cooldown_active', 'wallet', to_jsonb(v_row));
  end if;

  v_base := least(140, greatest(15, v_day * 2))
    + case when coalesce(p_victory, false) then 120 else 20 end
    + case when coalesce(p_pure_ironman, false) and coalesce(p_victory, false) then 60 else 0 end;

  if coalesce(p_use_double_run, false) and v_row.double_run_tokens > 0 then
    v_mult := 2;
    v_burn_double := 1;
  end if;

  v_coins_grant := round(v_base * v_diff_mult)::integer * v_mult;
  v_sigs := array_append(coalesce(v_row.credited_run_signatures, '{}'), v_clean_sig);
  if array_length(v_sigs, 1) > 60 then
    v_sigs := v_sigs[(array_length(v_sigs, 1) - 59):array_length(v_sigs, 1)];
  end if;

  update public.user_wallets
     set coins = coins + v_coins_grant,
         double_run_tokens = double_run_tokens - v_burn_double,
         credited_run_signatures = v_sigs,
         daily_date_key = v_today,
         free_coins_ads_watched = v_free_coins_ads,
         diamond_ads_watched = v_diamond_ads,
         consumable_ads_watched = v_consumable_ads,
         diamond_contract_claimed = v_contract_claimed,
         run_rewards_claimed_today = v_runs_today + 1,
         last_run_reward_at = now(),
         updated_at = now()
   where user_id = v_uid
  returning * into v_row;

  return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));
end;
$$;

revoke all on function public.wallet_credit_run_reward(text, integer, boolean, text, boolean, boolean) from public, anon;
grant execute on function public.wallet_credit_run_reward(text, integer, boolean, text, boolean, boolean) to authenticated;
