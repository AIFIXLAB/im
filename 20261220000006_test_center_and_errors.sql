-- =====================================================================
-- IM — 0006 Test Control Center helpers + error reporting
-- Every test_* function refuses to run unless environment is test/development.
-- =====================================================================

-- Client/server error reporting into event_logs (rate limited, no PII expected)
create or replace function public.report_error(p_event text, p_payload jsonb default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  perform public.rate_limit('report_error', 30, 60);
  insert into public.event_logs(level, event, actor_id, payload) values ('error', left(p_event, 120), auth.uid(), p_payload);
end $$;

-- Turn an existing (test) account into an approved, online-capable rider near the zone centre
create or replace function public.test_make_rider(p_user uuid, p_name text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare z public.service_zones;
begin
  perform public._require_test_admin();
  select * into z from public.service_zones where is_active order by created_at limit 1;
  insert into public.user_roles(user_id, role, status) values (p_user, 'rider', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.riders(user_id, zone_id, full_name, phone, vehicle, license_plate, verification_status, submitted_at, verified_at, is_test)
  values (p_user, z.id, coalesce(p_name, 'ไรเดอร์จำลอง'), '0900000000', 'motorcycle', 'TEST-' || left(p_user::text, 4), 'approved', now(), now(), true)
  on conflict (user_id) do update set verification_status = 'approved', is_suspended = false, is_test = true;
  insert into public.rider_locations(rider_id, lat, lng, is_simulated)
  values (p_user, coalesce(z.center_lat, 13.712) + (random() - 0.5) * 0.02, coalesce(z.center_lng, 100.406) + (random() - 0.5) * 0.02, true)
  on conflict (rider_id) do nothing;
  perform public.log_event('TEST_RIDER_CREATED', null, jsonb_build_object('rider_id', p_user));
end $$;

-- Approved restaurant with a trial subscription, all-day hours and N sample dishes
create or replace function public.test_create_restaurant(p_owner uuid, p_name text, p_items int default 5) returns uuid
language plpgsql security definer set search_path = '' as $$
declare z public.service_zones; v_id uuid; v_cat uuid; d int; i int;
  names text[] := array['ข้าวผัดหมู','ผัดกะเพราไก่','ก๋วยเตี๋ยวต้มยำ','ข้าวมันไก่','ส้มตำไทย','ชาไทยเย็น','ข้าวหมูกรอบ','ราดหน้า','ผัดซีอิ๊ว','เกี๊ยวน้ำ'];
  imgs text[] := array['fried-rice','bento','noodles','rice','thai-salad','bubble-tea','fried-chicken','noodle-bowl','noodles','dim-sum'];
begin
  perform public._require_test_admin();
  if coalesce(trim(p_name), '') = '' then raise exception 'VALIDATION_FAILED'; end if;
  select * into z from public.service_zones where is_active order by created_at limit 1;
  insert into public.user_roles(user_id, role, status) values (p_owner, 'merchant', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.restaurants(owner_id, zone_id, name, owner_name, description, phone, address_line, lat, lng, cover_url,
    verification_status, submitted_at, verified_at, status, is_accepting_orders, is_test,
    category_ids)
  values (p_owner, z.id, p_name, 'ร้านจำลอง', 'สร้างจาก Test Control Center', '020000000', 'ร้านจำลอง บางแค',
    coalesce(z.center_lat, 13.712) + (random() - 0.5) * 0.02, coalesce(z.center_lng, 100.406) + (random() - 0.5) * 0.02,
    '/assets/food/fried-rice.webp', 'approved', now(), now(), 'open', true, true,
    array(select id from public.food_categories where slug in ('made-to-order','thai')))
  returning id into v_id;
  insert into public.subscriptions(restaurant_id, status, monthly_fee, trial_start, trial_end)
  values (v_id, 'trial', coalesce(public.setting_num('merchant_monthly_fee'), 0), now(), now() + make_interval(days => coalesce(public.setting_num('merchant_trial_days'), 30)::int));
  for d in 0..6 loop insert into public.restaurant_hours(restaurant_id, day_of_week, open_time, close_time) values (v_id, d, '00:00', '23:59'); end loop;
  insert into public.menu_categories(restaurant_id, name, sort_order) values (v_id, 'เมนูหลัก', 1) returning id into v_cat;
  for i in 1..least(greatest(p_items, 1), 10) loop
    insert into public.menu_items(restaurant_id, category_id, name, price, image_url, sort_order)
    values (v_id, v_cat, names[i], 40 + (i * 10), '/assets/food/' || imgs[i] || '.webp', i);
  end loop;
  perform public.log_event('TEST_RESTAURANT_CREATED', null, jsonb_build_object('restaurant_id', v_id));
  return v_id;
end $$;

create or replace function public.test_create_menu_item(p_restaurant uuid, p_name text, p_price numeric) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public._require_test_admin();
  if coalesce(trim(p_name), '') = '' or p_price < 0 then raise exception 'VALIDATION_FAILED'; end if;
  insert into public.menu_items(restaurant_id, name, price, image_url) values (p_restaurant, p_name, p_price, '/assets/food/bento.webp') returning id into v_id;
  perform public.log_event('TEST_MENU_CREATED', null, jsonb_build_object('menu_item_id', v_id));
  return v_id;
end $$;

-- Give a fresh test customer a default address near the zone centre
create or replace function public.test_prepare_customer(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare z public.service_zones;
begin
  perform public._require_test_admin();
  select * into z from public.service_zones where is_active order by created_at limit 1;
  if not exists (select 1 from public.customer_addresses where user_id = p_user) then
    insert into public.customer_addresses(user_id, label, address_line, lat, lng, is_default, contact_name)
    values (p_user, 'home', 'ที่อยู่จำลอง บางแค', coalesce(z.center_lat, 13.712) + 0.004, coalesce(z.center_lng, 100.406) + 0.004, true, 'ลูกค้าจำลอง');
  end if;
end $$;
