-- ============================================================================
-- DISORDER v6.7.5 — Google Play Billing Cloud Sync & End-of-Run Coins Vault RPC
-- Safe & idempotent: run once in Supabase SQL Editor after 20261229_v673_supabase_final.sql.
-- ============================================================================

-- 1) Track credited end-of-run signatures so run coins cannot be claimed twice
alter table public.user_wallets
  add column if not exists credited_run_signatures text[] not null default '{}';

-- 2) Receipt log for Google Play purchases (prevents token replay + enables audit)
create table if not exists public.play_purchase_receipts (
  purchase_token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  sku_id text not null,
  order_id text,
  created_at timestamptz not null default now()
);

create index if not exists play_purchase_receipts_user_idx
  on public.play_purchase_receipts (user_id);

alter table public.play_purchase_receipts enable row level security;

drop policy if exists play_purchase_receipts_select_own on public.play_purchase_receipts;
create policy play_purchase_receipts_select_own
  on public.play_purchase_receipts
  for select
  to authenticated
  using (auth.uid() = user_id);

-- 3) RPC: wallet_credit_run_reward() — server-authoritative End-of-Run Coins + 2x token burn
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
         updated_at = now()
   where user_id = v_uid
  returning * into v_row;

  return jsonb_build_object('ok', true, 'code', 'ok', 'wallet', to_jsonb(v_row));
end;
$$;

revoke all on function public.wallet_credit_run_reward(text, integer, boolean, text, boolean, boolean) from public, anon;
grant execute on function public.wallet_credit_run_reward(text, integer, boolean, text, boolean, boolean) to authenticated;

-- 4) RPC: wallet_record_play_purchase() — syncs Google Play purchases to user_wallets & user_entitlements
create or replace function public.wallet_record_play_purchase(
  p_sku_id text,
  p_purchase_token text default null,
  p_order_id text default null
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
  v_sku text := trim(coalesce(p_sku_id, ''));
  v_token text := trim(coalesce(p_purchase_token, ''));
  v_diamonds_grant integer := 0;
  v_is_consumable boolean := false;
  v_already_owned boolean := false;
  v_ents text[];
begin
  if v_uid is null then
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

  v_is_consumable := v_sku like 'disorder_diamonds_%';

  -- Consumable diamond packs require a non-empty Play purchase token to prevent replay
  if v_is_consumable and length(v_token) < 12 then
    return jsonb_build_object('ok', false, 'code', 'invalid_receipt');
  end if;

  insert into public.user_wallets (user_id, daily_date_key)
  values (v_uid, v_today)
  on conflict (user_id) do nothing;

  select * into v_row from public.user_wallets where user_id = v_uid for update;

  if length(v_token) >= 12 then
    if exists (select 1 from public.play_purchase_receipts r where r.purchase_token = v_token) then
      select coalesce(array_agg(e.sku_id), '{}')
        into v_ents
        from public.user_entitlements e
       where e.user_id = v_uid;
      return jsonb_build_object(
        'ok', true,
        'code', 'already_credited',
        'wallet', to_jsonb(v_row),
        'entitlements', to_jsonb(v_ents)
      );
    end if;

    insert into public.play_purchase_receipts (purchase_token, user_id, sku_id, order_id)
    values (v_token, v_uid, v_sku, nullif(trim(coalesce(p_order_id, '')), ''));
  end if;

  if v_sku = 'disorder_remove_ads' then
    insert into public.user_entitlements (user_id, sku_id, source, transaction_id)
    values (v_uid, 'disorder_remove_ads', 'google_play', nullif(trim(coalesce(p_order_id, '')), ''))
    on conflict (user_id, sku_id) do nothing;

  elsif v_sku = 'disorder_sandbox_pro' then
    insert into public.user_entitlements (user_id, sku_id, source, transaction_id)
    values (v_uid, 'disorder_sandbox_pro', 'google_play', nullif(trim(coalesce(p_order_id, '')), ''))
    on conflict (user_id, sku_id) do nothing;

  elsif v_sku = 'disorder_founder_pack' then
    select exists (
      select 1 from public.user_entitlements e
      where e.user_id = v_uid and e.sku_id = 'disorder_founder_pack'
    ) into v_already_owned;

    insert into public.user_entitlements (user_id, sku_id, source, transaction_id)
    values
      (v_uid, 'disorder_founder_pack', 'google_play', nullif(trim(coalesce(p_order_id, '')), '')),
      (v_uid, 'disorder_remove_ads', 'google_play', nullif(trim(coalesce(p_order_id, '')), '')),
      (v_uid, 'disorder_sandbox_pro', 'google_play', nullif(trim(coalesce(p_order_id, '')), '')),
      (v_uid, 'bl_badge_slots_6', 'google_play', nullif(trim(coalesce(p_order_id, '')), ''))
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
     where user_id = v_uid
    returning * into v_row;
  end if;

  select coalesce(array_agg(e.sku_id), '{}')
    into v_ents
    from public.user_entitlements e
   where e.user_id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'code', 'ok',
    'wallet', to_jsonb(v_row),
    'entitlements', to_jsonb(v_ents)
  );
end;
$$;

revoke all on function public.wallet_record_play_purchase(text, text, text) from public, anon;
grant execute on function public.wallet_record_play_purchase(text, text, text) to authenticated;
