-- Scheduled jobs (pg_cron). Not part of game_server.sql, since local test databases have no pg_cron.
-- The "follow us" chat message: every 3 hours on the hour (UTC 00,03,...,21 = Istanbul 03,06,...,00).
create extension if not exists pg_cron;
select cron.unschedule('cd-chat-promo') where exists (select 1 from cron.job where jobname = 'cd-chat-promo');
select cron.schedule('cd-chat-promo', '0 */3 * * *', 'select game.chat_promo()');

-- Nightly housekeeping at 04:17 Istanbul (01:17 UTC): old Arena matches and World Bosses (game.cleanup),
-- and scheduler logs over a week old.
select cron.unschedule('cd-cleanup') where exists (select 1 from cron.job where jobname = 'cd-cleanup');
select cron.schedule('cd-cleanup', '17 1 * * *',
  $$select game.cleanup(); delete from cron.job_run_details where end_time < now() - interval '7 days'$$);

-- Element of the Week payout, Monday 00:05 Istanbul (Sunday 21:05 UTC): the finished week's top 3 (game.week_payout)
select cron.unschedule('cd-week-payout') where exists (select 1 from cron.job where jobname = 'cd-week-payout');
select cron.schedule('cd-week-payout', '5 21 * * 0', 'select game.week_payout()');
