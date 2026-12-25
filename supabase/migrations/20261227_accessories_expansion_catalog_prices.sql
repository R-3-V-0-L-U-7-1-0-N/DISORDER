-- ============================================================================
-- DISORDER v6.7.0 — Accessories Remaster & Expansion (24 New Premium SKUs)
-- Includes +64 artistic remaster items + 6 illustrated Mafia Noir portraits
-- Run in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Safe & idempotent (appends the 24 new SKUs to public.cosmetic_catalog_prices)
-- ============================================================================

insert into public.cosmetic_catalog_prices (sku_id, tier, diamonds_cost, coins_cost) values
  ('bl_banner_blood_cathedral', 'select', 150, 2800),
  ('bl_banner_tokyo_penthouse', 'elite', 250, null),
  ('bl_banner_mythic_crown', 'mythic', 400, null),
  ('bl_avatar_blood_chalice', 'select', 150, 2800),
  ('bl_avatar_interpol_phoenix', 'elite', 250, null),
  ('bl_avatar_obsidian_lion', 'elite', 250, null),
  ('bl_avatar_godfather_signet', 'mythic', 400, null),
  ('bl_avatar_red_wedding_envoy', 'elite', 250, null),
  ('bl_avatar_interpol_phantom', 'mythic', 400, null),
  ('bl_title_obsidian_consigliere', 'select', 150, 2800),
  ('bl_title_crimson_wing', 'elite', 250, null),
  ('bl_title_viper_monarch', 'elite', 250, null),
  ('bl_title_eternal_apex', 'mythic', 400, null),
  ('bl_frame_sicilian_wax', 'select', 150, 2800),
  ('bl_frame_narco_sonar', 'elite', 250, null),
  ('bl_frame_mythic_sovereign', 'mythic', 400, null),
  ('bl_badge_gold_bullion', 'select', 150, 2800),
  ('bl_badge_blood_signet', 'elite', 250, null),
  ('bl_badge_cyber_tokyo', 'elite', 250, null),
  ('bl_badge_eternal_crown', 'mythic', 400, null),
  ('bl_name_interpol_laser', 'select', 150, 2800),
  ('bl_name_pharaoh_obsidian', 'elite', 250, null),
  ('bl_name_prism_cartel', 'elite', 250, null),
  ('bl_name_disorder_crimson_crown', 'mythic', 400, null)
on conflict (sku_id) do update
  set tier = excluded.tier,
      diamonds_cost = excluded.diamonds_cost,
      coins_cost = excluded.coins_cost;

-- Verification query (expected total: 92 purchasable premium cosmetic SKUs):
-- select count(*) as total_seeded_cosmetics from public.cosmetic_catalog_prices;
