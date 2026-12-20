-- =====================================================================
-- IM — Seed data for TEST / DEVELOPMENT ONLY. Never run on production.
--
-- 1) Create the auth accounts first:   npm run seed:users
--    (reads TEST_USER_PASSWORD from the environment; no passwords in source)
-- 2) Then run this file (supabase db reset runs it automatically, after which
--    re-run `npm run seed:users` — it calls public.seed_test_data() at the end).
-- =====================================================================

-- Test environment switches (production keeps environment=production, mock payment off)
update public.system_settings set value = '"test"' where key = 'environment';
update public.system_settings set value = 'true' where key = 'allow_mock_payment';
-- TEST-ONLY placeholder values so orders can flow. Real values await business approval.
update public.system_settings set value = '25', description = description || ' [ค่าทดสอบชั่วคราว]' where key = 'rider_min_fee' and value is null;
update public.system_settings set value = '8', description = description || ' [ค่าทดสอบชั่วคราว]' where key = 'max_delivery_km' and value is null;

create or replace function public.seed_test_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_zone uuid; v_owner uuid; v_rest uuid; v_cat uuid; v_item uuid; v_opt uuid; v_uid uuid; i int; d int;
  v_customer uuid; v_admin uuid; v_rider uuid;
begin
  if not public.is_test_mode() then raise exception 'TEST_MODE_ONLY'; end if;
  if auth.uid() is not null and not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select id into v_customer from public.profiles where email = 'customer.test@im.local';
  select id into v_admin from public.profiles where email = 'admin.test@im.local';
  if v_customer is null or v_admin is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  if exists (select 1 from public.restaurants where is_test) then return jsonb_build_object('skipped', 'already seeded'); end if;

  -- admin
  insert into public.user_roles(user_id, role, status) values (v_admin, 'admin', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.admin_users(user_id, admin_level) values (v_admin, 'owner') on conflict do nothing;
  update public.profiles set full_name = 'ผู้ดูแลระบบ IM (ทดสอบ)', active_role = 'admin' where id = v_admin;

  -- zone (TEST centre — admin must confirm the real centre before going live)
  insert into public.service_zones(name, center_lat, center_lng, radius_km, max_delivery_km, is_active)
  values ('บางแค กรุงเทพฯ (ทดสอบ)', 13.712000, 100.406000, 5, null, true) returning id into v_zone;

  -- customer addresses
  update public.profiles set full_name = 'ลูกค้าทดสอบ', phone = '0800000001' where id = v_customer;
  insert into public.customer_addresses(user_id, label, address_line, details, lat, lng, contact_name, contact_phone, is_default) values
    (v_customer, 'home', 'บ้าน ซอยเพชรเกษม 63 แขวงบางแค', 'บ้านเลขที่ 99 ประตูสีฟ้า', 13.718000, 100.414000, 'ลูกค้าทดสอบ', '0800000001', true),
    (v_customer, 'work', 'ที่ทำงาน ถนนกาญจนาภิเษก บางแค', 'ตึก A ชั้น 3', 13.702000, 100.400000, 'ลูกค้าทดสอบ', '0800000001', false);


  -- restaurant 1
  select id into v_owner from public.profiles where email = 'merchant.test@im.local';
  if v_owner is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  insert into public.user_roles(user_id, role, status) values (v_owner, 'merchant', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.restaurants(owner_id, zone_id, name, owner_name, description, phone, email, address_line, lat, lng, category_ids,
    cover_url, verification_status, submitted_at, verified_at, status, is_accepting_orders, is_test, rating_avg, rating_count)
  values (v_owner, v_zone, 'ครัวบ้านสวน', 'เจ้าของร้านทดสอบ 1', 'อาหารตามสั่งรสมือแม่ ผัดกะเพรา ข้าวผัด', '020000001', 'merchant.test@im.local', 'ร้านทดสอบ 1 เขตบางแค กรุงเทพฯ',
    13.716000, 100.409000, array(select id from public.food_categories where slug in ('made-to-order','thai')), '/assets/food/fried-rice.webp', 'approved', now(), now(), 'open', true, true, 0, 0)
  returning id into v_rest;
  insert into public.subscriptions(restaurant_id, status, monthly_fee, trial_start, trial_end)
    values (v_rest, 'trial', 399, now(), now() + interval '30 days');
  for d in 0..6 loop
    insert into public.restaurant_hours(restaurant_id, day_of_week, open_time, close_time) values (v_rest, d, '00:00', '23:59');
  end loop;
  insert into public.menu_categories(restaurant_id, name, sort_order) values (v_rest, 'เมนูแนะนำ', 1) returning id into v_cat;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ข้าวผัดกุ้ง', 'ข้าวผัดกุ้ง สูตรประจำร้าน', 69, '/assets/food/fried-rice.webp', 0) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ขนาด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ธรรมดา', 0, 1), (v_opt, 'พิเศษ', 15, 2);
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'เพิ่มเติม', false, 0, 3, 2) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'เพิ่มไข่ดาว', 10, 1), (v_opt, 'เพิ่มเนื้อ', 20, 2), (v_opt, 'เพิ่มชีส', 15, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ผัดกะเพราหมูสับไข่ดาว', 'ผัดกะเพราหมูสับไข่ดาว สูตรประจำร้าน', 59, '/assets/food/bento.webp', 1) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ระดับความเผ็ด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ไม่เผ็ด', 0, 1), (v_opt, 'เผ็ดน้อย', 0, 2), (v_opt, 'เผ็ดมาก', 0, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ข้าวไข่เจียวหมูสับ', 'ข้าวไข่เจียวหมูสับ สูตรประจำร้าน', 45, '/assets/food/rice.webp', 2) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ผัดซีอิ๊วหมู', 'ผัดซีอิ๊วหมู สูตรประจำร้าน', 55, '/assets/food/noodles.webp', 3) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ต้มยำกุ้งน้ำข้น', 'ต้มยำกุ้งน้ำข้น สูตรประจำร้าน', 89, '/assets/food/thai-salad.webp', 4) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ชาไทยเย็น', 'ชาไทยเย็น สูตรประจำร้าน', 35, '/assets/food/bubble-tea.webp', 5) returning id into v_item;
  insert into public.promotions(restaurant_id, kind, title, description, discount_type, discount_value, min_order_amount)
    values (v_rest, 'order_discount', 'ลด 20 บาท เมื่อสั่งครบ 200', 'โปรโมชั่นร้าน (ทดสอบ)', 'fixed', 20, 200);
  insert into public.coupons(code, restaurant_id, sponsor, coupon_type, value, budget_total, usage_limit, per_user_limit)
    values ('FREESHIP1', v_rest, 'merchant', 'free_delivery', 0, 1000, 100, 5);
  insert into public.promotions(restaurant_id, kind, title, description, is_sponsored, approval_status, sponsored_fee)
    values (v_rest, 'sponsored_listing', 'ร้านแนะนำบางแค', 'พื้นที่สนับสนุน (ทดสอบ)', true, 'approved', 0);

  -- restaurant 2
  select id into v_owner from public.profiles where email = 'merchant02.test@im.local';
  if v_owner is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  insert into public.user_roles(user_id, role, status) values (v_owner, 'merchant', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.restaurants(owner_id, zone_id, name, owner_name, description, phone, email, address_line, lat, lng, category_ids,
    cover_url, verification_status, submitted_at, verified_at, status, is_accepting_orders, is_test, rating_avg, rating_count)
  values (v_owner, v_zone, 'ก๋วยเตี๋ยวเรือบางแค', 'เจ้าของร้านทดสอบ 2', 'ก๋วยเตี๋ยวเรือน้ำตก หมู เนื้อ', '020000002', 'merchant02.test@im.local', 'ร้านทดสอบ 2 เขตบางแค กรุงเทพฯ',
    13.706000, 100.408000, array(select id from public.food_categories where slug in ('noodles')), '/assets/food/noodles.webp', 'approved', now(), now(), 'open', true, true, 0, 0)
  returning id into v_rest;
  insert into public.subscriptions(restaurant_id, status, monthly_fee, trial_start, trial_end)
    values (v_rest, 'trial', 399, now(), now() + interval '30 days');
  for d in 0..6 loop
    insert into public.restaurant_hours(restaurant_id, day_of_week, open_time, close_time) values (v_rest, d, '00:00', '23:59');
  end loop;
  insert into public.menu_categories(restaurant_id, name, sort_order) values (v_rest, 'เมนูแนะนำ', 1) returning id into v_cat;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ก๋วยเตี๋ยวเรือหมู', 'ก๋วยเตี๋ยวเรือหมู สูตรประจำร้าน', 45, '/assets/food/noodles.webp', 0) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ขนาด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ธรรมดา', 0, 1), (v_opt, 'พิเศษ', 15, 2);
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'เพิ่มเติม', false, 0, 3, 2) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'เพิ่มไข่ดาว', 10, 1), (v_opt, 'เพิ่มเนื้อ', 20, 2), (v_opt, 'เพิ่มชีส', 15, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ก๋วยเตี๋ยวเรือเนื้อ', 'ก๋วยเตี๋ยวเรือเนื้อ สูตรประจำร้าน', 55, '/assets/food/noodles.webp', 1) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ระดับความเผ็ด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ไม่เผ็ด', 0, 1), (v_opt, 'เผ็ดน้อย', 0, 2), (v_opt, 'เผ็ดมาก', 0, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'เกาเหลาหมู', 'เกาเหลาหมู สูตรประจำร้าน', 50, '/assets/food/noodles.webp', 2) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'หมูกรอบ', 'หมูกรอบ สูตรประจำร้าน', 40, '/assets/food/fried-chicken.webp', 3) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'น้ำกระเจี๊ยบ', 'น้ำกระเจี๊ยบ สูตรประจำร้าน', 20, '/assets/food/bubble-tea.webp', 4) returning id into v_item;

  -- restaurant 3
  select id into v_owner from public.profiles where email = 'merchant03.test@im.local';
  if v_owner is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  insert into public.user_roles(user_id, role, status) values (v_owner, 'merchant', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.restaurants(owner_id, zone_id, name, owner_name, description, phone, email, address_line, lat, lng, category_ids,
    cover_url, verification_status, submitted_at, verified_at, status, is_accepting_orders, is_test, rating_avg, rating_count)
  values (v_owner, v_zone, 'ข้าวมันไก่เจ๊หมวย', 'เจ้าของร้านทดสอบ 3', 'ข้าวมันไก่ต้ม ไก่ทอด ซุปฟัก', '020000003', 'merchant03.test@im.local', 'ร้านทดสอบ 3 เขตบางแค กรุงเทพฯ',
    13.714000, 100.399000, array(select id from public.food_categories where slug in ('rice','chinese')), '/assets/food/rice.webp', 'approved', now(), now(), 'open', true, true, 0, 0)
  returning id into v_rest;
  insert into public.subscriptions(restaurant_id, status, monthly_fee, trial_start, trial_end)
    values (v_rest, 'trial', 399, now(), now() + interval '30 days');
  for d in 0..6 loop
    insert into public.restaurant_hours(restaurant_id, day_of_week, open_time, close_time) values (v_rest, d, '00:00', '23:59');
  end loop;
  insert into public.menu_categories(restaurant_id, name, sort_order) values (v_rest, 'เมนูแนะนำ', 1) returning id into v_cat;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ข้าวมันไก่ต้ม', 'ข้าวมันไก่ต้ม สูตรประจำร้าน', 50, '/assets/food/rice.webp', 0) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ขนาด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ธรรมดา', 0, 1), (v_opt, 'พิเศษ', 15, 2);
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'เพิ่มเติม', false, 0, 3, 2) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'เพิ่มไข่ดาว', 10, 1), (v_opt, 'เพิ่มเนื้อ', 20, 2), (v_opt, 'เพิ่มชีส', 15, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ข้าวมันไก่ทอด', 'ข้าวมันไก่ทอด สูตรประจำร้าน', 55, '/assets/food/fried-chicken.webp', 1) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ระดับความเผ็ด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ไม่เผ็ด', 0, 1), (v_opt, 'เผ็ดน้อย', 0, 2), (v_opt, 'เผ็ดมาก', 0, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ข้าวมันไก่รวม', 'ข้าวมันไก่รวม สูตรประจำร้าน', 65, '/assets/food/rice.webp', 2) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ซุปฟัก', 'ซุปฟัก สูตรประจำร้าน', 20, '/assets/food/noodles.webp', 3) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'เครื่องในไก่', 'เครื่องในไก่ สูตรประจำร้าน', 30, '/assets/food/rice.webp', 4) returning id into v_item;

  -- restaurant 4
  select id into v_owner from public.profiles where email = 'merchant04.test@im.local';
  if v_owner is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  insert into public.user_roles(user_id, role, status) values (v_owner, 'merchant', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.restaurants(owner_id, zone_id, name, owner_name, description, phone, email, address_line, lat, lng, category_ids,
    cover_url, verification_status, submitted_at, verified_at, status, is_accepting_orders, is_test, rating_avg, rating_count)
  values (v_owner, v_zone, 'ส้มตำแซ่บนัว', 'เจ้าของร้านทดสอบ 4', 'ส้มตำ ไก่ย่าง ลาบ น้ำตก', '020000004', 'merchant04.test@im.local', 'ร้านทดสอบ 4 เขตบางแค กรุงเทพฯ',
    13.703000, 100.402000, array(select id from public.food_categories where slug in ('isan','thai')), '/assets/food/thai-salad.webp', 'approved', now(), now(), 'open', true, true, 0, 0)
  returning id into v_rest;
  insert into public.subscriptions(restaurant_id, status, monthly_fee, trial_start, trial_end)
    values (v_rest, 'trial', 399, now(), now() + interval '30 days');
  for d in 0..6 loop
    insert into public.restaurant_hours(restaurant_id, day_of_week, open_time, close_time) values (v_rest, d, '00:00', '23:59');
  end loop;
  insert into public.menu_categories(restaurant_id, name, sort_order) values (v_rest, 'เมนูแนะนำ', 1) returning id into v_cat;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ส้มตำไทย', 'ส้มตำไทย สูตรประจำร้าน', 45, '/assets/food/thai-salad.webp', 0) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ขนาด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ธรรมดา', 0, 1), (v_opt, 'พิเศษ', 15, 2);
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'เพิ่มเติม', false, 0, 3, 2) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'เพิ่มไข่ดาว', 10, 1), (v_opt, 'เพิ่มเนื้อ', 20, 2), (v_opt, 'เพิ่มชีส', 15, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ส้มตำปูปลาร้า', 'ส้มตำปูปลาร้า สูตรประจำร้าน', 50, '/assets/food/thai-salad.webp', 1) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ระดับความเผ็ด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ไม่เผ็ด', 0, 1), (v_opt, 'เผ็ดน้อย', 0, 2), (v_opt, 'เผ็ดมาก', 0, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ไก่ย่างครึ่งตัว', 'ไก่ย่างครึ่งตัว สูตรประจำร้าน', 90, '/assets/food/fried-chicken.webp', 2) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ลาบหมู', 'ลาบหมู สูตรประจำร้าน', 70, '/assets/food/thai-salad.webp', 3) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ข้าวเหนียว', 'ข้าวเหนียว สูตรประจำร้าน', 10, '/assets/food/rice.webp', 4) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'คอหมูย่าง', 'คอหมูย่าง สูตรประจำร้าน', 80, '/assets/food/bento.webp', 5) returning id into v_item;

  -- restaurant 5
  select id into v_owner from public.profiles where email = 'merchant05.test@im.local';
  if v_owner is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  insert into public.user_roles(user_id, role, status) values (v_owner, 'merchant', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.restaurants(owner_id, zone_id, name, owner_name, description, phone, email, address_line, lat, lng, category_ids,
    cover_url, verification_status, submitted_at, verified_at, status, is_accepting_orders, is_test, rating_avg, rating_count)
  values (v_owner, v_zone, 'ซูชิบางแค', 'เจ้าของร้านทดสอบ 5', 'ซูชิ ข้าวหน้าแซลมอน ราเมง', '020000005', 'merchant05.test@im.local', 'ร้านทดสอบ 5 เขตบางแค กรุงเทพฯ',
    13.722000, 100.412000, array(select id from public.food_categories where slug in ('japanese')), '/assets/food/sushi.webp', 'approved', now(), now(), 'open', true, true, 0, 0)
  returning id into v_rest;
  insert into public.subscriptions(restaurant_id, status, monthly_fee, trial_start, trial_end)
    values (v_rest, 'trial', 399, now(), now() + interval '30 days');
  for d in 0..6 loop
    insert into public.restaurant_hours(restaurant_id, day_of_week, open_time, close_time) values (v_rest, d, '00:00', '23:59');
  end loop;
  insert into public.menu_categories(restaurant_id, name, sort_order) values (v_rest, 'เมนูแนะนำ', 1) returning id into v_cat;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ซูชิแซลมอน 6 ชิ้น', 'ซูชิแซลมอน 6 ชิ้น สูตรประจำร้าน', 120, '/assets/food/sushi.webp', 0) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ขนาด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ธรรมดา', 0, 1), (v_opt, 'พิเศษ', 15, 2);
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'เพิ่มเติม', false, 0, 3, 2) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'เพิ่มไข่ดาว', 10, 1), (v_opt, 'เพิ่มเนื้อ', 20, 2), (v_opt, 'เพิ่มชีส', 15, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ข้าวหน้าแซลมอน', 'ข้าวหน้าแซลมอน สูตรประจำร้าน', 159, '/assets/food/bento.webp', 1) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ระดับความเผ็ด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ไม่เผ็ด', 0, 1), (v_opt, 'เผ็ดน้อย', 0, 2), (v_opt, 'เผ็ดมาก', 0, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ราเมงทงคตสึ', 'ราเมงทงคตสึ สูตรประจำร้าน', 149, '/assets/food/noodles.webp', 2) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'เกี๊ยวซ่า', 'เกี๊ยวซ่า สูตรประจำร้าน', 69, '/assets/food/dim-sum.webp', 3) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ชาเขียวเย็น', 'ชาเขียวเย็น สูตรประจำร้าน', 45, '/assets/food/bubble-tea.webp', 4) returning id into v_item;
  insert into public.promotions(restaurant_id, kind, title, discount_type, discount_value, menu_item_ids)
    values (v_rest, 'menu_discount', 'ซูชิลด 10%', 'percent', 10, array[(select id from public.menu_items where restaurant_id = v_rest order by sort_order limit 1)]);

  -- restaurant 6
  select id into v_owner from public.profiles where email = 'merchant06.test@im.local';
  if v_owner is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  insert into public.user_roles(user_id, role, status) values (v_owner, 'merchant', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.restaurants(owner_id, zone_id, name, owner_name, description, phone, email, address_line, lat, lng, category_ids,
    cover_url, verification_status, submitted_at, verified_at, status, is_accepting_orders, is_test, rating_avg, rating_count)
  values (v_owner, v_zone, 'โซลไก่ทอดเกาหลี', 'เจ้าของร้านทดสอบ 6', 'ไก่ทอดเกาหลี ต็อกบกกี', '020000006', 'merchant06.test@im.local', 'ร้านทดสอบ 6 เขตบางแค กรุงเทพฯ',
    13.719000, 100.396000, array(select id from public.food_categories where slug in ('korean')), '/assets/food/fried-chicken.webp', 'approved', now(), now(), 'open', true, true, 0, 0)
  returning id into v_rest;
  insert into public.subscriptions(restaurant_id, status, monthly_fee, trial_start, trial_end)
    values (v_rest, 'trial', 399, now(), now() + interval '30 days');
  for d in 0..6 loop
    insert into public.restaurant_hours(restaurant_id, day_of_week, open_time, close_time) values (v_rest, d, '00:00', '23:59');
  end loop;
  insert into public.menu_categories(restaurant_id, name, sort_order) values (v_rest, 'เมนูแนะนำ', 1) returning id into v_cat;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ไก่ทอดซอสเกาหลี', 'ไก่ทอดซอสเกาหลี สูตรประจำร้าน', 149, '/assets/food/fried-chicken.webp', 0) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ขนาด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ธรรมดา', 0, 1), (v_opt, 'พิเศษ', 15, 2);
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'เพิ่มเติม', false, 0, 3, 2) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'เพิ่มไข่ดาว', 10, 1), (v_opt, 'เพิ่มเนื้อ', 20, 2), (v_opt, 'เพิ่มชีส', 15, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ไก่ทอดกระเทียม', 'ไก่ทอดกระเทียม สูตรประจำร้าน', 149, '/assets/food/fried-chicken.webp', 1) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ระดับความเผ็ด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ไม่เผ็ด', 0, 1), (v_opt, 'เผ็ดน้อย', 0, 2), (v_opt, 'เผ็ดมาก', 0, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ต็อกบกกี', 'ต็อกบกกี สูตรประจำร้าน', 99, '/assets/food/noodles.webp', 2) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ข้าวยำบิบิมบับ', 'ข้าวยำบิบิมบับ สูตรประจำร้าน', 129, '/assets/food/bento.webp', 3) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'โซดาบ๊วย', 'โซดาบ๊วย สูตรประจำร้าน', 39, '/assets/food/bubble-tea.webp', 4) returning id into v_item;

  -- restaurant 7
  select id into v_owner from public.profiles where email = 'merchant07.test@im.local';
  if v_owner is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  insert into public.user_roles(user_id, role, status) values (v_owner, 'merchant', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.restaurants(owner_id, zone_id, name, owner_name, description, phone, email, address_line, lat, lng, category_ids,
    cover_url, verification_status, submitted_at, verified_at, status, is_accepting_orders, is_test, rating_avg, rating_count)
  values (v_owner, v_zone, 'ติ่มซำเยาวราช', 'เจ้าของร้านทดสอบ 7', 'ติ่มซำ บะหมี่หมูแดง', '020000007', 'merchant07.test@im.local', 'ร้านทดสอบ 7 เขตบางแค กรุงเทพฯ',
    13.709000, 100.417000, array(select id from public.food_categories where slug in ('chinese')), '/assets/food/dim-sum.webp', 'approved', now(), now(), 'open', true, true, 0, 0)
  returning id into v_rest;
  insert into public.subscriptions(restaurant_id, status, monthly_fee, trial_start, trial_end)
    values (v_rest, 'trial', 399, now(), now() + interval '30 days');
  for d in 0..6 loop
    insert into public.restaurant_hours(restaurant_id, day_of_week, open_time, close_time) values (v_rest, d, '00:00', '23:59');
  end loop;
  insert into public.menu_categories(restaurant_id, name, sort_order) values (v_rest, 'เมนูแนะนำ', 1) returning id into v_cat;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ฮะเก๋า', 'ฮะเก๋า สูตรประจำร้าน', 45, '/assets/food/dim-sum.webp', 0) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ขนาด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ธรรมดา', 0, 1), (v_opt, 'พิเศษ', 15, 2);
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'เพิ่มเติม', false, 0, 3, 2) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'เพิ่มไข่ดาว', 10, 1), (v_opt, 'เพิ่มเนื้อ', 20, 2), (v_opt, 'เพิ่มชีส', 15, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ขนมจีบกุ้ง', 'ขนมจีบกุ้ง สูตรประจำร้าน', 45, '/assets/food/dim-sum.webp', 1) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ระดับความเผ็ด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ไม่เผ็ด', 0, 1), (v_opt, 'เผ็ดน้อย', 0, 2), (v_opt, 'เผ็ดมาก', 0, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ซาลาเปาหมูแดง', 'ซาลาเปาหมูแดง สูตรประจำร้าน', 30, '/assets/food/dim-sum.webp', 2) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'บะหมี่หมูแดง', 'บะหมี่หมูแดง สูตรประจำร้าน', 60, '/assets/food/noodles.webp', 3) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ข้าวหมูแดง', 'ข้าวหมูแดง สูตรประจำร้าน', 55, '/assets/food/rice.webp', 4) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'น้ำเก๊กฮวย', 'น้ำเก๊กฮวย สูตรประจำร้าน', 25, '/assets/food/bubble-tea.webp', 5) returning id into v_item;

  -- restaurant 8
  select id into v_owner from public.profiles where email = 'merchant08.test@im.local';
  if v_owner is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  insert into public.user_roles(user_id, role, status) values (v_owner, 'merchant', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.restaurants(owner_id, zone_id, name, owner_name, description, phone, email, address_line, lat, lng, category_ids,
    cover_url, verification_status, submitted_at, verified_at, status, is_accepting_orders, is_test, rating_avg, rating_count)
  values (v_owner, v_zone, 'เบอร์เกอร์บ้านๆ', 'เจ้าของร้านทดสอบ 8', 'เบอร์เกอร์ สเต๊ก เฟรนช์ฟรายส์', '020000008', 'merchant08.test@im.local', 'ร้านทดสอบ 8 เขตบางแค กรุงเทพฯ',
    13.724000, 100.404000, array(select id from public.food_categories where slug in ('western')), '/assets/food/burger.webp', 'approved', now(), now(), 'open', true, true, 0, 0)
  returning id into v_rest;
  insert into public.subscriptions(restaurant_id, status, monthly_fee, trial_start, trial_end)
    values (v_rest, 'trial', 399, now(), now() + interval '30 days');
  for d in 0..6 loop
    insert into public.restaurant_hours(restaurant_id, day_of_week, open_time, close_time) values (v_rest, d, '00:00', '23:59');
  end loop;
  insert into public.menu_categories(restaurant_id, name, sort_order) values (v_rest, 'เมนูแนะนำ', 1) returning id into v_cat;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ชีสเบอร์เกอร์', 'ชีสเบอร์เกอร์ สูตรประจำร้าน', 129, '/assets/food/burger.webp', 0) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ขนาด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ธรรมดา', 0, 1), (v_opt, 'พิเศษ', 15, 2);
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'เพิ่มเติม', false, 0, 3, 2) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'เพิ่มไข่ดาว', 10, 1), (v_opt, 'เพิ่มเนื้อ', 20, 2), (v_opt, 'เพิ่มชีส', 15, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ดับเบิลเบอร์เกอร์', 'ดับเบิลเบอร์เกอร์ สูตรประจำร้าน', 169, '/assets/food/burger.webp', 1) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ระดับความเผ็ด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ไม่เผ็ด', 0, 1), (v_opt, 'เผ็ดน้อย', 0, 2), (v_opt, 'เผ็ดมาก', 0, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'สเต๊กหมู', 'สเต๊กหมู สูตรประจำร้าน', 149, '/assets/food/bento.webp', 2) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'เฟรนช์ฟรายส์', 'เฟรนช์ฟรายส์ สูตรประจำร้าน', 59, '/assets/food/fried-chicken.webp', 3) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'โคล่า', 'โคล่า สูตรประจำร้าน', 25, '/assets/food/bubble-tea.webp', 4) returning id into v_item;

  -- restaurant 9
  select id into v_owner from public.profiles where email = 'merchant09.test@im.local';
  if v_owner is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  insert into public.user_roles(user_id, role, status) values (v_owner, 'merchant', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.restaurants(owner_id, zone_id, name, owner_name, description, phone, email, address_line, lat, lng, category_ids,
    cover_url, verification_status, submitted_at, verified_at, status, is_accepting_orders, is_test, rating_avg, rating_count)
  values (v_owner, v_zone, 'หวานใจคาเฟ่', 'เจ้าของร้านทดสอบ 9', 'เค้ก ขนมหวาน ชานม', '020000009', 'merchant09.test@im.local', 'ร้านทดสอบ 9 เขตบางแค กรุงเทพฯ',
    13.701000, 100.413000, array(select id from public.food_categories where slug in ('dessert','bakery','drinks')), '/assets/food/cake.webp', 'approved', now(), now(), 'open', true, true, 0, 0)
  returning id into v_rest;
  insert into public.subscriptions(restaurant_id, status, monthly_fee, trial_start, trial_end)
    values (v_rest, 'trial', 399, now(), now() + interval '30 days');
  for d in 0..6 loop
    insert into public.restaurant_hours(restaurant_id, day_of_week, open_time, close_time) values (v_rest, d, '00:00', '23:59');
  end loop;
  insert into public.menu_categories(restaurant_id, name, sort_order) values (v_rest, 'เมนูแนะนำ', 1) returning id into v_cat;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'เค้กส้ม', 'เค้กส้ม สูตรประจำร้าน', 79, '/assets/food/cake.webp', 0) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ขนาด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ธรรมดา', 0, 1), (v_opt, 'พิเศษ', 15, 2);
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'เพิ่มเติม', false, 0, 3, 2) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'เพิ่มไข่ดาว', 10, 1), (v_opt, 'เพิ่มเนื้อ', 20, 2), (v_opt, 'เพิ่มชีส', 15, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ชานมไข่มุก', 'ชานมไข่มุก สูตรประจำร้าน', 55, '/assets/food/bubble-tea.webp', 1) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ระดับความเผ็ด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ไม่เผ็ด', 0, 1), (v_opt, 'เผ็ดน้อย', 0, 2), (v_opt, 'เผ็ดมาก', 0, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'บิงซูมะม่วง', 'บิงซูมะม่วง สูตรประจำร้าน', 129, '/assets/food/cake.webp', 2) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ครัวซองต์', 'ครัวซองต์ สูตรประจำร้าน', 65, '/assets/food/cake.webp', 3) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'โกโก้เย็น', 'โกโก้เย็น สูตรประจำร้าน', 50, '/assets/food/bubble-tea.webp', 4) returning id into v_item;

  -- restaurant 10
  select id into v_owner from public.profiles where email = 'merchant10.test@im.local';
  if v_owner is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  insert into public.user_roles(user_id, role, status) values (v_owner, 'merchant', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.restaurants(owner_id, zone_id, name, owner_name, description, phone, email, address_line, lat, lng, category_ids,
    cover_url, verification_status, submitted_at, verified_at, status, is_accepting_orders, is_test, rating_avg, rating_count)
  values (v_owner, v_zone, 'ผักสุขใจ มังสวิรัติ', 'เจ้าของร้านทดสอบ 10', 'อาหารมังสวิรัติ อาหารเจ', '020000010', 'merchant10.test@im.local', 'ร้านทดสอบ 10 เขตบางแค กรุงเทพฯ',
    13.712000, 100.393000, array(select id from public.food_categories where slug in ('vegetarian','thai')), '/assets/food/vegetarian.webp', 'approved', now(), now(), 'open', true, true, 0, 0)
  returning id into v_rest;
  insert into public.subscriptions(restaurant_id, status, monthly_fee, trial_start, trial_end)
    values (v_rest, 'trial', 399, now(), now() + interval '30 days');
  for d in 0..6 loop
    insert into public.restaurant_hours(restaurant_id, day_of_week, open_time, close_time) values (v_rest, d, '00:00', '23:59');
  end loop;
  insert into public.menu_categories(restaurant_id, name, sort_order) values (v_rest, 'เมนูแนะนำ', 1) returning id into v_cat;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ผัดผักรวมเต้าหู้', 'ผัดผักรวมเต้าหู้ สูตรประจำร้าน', 60, '/assets/food/vegetarian.webp', 0) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ขนาด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ธรรมดา', 0, 1), (v_opt, 'พิเศษ', 15, 2);
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'เพิ่มเติม', false, 0, 3, 2) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'เพิ่มไข่ดาว', 10, 1), (v_opt, 'เพิ่มเนื้อ', 20, 2), (v_opt, 'เพิ่มชีส', 15, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'แกงเขียวหวานเจ', 'แกงเขียวหวานเจ สูตรประจำร้าน', 70, '/assets/food/thai-salad.webp', 1) returning id into v_item;
  insert into public.menu_options(menu_item_id, name, is_required, min_select, max_select, sort_order) values (v_item, 'ระดับความเผ็ด', true, 1, 1, 1) returning id into v_opt;
  insert into public.menu_option_values(option_id, name, price_delta, sort_order) values (v_opt, 'ไม่เผ็ด', 0, 1), (v_opt, 'เผ็ดน้อย', 0, 2), (v_opt, 'เผ็ดมาก', 0, 3);
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ข้าวกล้องผัดเจ', 'ข้าวกล้องผัดเจ สูตรประจำร้าน', 65, '/assets/food/rice.webp', 2) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'ก๋วยเตี๋ยวเจ', 'ก๋วยเตี๋ยวเจ สูตรประจำร้าน', 50, '/assets/food/noodles.webp', 3) returning id into v_item;
  insert into public.menu_items(restaurant_id, category_id, name, description, price, image_url, sort_order)
    values (v_rest, v_cat, 'น้ำมะพร้าว', 'น้ำมะพร้าว สูตรประจำร้าน', 35, '/assets/food/bubble-tea.webp', 4) returning id into v_item;

  -- riders
  select id into v_rider from public.profiles where email = 'rider.test@im.local';
  if v_rider is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  update public.profiles set full_name = 'สมชาย ใจดี' where id = v_rider;
  insert into public.user_roles(user_id, role, status) values (v_rider, 'rider', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.riders(user_id, zone_id, full_name, phone, vehicle, license_plate, verification_status, submitted_at, verified_at, is_online, is_test, rating_avg, rating_count)
    values (v_rider, v_zone, 'สมชาย ใจดี', '0900000001', 'motorcycle', 'ทดสอบ 001', 'approved', now(), now(), true, true, 4.8, 10);
  insert into public.rider_locations(rider_id, lat, lng, is_simulated) values (v_rider, 13.715000, 100.407000, true);
  select id into v_rider from public.profiles where email = 'rider02.test@im.local';
  if v_rider is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  update public.profiles set full_name = 'ประยุทธ์ วิ่งไว' where id = v_rider;
  insert into public.user_roles(user_id, role, status) values (v_rider, 'rider', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.riders(user_id, zone_id, full_name, phone, vehicle, license_plate, verification_status, submitted_at, verified_at, is_online, is_test, rating_avg, rating_count)
    values (v_rider, v_zone, 'ประยุทธ์ วิ่งไว', '0900000002', 'motorcycle', 'ทดสอบ 002', 'approved', now(), now(), true, true, 4.8, 20);
  insert into public.rider_locations(rider_id, lat, lng, is_simulated) values (v_rider, 13.708000, 100.410000, true);
  select id into v_rider from public.profiles where email = 'rider03.test@im.local';
  if v_rider is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  update public.profiles set full_name = 'อนันต์ ส่งเร็ว' where id = v_rider;
  insert into public.user_roles(user_id, role, status) values (v_rider, 'rider', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.riders(user_id, zone_id, full_name, phone, vehicle, license_plate, verification_status, submitted_at, verified_at, is_online, is_test, rating_avg, rating_count)
    values (v_rider, v_zone, 'อนันต์ ส่งเร็ว', '0900000003', 'motorcycle', 'ทดสอบ 003', 'approved', now(), now(), true, true, 4.8, 30);
  insert into public.rider_locations(rider_id, lat, lng, is_simulated) values (v_rider, 13.720000, 100.403000, true);
  select id into v_rider from public.profiles where email = 'rider04.test@im.local';
  if v_rider is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  update public.profiles set full_name = 'วิชัย ขยัน' where id = v_rider;
  insert into public.user_roles(user_id, role, status) values (v_rider, 'rider', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.riders(user_id, zone_id, full_name, phone, vehicle, license_plate, verification_status, submitted_at, verified_at, is_online, is_test, rating_avg, rating_count)
    values (v_rider, v_zone, 'วิชัย ขยัน', '0900000004', 'motorcycle', 'ทดสอบ 004', 'approved', now(), now(), true, true, 4.8, 40);
  insert into public.rider_locations(rider_id, lat, lng, is_simulated) values (v_rider, 13.705000, 100.398000, true);
  select id into v_rider from public.profiles where email = 'rider05.test@im.local';
  if v_rider is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  update public.profiles set full_name = 'สุรชัย มั่นคง' where id = v_rider;
  insert into public.user_roles(user_id, role, status) values (v_rider, 'rider', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.riders(user_id, zone_id, full_name, phone, vehicle, license_plate, verification_status, submitted_at, verified_at, is_online, is_test, rating_avg, rating_count)
    values (v_rider, v_zone, 'สุรชัย มั่นคง', '0900000005', 'motorcycle', 'ทดสอบ 005', 'approved', now(), now(), true, true, 4.8, 50);
  insert into public.rider_locations(rider_id, lat, lng, is_simulated) values (v_rider, 13.722000, 100.415000, true);
  select id into v_rider from public.profiles where email = 'rider06.test@im.local';
  if v_rider is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  update public.profiles set full_name = 'ธนา ทันใจ' where id = v_rider;
  insert into public.user_roles(user_id, role, status) values (v_rider, 'rider', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.riders(user_id, zone_id, full_name, phone, vehicle, license_plate, verification_status, submitted_at, verified_at, is_online, is_test, rating_avg, rating_count)
    values (v_rider, v_zone, 'ธนา ทันใจ', '0900000006', 'motorcycle', 'ทดสอบ 006', 'approved', now(), now(), true, true, 4.8, 60);
  insert into public.rider_locations(rider_id, lat, lng, is_simulated) values (v_rider, 13.713000, 100.395000, true);
  select id into v_rider from public.profiles where email = 'rider07.test@im.local';
  if v_rider is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  update public.profiles set full_name = 'กิตติ ตรงเวลา' where id = v_rider;
  insert into public.user_roles(user_id, role, status) values (v_rider, 'rider', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.riders(user_id, zone_id, full_name, phone, vehicle, license_plate, verification_status, submitted_at, verified_at, is_online, is_test, rating_avg, rating_count)
    values (v_rider, v_zone, 'กิตติ ตรงเวลา', '0900000007', 'motorcycle', 'ทดสอบ 007', 'approved', now(), now(), false, true, 4.8, 70);
  insert into public.rider_locations(rider_id, lat, lng, is_simulated) values (v_rider, 13.700000, 100.408000, true);
  select id into v_rider from public.profiles where email = 'rider08.test@im.local';
  if v_rider is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  update public.profiles set full_name = 'ชาญ ปลอดภัย' where id = v_rider;
  insert into public.user_roles(user_id, role, status) values (v_rider, 'rider', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.riders(user_id, zone_id, full_name, phone, vehicle, license_plate, verification_status, submitted_at, verified_at, is_online, is_test, rating_avg, rating_count)
    values (v_rider, v_zone, 'ชาญ ปลอดภัย', '0900000008', 'motorcycle', 'ทดสอบ 008', 'approved', now(), now(), false, true, 4.8, 80);
  insert into public.rider_locations(rider_id, lat, lng, is_simulated) values (v_rider, 13.717000, 100.418000, true);
  select id into v_rider from public.profiles where email = 'rider09.test@im.local';
  if v_rider is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  update public.profiles set full_name = 'มานพ ยิ้มแย้ม' where id = v_rider;
  insert into public.user_roles(user_id, role, status) values (v_rider, 'rider', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.riders(user_id, zone_id, full_name, phone, vehicle, license_plate, verification_status, submitted_at, verified_at, is_online, is_test, rating_avg, rating_count)
    values (v_rider, v_zone, 'มานพ ยิ้มแย้ม', '0900000009', 'motorcycle', 'ทดสอบ 009', 'approved', now(), now(), false, true, 4.8, 90);
  insert into public.rider_locations(rider_id, lat, lng, is_simulated) values (v_rider, 13.710000, 100.404000, true);
  select id into v_rider from public.profiles where email = 'rider10.test@im.local';
  if v_rider is null then raise exception 'RUN_SEED_USERS_FIRST'; end if;
  update public.profiles set full_name = 'บุญมี ส่งถึง' where id = v_rider;
  insert into public.user_roles(user_id, role, status) values (v_rider, 'rider', 'active') on conflict (user_id, role) do update set status = 'active';
  insert into public.riders(user_id, zone_id, full_name, phone, vehicle, license_plate, verification_status, submitted_at, verified_at, is_online, is_test, rating_avg, rating_count)
    values (v_rider, v_zone, 'บุญมี ส่งถึง', '0900000010', 'motorcycle', 'ทดสอบ 010', 'approved', now(), now(), false, true, 4.8, 100);
  insert into public.rider_locations(rider_id, lat, lng, is_simulated) values (v_rider, 13.727000, 100.421000, true);

  -- one pending restaurant + one pending rider application for the approval flow
  select id into v_uid from public.profiles where email = 'pending.merchant@im.local';
  if v_uid is not null then
    insert into public.user_roles(user_id, role, status) values (v_uid, 'merchant', 'pending') on conflict do nothing;
    insert into public.restaurants(owner_id, zone_id, name, owner_name, phone, address_line, lat, lng, verification_status, submitted_at, is_test)
    values (v_uid, v_zone, 'ร้านใหม่รอตรวจ (ทดสอบ)', 'ผู้สมัครทดสอบ', '0811111111', 'บางแค กรุงเทพฯ', 13.714000, 100.408000, 'pending', now(), true);
  end if;
  select id into v_uid from public.profiles where email = 'pending.rider@im.local';
  if v_uid is not null then
    insert into public.user_roles(user_id, role, status) values (v_uid, 'rider', 'pending') on conflict do nothing;
    insert into public.riders(user_id, zone_id, full_name, phone, vehicle, license_plate, verification_status, submitted_at, is_test)
    values (v_uid, v_zone, 'ไรเดอร์รอตรวจ', '0822222222', 'motorcycle', 'รอตรวจ 001', 'pending', now(), true);
  end if;

  -- platform coupon (platform-sponsored delivery discount)
  insert into public.coupons(code, sponsor, coupon_type, value, max_discount, min_order_amount, budget_total, usage_limit, per_user_limit)
    values ('IMWELCOME', 'platform', 'delivery_fixed', 10, 10, 100, 500, 50, 1) on conflict do nothing;

  perform public.log_event('TEST_SEED_COMPLETED', null, null);
  return jsonb_build_object('restaurants', (select count(*) from public.restaurants where is_test), 'riders', (select count(*) from public.riders where is_test));
end $$;
revoke execute on function public.seed_test_data() from public, anon;
