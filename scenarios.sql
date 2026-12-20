-- IM — Order scenarios TEST 01–15 (spec Part 14.5). Runs on local Postgres via run_local.sh.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create function pg_temp.login(p_email text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', (select id::text from auth.users where email = p_email), false);
  if p_email is not null then set role authenticated; end if;
end $$;
create function pg_temp.expect_error(p_sql text, p_code text) returns void language plpgsql as $$
begin
  begin execute p_sql;
  exception when others then
    if sqlerrm not like p_code || '%' then raise exception 'expected % but got: %', p_code, sqlerrm; end if;
    return;
  end;
  raise exception 'expected error % but statement succeeded: %', p_code, p_sql;
end $$;
create function pg_temp.uid(p_email text) returns uuid language sql security definer as $$ select id from auth.users where email = p_email $$;
create function pg_temp.check(p_ok boolean, p_msg text) returns void language plpgsql as $$
begin if not coalesce(p_ok, false) then raise exception 'ASSERTION FAILED: %', p_msg; end if; raise notice 'PASS %', p_msg; end $$;
set client_min_messages = notice;

create temp table ctx (k text primary key, v text);
grant all on ctx to authenticated;
insert into ctx select 'r1', id::text from public.restaurants where name = 'ครัวบ้านสวน';
insert into ctx select 'r2', id::text from public.restaurants where name = 'ก๋วยเตี๋ยวเรือบางแค';
insert into ctx select 'addr', a.id::text from public.customer_addresses a join auth.users u on u.id = a.user_id where u.email = 'customer.test@im.local' and a.is_default;
insert into ctx select 'item1', id::text from public.menu_items where restaurant_id = (select v::uuid from ctx where k='r1') order by sort_order limit 1;
insert into ctx select 'size_normal', v.id::text from public.menu_option_values v join public.menu_options o on o.id = v.option_id
  where o.menu_item_id = (select v::uuid from ctx where k='item1') and o.name = 'ขนาด' and v.name = 'พิเศษ';
insert into ctx select 'extra_egg', v.id::text from public.menu_option_values v join public.menu_options o on o.id = v.option_id
  where o.menu_item_id = (select v::uuid from ctx where k='item1') and v.name = 'เพิ่มไข่ดาว';
insert into ctx select 'item3', id::text from public.menu_items where restaurant_id = (select v::uuid from ctx where k='r1') order by sort_order offset 2 limit 1;
insert into ctx select 'r2item', id::text from public.menu_items where restaurant_id = (select v::uuid from ctx where k='r2') order by sort_order offset 2 limit 1;
create function pg_temp.c(p text) returns uuid language sql as $$ select v::uuid from ctx where k = p $$;
create function pg_temp.items1() returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('menu_item_id', pg_temp.c('item1'), 'quantity', 2, 'option_value_ids', jsonb_build_array(pg_temp.c('size_normal'), pg_temp.c('extra_egg')), 'note', 'ไม่ใส่ผัก'),
    jsonb_build_object('menu_item_id', pg_temp.c('item3'), 'quantity', 1)) $$;

-- ===== TEST 01: customer orders, restaurant accepts =====
select pg_temp.login('customer.test@im.local');
-- client sends bogus prices: ignored, server re-prices
insert into ctx select 'o1', (public.place_order(pg_temp.c('r1'), pg_temp.c('addr'), pg_temp.items1(), null, 'mock', 'key-test-01-aaaa', 'โทรก่อนถึง', 'paid'))->>'order_id';
select pg_temp.check((select status from public.orders where id = pg_temp.c('o1')) = 'PENDING_RESTAURANT', 'T01 order placed -> PENDING_RESTAURANT');
-- (69 + 15 + 10) * 2 + 45 = 233 ; order_discount 20 when >= 200
select pg_temp.check((select food_subtotal from public.orders where id = pg_temp.c('o1')) = 233, 'T01 server-side pricing incl. options = 233');
select pg_temp.check((select food_discount from public.orders where id = pg_temp.c('o1')) = 20, 'T01 merchant order promotion applied (-20)');
select pg_temp.check((select item_name from public.order_items where order_id = pg_temp.c('o1') order by unit_price desc limit 1) = 'ข้าวผัดกุ้ง', 'T01 item name snapshotted');
-- idempotency: same key returns the same order
select pg_temp.check((public.place_order(pg_temp.c('r1'), pg_temp.c('addr'), pg_temp.items1(), null, 'mock', 'key-test-01-aaaa', null, 'paid'))->>'order_id' = pg_temp.c('o1')::text, 'T01 idempotent re-submit returns same order');
select pg_temp.check((select count(*) from public.orders where idempotency_key = 'key-test-01-aaaa') = 1, 'T01 no duplicate order row');
select pg_temp.check((select rider_fee from public.orders where id = pg_temp.c('o1')) >= 25, 'T01 rider fee >= minimum');
select pg_temp.check((select rider_fee from public.orders where id = pg_temp.c('o1')) = greatest(round((select distance_km from public.orders where id = pg_temp.c('o1')) * 5, 2), 25), 'T01 rider fee = max(km x 5, min)');
select pg_temp.login('merchant.test@im.local');
select pg_temp.check(exists (select 1 from public.notifications where order_id = pg_temp.c('o1') and event = 'ORDER_CREATED'), 'T01 merchant notified of new order');
select public.merchant_accept_order(pg_temp.c('o1'), 20);
select pg_temp.check((select status from public.orders where id = pg_temp.c('o1')) = 'ACCEPTED', 'T01 merchant accepted');
select pg_temp.login('customer.test@im.local');
select pg_temp.check(exists (select 1 from public.notifications where order_id = pg_temp.c('o1') and event = 'ORDER_ACCEPTED'), 'T01 customer notified on accept');

-- ===== TEST 02: restaurant rejects =====
insert into ctx select 'o2', (public.place_order(pg_temp.c('r1'), pg_temp.c('addr'), pg_temp.items1(), null, 'mock', 'key-test-02-aaaa', null, 'paid'))->>'order_id';
select pg_temp.login('merchant.test@im.local');
select pg_temp.expect_error(format('select public.merchant_reject_order(%L, %L)', pg_temp.c('o2'), ''), 'REASON_REQUIRED');
select public.merchant_reject_order(pg_temp.c('o2'), 'วัตถุดิบหมด');
select pg_temp.check((select status from public.orders where id = pg_temp.c('o2')) = 'REJECTED', 'T02 order rejected');
select pg_temp.check((select payment_status from public.orders where id = pg_temp.c('o2')) = 'refunded', 'T02 mock refund issued');

-- ===== TEST 03: accept + prepare + ready =====
select public.merchant_start_preparing(pg_temp.c('o1'));
select pg_temp.check((select status from public.orders where id = pg_temp.c('o1')) = 'PREPARING', 'T03 preparing');
select public.merchant_mark_ready(pg_temp.c('o1'));
select pg_temp.check((select status from public.orders where id = pg_temp.c('o1')) = 'SEARCHING_RIDER', 'T03 ready -> searching rider');
select pg_temp.check((select count(*) from public.order_status_history where order_id = pg_temp.c('o1')) = 6, 'T03 full status history recorded');

-- ===== TEST 04: system finds riders =====
select pg_temp.login('rider.test@im.local');
select pg_temp.check(exists (select 1 from public.rider_available_jobs() where order_id = pg_temp.c('o1')), 'T04 nearby online rider sees the job');
select pg_temp.check((select dropoff_area from public.rider_available_jobs() where order_id = pg_temp.c('o1')) not like '%99%', 'T04 full customer address hidden before acceptance');
select pg_temp.check(exists (select 1 from public.notifications where order_id = pg_temp.c('o1') and event = 'NEW_JOB'), 'T04 rider notified of new job');
select pg_temp.login('rider07.test@im.local');
select pg_temp.check(not exists (select 1 from public.notifications where order_id = pg_temp.c('o1') and event = 'NEW_JOB'), 'T14 offline rider NOT notified');
select pg_temp.check(not exists (select 1 from public.rider_available_jobs()), 'T14 offline rider sees no jobs');

-- ===== TEST 05: rider accepts =====
select pg_temp.login('rider.test@im.local');
select public.rider_accept_job(pg_temp.c('o1'));
select pg_temp.check((select status from public.orders where id = pg_temp.c('o1')) = 'RIDER_ASSIGNED', 'T05 rider assigned');
select pg_temp.check((select count(*) from public.rider_assignments where order_id = pg_temp.c('o1')) = 1, 'T05 assignment recorded');
-- ===== TEST 11 (sequential form): second rider is refused =====
select pg_temp.login('rider02.test@im.local');
select pg_temp.expect_error(format('select public.rider_accept_job(%L)', pg_temp.c('o1')), 'JOB_ALREADY_TAKEN');
reset role;
select pg_temp.check((select rider_id from public.orders where id = pg_temp.c('o1')) = pg_temp.uid('rider.test@im.local'), 'T11 job stays with first rider');
-- the customer may now see the rider's location
select pg_temp.login('customer.test@im.local');
select pg_temp.check(exists (select 1 from public.rider_locations where rider_id = pg_temp.uid('rider.test@im.local')), 'T05 customer can see assigned rider location');
select pg_temp.check((select count(*) from public.rider_locations) = 1, 'T05 customer cannot see other riders');

-- ===== TEST 06: pickup =====
select pg_temp.login('rider.test@im.local');
select pg_temp.expect_error(format('select public.rider_confirm_delivery(%L, %L)', pg_temp.c('o1'), '0000'), 'INVALID_STATUS');
select public.rider_confirm_pickup(pg_temp.c('o1'));
select pg_temp.check((select status from public.orders where id = pg_temp.c('o1')) = 'DELIVERING', 'T06 picked up -> delivering');
-- rider busy: cannot see / take other jobs
select pg_temp.check(not public.rider_is_eligible(auth.uid()), 'T06 rider with active job not eligible for another');

-- ===== TEST 07: delivered with OTP =====
select pg_temp.login('customer.test@im.local');
insert into ctx values ('otp', public.get_order_otp(pg_temp.c('o1')));
select pg_temp.check((select length(v) from ctx where k = 'otp') = 4, 'T07 customer can read OTP');
select pg_temp.login('rider.test@im.local');
select pg_temp.check(public.get_order_otp(pg_temp.c('o1')) is null, 'T07 rider cannot read OTP');
select pg_temp.expect_error(format('select public.rider_confirm_delivery(%L, %L)', pg_temp.c('o1'), 'xxxx'), 'OTP_INVALID');
select public.rider_confirm_delivery(pg_temp.c('o1'), (select v from ctx where k = 'otp'));
select pg_temp.check((select status from public.orders where id = pg_temp.c('o1')) = 'DELIVERED', 'T07 delivered');
select pg_temp.check((select rider_fee from public.delivery_records where order_id = pg_temp.c('o1')) = (select rider_fee from public.orders where id = pg_temp.c('o1')), 'T07 rider earning recorded at full fee');
reset role;
select pg_temp.check((select sum(amount) from public.payment_transactions where order_id = pg_temp.c('o1') and account in ('subscription_revenue','ads_revenue','addon_revenue')) is null, 'T07 order money is NOT platform revenue');
select pg_temp.check((select amount from public.payment_transactions where order_id = pg_temp.c('o1') and account = 'merchant_payable') = 213, 'T07 merchant payable = 233 - 20');
select pg_temp.login('customer.test@im.local');
select public.submit_review(pg_temp.c('o1'), 5, 5, 'อร่อยมาก');
select pg_temp.expect_error(format('select public.submit_review(%L, 4, 4, null)', pg_temp.c('o1')), 'ALREADY_REVIEWED');

-- ===== TEST 08: customer cancels =====
insert into ctx select 'o8', (public.place_order(pg_temp.c('r1'), pg_temp.c('addr'), pg_temp.items1(), null, 'mock', 'key-test-08-aaaa', null, 'paid'))->>'order_id';
select public.cancel_order(pg_temp.c('o8'), 'เปลี่ยนใจ', 'customer');
select pg_temp.check((select status from public.orders where id = pg_temp.c('o8')) = 'CANCELLED', 'T08 customer cancelled before acceptance');
select pg_temp.check((select count(*) from public.refunds where order_id = pg_temp.c('o8')) = 1, 'T08 refund recorded');
insert into ctx select 'o8b', (public.place_order(pg_temp.c('r1'), pg_temp.c('addr'), pg_temp.items1(), null, 'mock', 'key-test-08-bbbb', null, 'paid'))->>'order_id';
select pg_temp.login('merchant.test@im.local'); select public.merchant_accept_order(pg_temp.c('o8b'));
select pg_temp.login('customer.test@im.local');
select pg_temp.expect_error(format('select public.cancel_order(%L, %L, %L)', pg_temp.c('o8b'), 'late', 'customer'), 'CANCEL_NOT_ALLOWED');
select pg_temp.expect_error(format('select public.cancel_order(%L, %L, %L)', pg_temp.c('o8b'), 'pretend', 'admin'), 'CANCEL_NOT_ALLOWED');

-- ===== TEST 09: restaurant cancels =====
select pg_temp.login('merchant.test@im.local');
select public.cancel_order(pg_temp.c('o8b'), 'ร้านต้องปิดกะทันหัน', 'merchant');
select pg_temp.check((select status from public.orders where id = pg_temp.c('o8b')) = 'CANCELLED', 'T09 merchant cancelled');

-- ===== TEST 10: no rider online =====
select pg_temp.login('admin.test@im.local');
select public.test_set_rider_online(user_id, false) from public.riders where is_online;
select pg_temp.check((select count(*) from public.riders where is_online) = 0, 'T10 all riders offline');
insert into ctx select 'o10', (public.test_create_order(pg_temp.uid('customer.test@im.local'), pg_temp.c('r2')))->>'order_id';
select public.test_advance_merchant(pg_temp.c('o10'), 'accept');
select public.test_advance_merchant(pg_temp.c('o10'), 'ready');
select pg_temp.check((select status from public.orders where id = pg_temp.c('o10')) = 'SEARCHING_RIDER', 'T10 order waits in SEARCHING_RIDER');
select pg_temp.check(not exists (select 1 from public.notifications where order_id = pg_temp.c('o10') and event = 'NEW_JOB'), 'T10 nobody notified when no rider online');
select pg_temp.login('rider02.test@im.local');
select pg_temp.check(not exists (select 1 from public.rider_available_jobs()), 'T10 offline rider gets no jobs');
-- rider comes online later and can take it
select public.rider_set_online(true, null, null);
select pg_temp.check(exists (select 1 from public.rider_available_jobs() where order_id = pg_temp.c('o10')), 'T10 rider coming online sees waiting job');
select pg_temp.login('admin.test@im.local');
select public.cancel_order(pg_temp.c('o10'), 'ทดสอบ: ยกเลิกโดยแอดมิน', 'admin');
select pg_temp.check(exists (select 1 from public.audit_logs where entity_id = pg_temp.c('o10')::text and action = 'order.cancel'), 'T10 admin cancel is audit-logged');

-- ===== Free-delivery coupon: rider still gets full fee =====
select pg_temp.login('customer.test@im.local');
insert into ctx select 'oc', (public.place_order(pg_temp.c('r1'), pg_temp.c('addr'), pg_temp.items1(), 'freeship1', 'mock', 'key-test-coupon-a', null, 'paid'))->>'order_id';
select pg_temp.check((select delivery_discount = rider_fee and delivery_discount_sponsor = 'merchant' from public.orders where id = pg_temp.c('oc')), 'COUPON free delivery paid by merchant');
select pg_temp.check((select total_amount from public.orders where id = pg_temp.c('oc')) = 213, 'COUPON customer pays food only');
select pg_temp.check((select rider_fee > 0 from public.orders where id = pg_temp.c('oc')), 'COUPON rider fee untouched');
-- payment failed path
select pg_temp.check((public.place_order(pg_temp.c('r1'), pg_temp.c('addr'), pg_temp.items1(), null, 'mock', 'key-test-fail-a', null, 'failed'))->>'status' = 'CANCELLED', 'MOCK failed payment -> order cancelled');
insert into ctx select 'opend', (public.place_order(pg_temp.c('r1'), pg_temp.c('addr'), pg_temp.items1(), null, 'mock', 'key-test-pend-a', null, 'pending'))->>'order_id';
select pg_temp.check((select status from public.orders where id = pg_temp.c('opend')) = 'CREATED', 'MOCK pending payment -> order waits in CREATED');
select pg_temp.login('admin.test@im.local');
select public.test_set_payment(pg_temp.c('opend'), 'paid');
select pg_temp.check((select status from public.orders where id = pg_temp.c('opend')) = 'PENDING_RESTAURANT', 'MOCK paid later -> sent to restaurant');
-- full test-center flow on the coupon order with simulated travel
select public.test_advance_merchant(pg_temp.c('oc'), 'accept');
select public.test_advance_merchant(pg_temp.c('oc'), 'ready');
select public.test_assign_rider(pg_temp.c('oc'), pg_temp.uid('rider02.test@im.local'));
select public.test_simulate_travel(pg_temp.c('oc'), 1);
select public.test_rider_pickup(pg_temp.c('oc'));
select public.test_simulate_travel(pg_temp.c('oc'), 0.5);
select public.test_complete_delivery(pg_temp.c('oc'));
select pg_temp.check((select status from public.orders where id = pg_temp.c('oc')) = 'DELIVERED', 'TEST CENTER end-to-end simulated delivery');
select pg_temp.check((select amount from public.payment_transactions where order_id = pg_temp.c('oc') and account = 'rider_payable') = (select rider_fee from public.orders where id = pg_temp.c('oc')), 'COUPON rider payable is full fee');

-- ===== TEST 12: subscription lapses =====
select public.test_expire_subscription(pg_temp.c('r2'));
select pg_temp.check((select status from public.restaurants where id = pg_temp.c('r2')) = 'temporarily_closed', 'T12 lapsed restaurant temporarily_closed');
select pg_temp.check((select count(*) from public.menu_items where restaurant_id = pg_temp.c('r2')) >= 5, 'T12 menu kept');
select pg_temp.login('customer.test@im.local');
select pg_temp.expect_error(format('select public.place_order(%L, %L, %L, null, %L, %L, null, %L)', pg_temp.c('r2'), pg_temp.c('addr'),
  jsonb_build_array(jsonb_build_object('menu_item_id', pg_temp.c('r2item'), 'quantity', 1)), 'mock', 'key-test-12-aaaa', 'paid'), 'RESTAURANT_CLOSED');
select pg_temp.check(exists (select 1 from public.restaurants where id = pg_temp.c('r2')), 'T12 restaurant still visible to customers (as closed)');
select pg_temp.login('merchant02.test@im.local');
select pg_temp.expect_error(format('select public.merchant_set_open(%L, true)', pg_temp.c('r2')), 'SUBSCRIPTION_EXPIRED');

-- ===== TEST 13: renews and reopens =====
select public.merchant_renew_subscription(pg_temp.c('r2'), 'paid', 'renew-test-13');
select pg_temp.check((select status from public.subscriptions where restaurant_id = pg_temp.c('r2')) = 'active', 'T13 subscription active');
select public.merchant_set_open(pg_temp.c('r2'), true);
select pg_temp.check((select status from public.restaurants where id = pg_temp.c('r2')) = 'open', 'T13 restaurant reopened');
select pg_temp.check((select (public.merchant_renew_subscription(pg_temp.c('r2'), 'paid', 'renew-test-13'))->>'duplicate') = 'true', 'T13 renewal idempotent');
select pg_temp.login('customer.test@im.local');
select pg_temp.check((public.place_order(pg_temp.c('r2'), pg_temp.c('addr'), jsonb_build_array(jsonb_build_object('menu_item_id', pg_temp.c('r2item'), 'quantity', 1)), null, 'mock', 'key-test-13-aaaa', null, 'paid'))->>'status' = 'PENDING_RESTAURANT', 'T13 orders flow again');
reset role;
select pg_temp.check((select amount from public.payment_transactions where account = 'subscription_revenue' and restaurant_id = pg_temp.c('r2')) = 399, 'T13 399 THB booked as (test) subscription revenue');
select pg_temp.check((select bool_and(is_test) from public.payment_transactions), 'MOCK every transaction tagged TEST');

-- ===== TEST 15: admin sees everything; others only their own =====
select pg_temp.login('admin.test@im.local');
insert into ctx values ('total_orders', (select count(*)::text from public.orders));
select pg_temp.check((select count(*) from public.orders)::text = (select v from ctx where k = 'total_orders') and (select count(*) from public.orders) >= 9, 'T15 admin sees all orders');
select pg_temp.check((public.admin_overview()->>'orders_today')::int >= 9, 'T15 admin overview counts');
select pg_temp.check((public.admin_financial_summary(now() - interval '1 day', now() + interval '1 day', true)->>'platform_revenue')::numeric = 399, 'T15 financial: platform revenue = subscriptions only');
select pg_temp.login('merchant02.test@im.local');
select pg_temp.check(not exists (select 1 from public.orders where restaurant_id = pg_temp.c('r1')), 'T15 merchant cannot see other restaurant orders');
select pg_temp.login('rider05.test@im.local');
select pg_temp.check(not exists (select 1 from public.orders), 'T15 rider sees no unassigned orders');

-- contact privacy
select pg_temp.login('customer.test@im.local');
select pg_temp.check((public.order_parties(pg_temp.c('o1'))->'rider'->>'phone') is null, 'PRIVACY rider phone hidden after delivery');
select pg_temp.check((public.order_parties(pg_temp.c('o1'))->>'customer') is null, 'PRIVACY customer gets no customer block');
select pg_temp.login('rider05.test@im.local');
select pg_temp.expect_error(format('select public.order_parties(%L)', pg_temp.c('o1')), 'FORBIDDEN');
select pg_temp.login('rider.test@im.local');
select pg_temp.check((public.rider_earnings()->>'month')::numeric > 0, 'EARNINGS rider month earnings');
select pg_temp.login('merchant.test@im.local');
select pg_temp.check((public.merchant_stats(pg_temp.c('r1'), 1)->>'completed')::int >= 2, 'MERCHANT stats completed today');
select pg_temp.login('admin.test@im.local');
select public.admin_grant_admin('customer.test@im.local', 'support', 'ทดสอบเพิ่มทีมงาน');
select pg_temp.login('customer.test@im.local');
select pg_temp.check(public.is_admin(), 'ADMIN owner can grant admin');
select pg_temp.expect_error($$select public.admin_grant_admin('rider.test@im.local', 'manager', 'x')$$, 'FORBIDDEN');
select pg_temp.login('admin.test@im.local');
select public.admin_revoke_admin(pg_temp.uid('customer.test@im.local'), 'จบการทดสอบ');
select pg_temp.login('customer.test@im.local');
select pg_temp.check(not public.is_admin(), 'ADMIN revoke works');

-- Test Control Center helpers
reset role;
insert into auth.users(email) values ('newrider@im.local');
select pg_temp.login('admin.test@im.local');
insert into ctx values ('newrest', public.test_create_restaurant(pg_temp.uid('pending.merchant@im.local'), 'ร้านจำลองใหม่', 4)::text);
select pg_temp.check((select count(*) from public.menu_items where restaurant_id = pg_temp.c('newrest')) = 4, 'TESTCENTER restaurant with 4 menu items');
select public.test_create_menu_item(pg_temp.c('newrest'), 'เมนูเพิ่ม', 55);
select public.test_make_rider(pg_temp.uid('newrider@im.local'), 'ไรเดอร์จำลองใหม่');
select pg_temp.check(exists (select 1 from public.riders where user_id = pg_temp.uid('newrider@im.local') and verification_status = 'approved'), 'TESTCENTER make rider');
select public.test_prepare_customer(pg_temp.uid('newrider@im.local'));
select pg_temp.check((public.test_create_order(pg_temp.uid('newrider@im.local'), pg_temp.c('newrest')))->>'status' = 'PENDING_RESTAURANT', 'TESTCENTER order on new restaurant');
select pg_temp.login('customer.test@im.local');
select public.report_error('CLIENT_ERROR', '{"page":"/x"}');
select pg_temp.check((select count(*) from public.restaurants_feed(13.712, 100.406, 'ข้าวผัด', null)) >= 1, 'FEED search by dish name');
select pg_temp.check(not exists (select 1 from public.restaurants_feed(13.712, 100.406, null, null) where name = 'ร้านใหม่รอตรวจ (ทดสอบ)'), 'FEED hides unapproved restaurants');
reset role;
select pg_temp.check(exists (select 1 from public.event_logs where level = 'error' and event = 'CLIENT_ERROR'), 'ERRORS client error logged');

reset role;
select 'SCENARIOS OK' as result;
