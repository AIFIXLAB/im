-- TEST 11 (true concurrency): prepare one job and two online riders
\set ON_ERROR_STOP 1
select set_config('request.jwt.claim.sub', (select id::text from auth.users where email = 'admin.test@im.local'), false);
set role authenticated;
create temp table x as select (public.test_create_order((select p.id from public.profiles p where p.email = 'customer.test@im.local'),
  (select id from public.restaurants where name = 'ครัวบ้านสวน')))->>'order_id' as id;
select public.test_advance_merchant(id::uuid, 'accept') from x;
select public.test_advance_merchant(id::uuid, 'ready') from x;
select public.test_set_rider_online(r.user_id, true) from public.riders r join public.profiles p on p.id = r.user_id
  where p.email in ('rider.test@im.local', 'rider02.test@im.local');
reset role;
select id from x \gset
\o /tmp/im_race_order
\qecho :id
