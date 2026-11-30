-- Run before deploying the updated bot. Existing subscriptions retain the event default.
alter table public.reminder_subscriptions
  add column if not exists remind_minutes_before integer check (remind_minutes_before > 0),
  add column if not exists last_one_minute_notified_occurrence_ms bigint;
