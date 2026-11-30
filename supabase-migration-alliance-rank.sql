-- Run in Supabase SQL Editor before deploying the alliance rank changes.
alter table public.gift_code_players add column if not exists alliance_rank integer;
alter table public.alliance_weekly_power_snapshots add column if not exists alliance_rank integer;
