-- IM — Security / permission tests (RLS, column grants, function guards)
\set ON_ERROR_STOP 1
set client_min_messages = warning;
create function pg_temp.login(p_email text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', coalesce((select id::text from auth.users where email = p_email), ''), false);
  set role authenticated;
end $$;
create function pg_temp.expect_error(p_sql text, p_code text) returns void language plpgsql as $$
begin
  begin execute p_sql;
  exception when others then
    if p_code <> '*' and sqlerrm not like p_code || '%' then raise exception 'expected % but got: %', p_code, sqlerrm; end if;
    raise notice 'PASS blocked: % (%)', left(p_sql, 70), sqlerrm; return;
  end;
  raise exception 'SECURITY HOLE — statement succeeded: %', p_sql;
end $$;
create function pg_temp.uid(p_email text) returns uuid language sql security definer as $$ select id from auth.users where email = p_email $$;
create function pg_temp.check(p_ok boolean, p_msg text) returns void language plpgsql as $$
begin if not coalesce(p_ok, false) then raise exception 'ASSERTION FAILED: %', p_msg; end if; raise notice 'PASS %', p_msg; end $$;
set client_min_messages = notice;

-- Sign-up cannot grant admin
reset role;
select pg_temp.check(not exists (select 1 from public.user_roles r join auth.users u on u.id = r.user_id where u.email = 'hacker@im.local' and r.role = 'admin'), 'signup metadata cannot grant admin');
select pg_temp.check(exists (select 1 from public.user_roles r join auth.users u on u.id = r.user_id where u.email = 'hacker@im.local' and r.role = 'rider' and r.status = 'pending'), 'signup rider request is pending');

select pg_temp.login('hacker@im.local');
select pg_temp.expect_error($$insert into public.user_roles(user_id, role, status) values (auth.uid(), 'admin', 'active')$$, '*');
select pg_temp.expect_error($$insert into public.admin_users(user_id) values (auth.uid())$$, '*');
select pg_temp.expect_error($$select public.request_role('admin')$$, 'ROLE_NOT_REQUESTABLE');
select pg_temp.expect_error($$select public.switch_active_role('admin')$$, 'ROLE_NOT_GRANTED');
select pg_temp.expect_error($$select public.switch_active_role('rider')$$, '*') where false;  -- pending rider may switch to see onboarding
select pg_temp.check(not public.is_admin(), 'hacker is not admin');
select pg_temp.expect_error($$update public.profiles set active_role = 'admin' where id = auth.uid()$$, '*');
-- direct order writes are impossible
select pg_temp.expect_error($$insert into public.orders(order_no, customer_id, restaurant_id, idempotency_key, delivery_address, delivery_lat, delivery_lng, pickup_lat, pickup_lng, distance_km, food_subtotal, rider_fee, delivery_fee, total_amount)
  select 'X', auth.uid(), id, 'x', '{}', 0,0,0,0,0, 0,0,0, 0 from public.restaurants limit 1$$, '*');
select pg_temp.expect_error($$update public.orders set status = 'DELIVERED'$$, '*');
select pg_temp.expect_error($$select public._place_order(auth.uid(), null, null, '[]', null, 'mock', 'xxxxxxxxxx', null, 'paid')$$, '*');
select pg_temp.expect_error($$select public._claim_job(null, auth.uid(), false)$$, '*');
select pg_temp.expect_error($$select public._set_order_status(null, 'DELIVERED', 'admin', null)$$, '*');
-- no cross-user data
select pg_temp.check(not exists (select 1 from public.orders), 'hacker sees no orders');
select pg_temp.check(not exists (select 1 from public.customer_addresses), 'hacker sees no addresses');
select pg_temp.check(not exists (select 1 from public.order_secrets), 'hacker sees no OTPs');
select pg_temp.check(not exists (select 1 from public.payment_transactions), 'hacker sees no ledger');
select pg_temp.check(not exists (select 1 from public.audit_logs), 'hacker sees no audit logs');
select pg_temp.check(not exists (select 1 from public.restaurant_documents), 'hacker sees no documents');
select pg_temp.check(not exists (select 1 from public.profiles where id <> auth.uid()), 'hacker sees no other profiles');
select pg_temp.check(not exists (select 1 from public.system_settings where not is_public), 'hacker sees no private settings');
-- admin / test functions refuse
select pg_temp.expect_error($$select public.admin_update_setting('rider_min_fee', '1', 'x')$$, 'FORBIDDEN');
select pg_temp.expect_error($$select public.admin_review_restaurant((select id from public.restaurants limit 1), 'approved', null)$$, 'FORBIDDEN');
select pg_temp.expect_error($$select public.test_reset_data()$$, 'FORBIDDEN');
select pg_temp.expect_error($$select public.admin_overview()$$, 'FORBIDDEN');
select pg_temp.expect_error($$select public.seed_test_data()$$, '*');
select pg_temp.expect_error($$select public.test_make_rider(auth.uid())$$, 'FORBIDDEN');
select pg_temp.expect_error($$select public.test_create_restaurant(auth.uid(), 'x')$$, 'FORBIDDEN');
select pg_temp.expect_error($$update public.system_settings set value = '0'$$, '*');

-- merchant cannot change its own verification/status/subscription or another shop
select pg_temp.login('merchant.test@im.local');
select pg_temp.expect_error($$update public.restaurants set verification_status = 'approved' where owner_id = auth.uid()$$, '*');
select pg_temp.expect_error($$update public.restaurants set status = 'open' where owner_id = auth.uid()$$, '*');
select pg_temp.expect_error($$update public.subscriptions set status = 'active'$$, '*');
update public.restaurants set description = 'อัปเดตโดยเจ้าของ' where owner_id = auth.uid();
select pg_temp.check((select description from public.restaurants where owner_id = auth.uid()) = 'อัปเดตโดยเจ้าของ', 'owner may edit descriptive fields');
update public.restaurants set description = 'hijack' where owner_id <> auth.uid();
reset role;
select pg_temp.check(not exists (select 1 from public.restaurants where description = 'hijack'), 'owner cannot edit other restaurants');
select pg_temp.login('merchant.test@im.local');
update public.menu_items set price = 1 where restaurant_id <> (select id from public.restaurants where owner_id = auth.uid() limit 1);
reset role;
select pg_temp.check(not exists (select 1 from public.menu_items where price = 1), 'merchant cannot edit other menus');
select pg_temp.login('merchant.test@im.local');
select pg_temp.check(not exists (select 1 from public.order_secrets), 'merchant cannot read OTP');
select pg_temp.expect_error($$update public.menu_items set sold_count = 9999$$, '*');
select pg_temp.expect_error($$insert into public.menu_items(restaurant_id, name, price, sold_count) select id, 'x', 1, 999 from public.restaurants where owner_id = auth.uid()$$, '*');

-- staff permissions
select public.merchant_add_staff((select id from public.restaurants where owner_id = auth.uid()), 'pending.rider@im.local', array['view_orders']);
select pg_temp.login('pending.rider@im.local');
select pg_temp.check(exists (select 1 from public.orders), 'staff with view_orders sees shop orders');
select pg_temp.expect_error(format('select public.merchant_accept_order(%L)', (select id from public.orders where status = 'PENDING_RESTAURANT' limit 1)), 'FORBIDDEN');
select pg_temp.expect_error($$insert into public.menu_items(restaurant_id, name, price) select id, 'x', 1 from public.restaurants where name = 'ครัวบ้านสวน'$$, '*');
-- pending rider cannot go online
select pg_temp.expect_error($$select public.rider_set_online(true)$$, 'RIDER_NOT_APPROVED');

-- rider cannot see customer docs, other riders, or set others online
select pg_temp.login('rider.test@im.local');
select pg_temp.check((select count(*) from public.riders) = 1, 'rider sees only own rider row');
select pg_temp.expect_error($$update public.riders set verification_status = 'approved'$$, '*');
select pg_temp.expect_error($$update public.riders set is_online = true$$, '*');

-- rate limiting
select pg_temp.login('customer.test@im.local');
select pg_temp.expect_error($$select public.create_support_ticket('customer','other','s1','b') from generate_series(1, 6)$$, 'RATE_LIMITED');

-- storage policies (documents private by owner folder)
reset role;
select pg_temp.check((select public from storage.buckets where id = 'documents') = false, 'documents bucket is private');

-- production lock: test functions refuse when environment=production
update public.system_settings set value = '"production"' where key = 'environment';
select pg_temp.login('admin.test@im.local');
select pg_temp.expect_error($$select public.test_reset_data()$$, 'TEST_MODE_ONLY');
select pg_temp.expect_error($$select public.admin_update_setting('environment', '"test"', 'x')$$, 'SETTING_LOCKED');
reset role;
update public.system_settings set value = '"test"' where key = 'environment';
select pg_temp.login('admin.test@im.local');
select pg_temp.check((public.test_reset_data()->>'orders_removed')::int > 0, 'test reset works in test env');
reset role;
select 'SECURITY OK' as result;
