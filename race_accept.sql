-- one rider tries to claim; pg_sleep aligns both sessions inside the same instant
select set_config('request.jwt.claim.sub', (select id::text from auth.users where email = :'rider'), false);
set role authenticated;
select pg_sleep(greatest(0, :start - extract(epoch from clock_timestamp())));
select public.rider_accept_job(:'order');
