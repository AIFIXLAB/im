-- =====================================================================
-- IM — 0004 Notifications, Realtime, Storage, Settings, Test Center
-- =====================================================================

-- ---------- Notifications from order status changes ----------
create or replace function public.notify_order_status() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.orders; r public.restaurants; v_event text; v_title text; v_link_c text; v_radius numeric;
begin
  select * into o from public.orders where id = new.order_id;
  select * into r from public.restaurants where id = o.restaurant_id;
  v_link_c := '/customer/tracking/' || o.id;
  v_event := case new.to_status
    when 'PENDING_RESTAURANT' then 'ORDER_CREATED' when 'ACCEPTED' then 'ORDER_ACCEPTED' when 'REJECTED' then 'ORDER_REJECTED'
    when 'PREPARING' then 'FOOD_PREPARING' when 'READY_FOR_PICKUP' then 'FOOD_READY' when 'SEARCHING_RIDER' then 'RIDER_SEARCHING'
    when 'RIDER_ASSIGNED' then 'RIDER_ASSIGNED' when 'PICKED_UP' then 'RIDER_PICKED_UP' when 'DELIVERED' then 'ORDER_DELIVERED'
    when 'CANCELLED' then 'ORDER_CANCELLED' else null end;
  if v_event is null then return new; end if;

  -- customer
  v_title := case new.to_status
    when 'PENDING_RESTAURANT' then 'ส่งออเดอร์ ' || o.order_no || ' แล้ว รอร้านยืนยัน'
    when 'ACCEPTED' then r.name || ' รับออเดอร์แล้ว'
    when 'REJECTED' then 'ร้านไม่สามารถรับออเดอร์ ' || o.order_no
    when 'PREPARING' then 'ร้านกำลังเตรียมอาหาร'
    when 'SEARCHING_RIDER' then 'อาหารพร้อมแล้ว กำลังหาไรเดอร์'
    when 'RIDER_ASSIGNED' then 'ไรเดอร์รับงานแล้ว'
    when 'PICKED_UP' then 'ไรเดอร์รับอาหารแล้ว กำลังจัดส่ง'
    when 'DELIVERED' then 'จัดส่งสำเร็จ ขอให้อิ่มอร่อย'
    when 'CANCELLED' then 'ออเดอร์ ' || o.order_no || ' ถูกยกเลิก'
    else null end;
  if v_title is not null then
    insert into public.notifications(user_id, audience, event, title, body, link, order_id)
    values (o.customer_id, 'customer', v_event, v_title, new.reason, v_link_c, o.id);
  end if;

  -- merchant owner + active staff who can view orders
  if new.to_status in ('PENDING_RESTAURANT','RIDER_ASSIGNED','PICKED_UP','DELIVERED','CANCELLED') then
    insert into public.notifications(user_id, audience, event, title, body, link, order_id)
    select uid, 'merchant', v_event,
      case new.to_status when 'PENDING_RESTAURANT' then 'ออเดอร์ใหม่ ' || o.order_no when 'RIDER_ASSIGNED' then 'ไรเดอร์กำลังมารับ ' || o.order_no
        when 'PICKED_UP' then 'ไรเดอร์รับอาหาร ' || o.order_no || ' แล้ว' when 'DELIVERED' then 'ส่งสำเร็จ ' || o.order_no
        else 'ออเดอร์ ' || o.order_no || ' ถูกยกเลิก' end,
      new.reason, '/merchant/orders?id=' || o.id, o.id
    from (select r.owner_id uid union select user_id from public.merchant_staff where restaurant_id = r.id and is_active and 'view_orders' = any(permissions)) u
    where new.actor_id is distinct from u.uid or new.to_status = 'PENDING_RESTAURANT';
  end if;

  -- assigned rider
  if o.rider_id is not null and new.to_status in ('CANCELLED') then
    insert into public.notifications(user_id, audience, event, title, body, link, order_id)
    values (o.rider_id, 'rider', v_event, 'งาน ' || o.order_no || ' ถูกยกเลิก', new.reason, '/rider/jobs', o.id);
  end if;

  -- new job: notify eligible ONLINE riders inside the initial radius (offline riders get nothing)
  if new.to_status = 'SEARCHING_RIDER' then
    v_radius := coalesce(public.setting_num('dispatch_initial_radius_km'), 3);
    insert into public.notifications(user_id, audience, event, title, body, link, order_id)
    select rd.user_id, 'rider', 'NEW_JOB', 'งานใหม่ใกล้คุณ ฿' || o.rider_fee, r.name || ' · ' || o.distance_km || ' กม.', '/rider/jobs', o.id
    from public.riders rd join public.rider_locations l on l.rider_id = rd.user_id
    where rd.is_online and public.rider_is_eligible(rd.user_id)
      and public.distance_km(l.lat, l.lng, o.pickup_lat, o.pickup_lng) <= v_radius;
  end if;
  return new;
end $$;

create trigger order_status_notify after insert on public.order_status_history
  for each row execute function public.notify_order_status();

-- ---------- Realtime ----------
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.orders, public.order_status_history, public.notifications, public.rider_locations;
  end if;
end $$;

-- ---------- Storage (private documents, public media) ----------
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values
  ('documents', 'documents', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf']),
  ('media', 'media', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- documents/<user_id>/...  : only the uploader and admins
create policy "documents owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "documents owner or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
-- media/<user_id>/... : public read (bucket is public), owner write
create policy "media owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- System settings ----------
-- value = null means "not decided yet": the dependent feature refuses to run until an admin sets it.
insert into public.system_settings(key, value, description, is_public) values
  ('environment', '"production"', 'สภาพแวดล้อม (production/test/development) — ตั้งโดยทีม Deploy เท่านั้น', true),
  ('allow_mock_payment', 'false', 'อนุญาต Mock Payment (ต้องเป็น false ใน Production)', true),
  ('cod_enabled', 'false', 'เปิดใช้เก็บเงินปลายทาง (ต้องได้รับอนุมัติก่อน)', true),
  ('merchant_monthly_fee', '399', 'ค่าสมาชิกร้านค้า (บาท/เดือน)', true),
  ('merchant_trial_days', '30', 'จำนวนวันทดลองใช้ฟรีหลังอนุมัติ', true),
  ('rider_rate_per_km', '5', 'ค่ารอบไรเดอร์ต่อกิโลเมตร (บาท)', true),
  ('rider_min_fee', null, 'ค่ารอบขั้นต่ำ (บาท) — รอการอนุมัติ ระบบจะไม่รับออเดอร์จนกว่าจะกำหนด', true),
  ('rider_wait_fee_per_min', null, 'ค่ารออาหารต่อนาที (บาท) — รอกำหนดนโยบาย', false),
  ('rider_wait_grace_min', null, 'เวลารอฟรีก่อนเริ่มคิดค่ารอ (นาที) — รอกำหนดนโยบาย', false),
  ('rider_cancel_comp_after_assign', null, 'ค่าชดเชยไรเดอร์เมื่องานถูกยกเลิกหลังรับงาน (บาท) — รอกำหนดนโยบาย', false),
  ('rider_cancel_comp_after_pickup', null, 'ค่าชดเชยไรเดอร์เมื่องานถูกยกเลิกหลังรับอาหาร (บาท) — รอกำหนดนโยบาย', false),
  ('max_delivery_km', null, 'ระยะส่งสูงสุด (กม.) หากโซนไม่ได้กำหนด', true),
  ('route_distance_factor', '1', 'ตัวคูณระยะทาง (1 = เส้นตรง จนกว่าจะเชื่อม Route Provider)', false),
  ('dispatch_initial_radius_km', '3', 'รัศมีแจ้งงานไรเดอร์รอบแรก (กม.)', false),
  ('dispatch_radius_step_km', '1', 'ขยายรัศมีครั้งละ (กม.)', false),
  ('dispatch_step_minutes', '2', 'ขยายรัศมีทุก ๆ (นาที)', false),
  ('dispatch_max_radius_km', '10', 'รัศมีแจ้งงานสูงสุด (กม.)', false),
  ('avg_rider_speed_kmh', '25', 'ความเร็วเฉลี่ยสำหรับประมาณเวลา (กม./ชม.)', false),
  ('require_delivery_otp', 'true', 'บังคับ OTP ลูกค้าเมื่อส่งอาหาร', false)
on conflict (key) do nothing;

-- ---------- Platform food categories (admin can edit) ----------
insert into public.food_categories(slug, name_th, name_en, icon, sort_order) values
  ('made-to-order','อาหารตามสั่ง','Made to order','ตามสั่ง',1), ('noodles','ก๋วยเตี๋ยว','Noodles','ก๋วยเตี๋ยว',2),
  ('rice','ข้าว','Rice','ข้าว',3), ('isan','อาหารอีสาน','Isan','อีสาน',4), ('thai','อาหารไทย','Thai','ไทย',5),
  ('japanese','อาหารญี่ปุ่น','Japanese','ญี่ปุ่น',6), ('korean','อาหารเกาหลี','Korean','เกาหลี',7), ('chinese','อาหารจีน','Chinese','จีน',8),
  ('western','อาหารฝรั่ง','Western','ฝรั่ง',9), ('dessert','ของหวาน','Dessert','ของหวาน',10), ('drinks','เครื่องดื่ม','Drinks','เครื่องดื่ม',11),
  ('bakery','เบเกอรี่','Bakery','เบเกอรี่',12), ('vegetarian','อาหารมังสวิรัติ','Vegetarian','มังสวิรัติ',13)
on conflict (slug) do nothing;

create or replace function public.admin_save_category(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  insert into public.food_categories(id, slug, name_th, name_en, icon, sort_order, is_active)
  values (coalesce((p->>'id')::uuid, gen_random_uuid()), p->>'slug', p->>'name_th', p->>'name_en', p->>'icon',
          coalesce((p->>'sort_order')::int, 99), coalesce((p->>'is_active')::boolean, true))
  on conflict (id) do update set slug = excluded.slug, name_th = excluded.name_th, name_en = excluded.name_en,
    icon = excluded.icon, sort_order = excluded.sort_order, is_active = excluded.is_active
  returning id into v_id;
  perform public.log_audit('category.save', 'food_category', v_id::text, null, null, p);
  return v_id;
end $$;

-- =====================================================================
-- IM Test Control Center — every function refuses to run outside test/dev
-- =====================================================================
create or replace function public._require_test_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if not public.is_test_mode() then raise exception 'TEST_MODE_ONLY'; end if;
end $$;

create or replace function public.test_create_order(p_customer uuid, p_restaurant uuid, p_items jsonb default null, p_outcome text default 'paid')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_addr uuid; v_items jsonb; v_res jsonb;
begin
  perform public._require_test_admin();
  select id into v_addr from public.customer_addresses where user_id = p_customer order by is_default desc, created_at limit 1;
  if v_addr is null then raise exception 'ADDRESS_REQUIRED'; end if;
  v_items := coalesce(p_items, (select jsonb_agg(jsonb_build_object('menu_item_id', m.id, 'quantity', 1,
      'option_value_ids', coalesce((select jsonb_agg(v.id) from public.menu_options o
         join lateral (select id from public.menu_option_values where option_id = o.id and is_available order by sort_order limit 1) v on true
         where o.menu_item_id = m.id and (o.is_required or o.min_select > 0)), '[]'::jsonb)))
    from (select * from public.menu_items where restaurant_id = p_restaurant and is_available order by sort_order limit 2) m));
  v_res := public._place_order(p_customer, p_restaurant, v_addr, v_items, null, 'mock', 'test:' || gen_random_uuid(), 'สร้างจาก Test Control Center', p_outcome);
  perform public.log_event('TEST_ORDER_CREATED', (v_res->>'order_id')::uuid, v_res);
  return v_res;
end $$;

-- Drive an order forward one merchant step, as the system (used by the test center)
create or replace function public.test_advance_merchant(p_order uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  perform public._require_test_admin();
  select * into o from public.orders where id = p_order for update;
  if p_action = 'accept' and o.status = 'PENDING_RESTAURANT' then perform public._set_order_status(p_order, 'ACCEPTED', 'admin', 'TEST');
  elsif p_action = 'prepare' and o.status = 'ACCEPTED' then perform public._set_order_status(p_order, 'PREPARING', 'admin', 'TEST');
  elsif p_action = 'ready' and o.status in ('ACCEPTED','PREPARING') then
    perform public._set_order_status(p_order, 'READY_FOR_PICKUP', 'admin', 'TEST');
    perform public._set_order_status(p_order, 'SEARCHING_RIDER', 'admin', 'TEST');
  elsif p_action = 'reject' and o.status = 'PENDING_RESTAURANT' then
    update public.orders set cancel_reason = 'TEST: ร้านปฏิเสธ', cancelled_by = 'merchant' where id = p_order;
    perform public._set_order_status(p_order, 'REJECTED', 'admin', 'TEST: ร้านปฏิเสธ');
    perform public._refund_order(p_order, 'ร้านปฏิเสธออเดอร์ (TEST)');
    perform public._release_coupon(p_order);
  else raise exception 'INVALID_STATUS';
  end if;
  perform public.log_event('TEST_MERCHANT_' || upper(p_action), p_order, null);
end $$;

create or replace function public.test_set_payment(p_order uuid, p_outcome text) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  perform public._require_test_admin();
  select * into o from public.orders where id = p_order for update;
  if p_outcome not in ('paid','failed','refund') then raise exception 'VALIDATION_FAILED'; end if;
  if p_outcome = 'refund' then
    perform public._refund_order(p_order, 'TEST: Mock Refund');
  else
    update public.payments set status = p_outcome::public.payment_status, updated_at = now() where order_id = p_order and status = 'pending';
    update public.orders set payment_status = p_outcome::public.payment_status where id = p_order;
    if o.status = 'CREATED' and p_outcome = 'paid' then perform public._set_order_status(p_order, 'PENDING_RESTAURANT', 'admin', 'TEST: Mock Paid'); end if;
    if o.status = 'CREATED' and p_outcome = 'failed' then
      update public.orders set cancel_reason = 'ชำระเงินไม่สำเร็จ', cancelled_by = 'admin' where id = p_order;
      perform public._set_order_status(p_order, 'CANCELLED', 'admin', 'TEST: Mock Failed');
      perform public._release_coupon(p_order);
    end if;
  end if;
  perform public.log_event('TEST_PAYMENT_' || upper(p_outcome), p_order, null);
end $$;

create or replace function public.test_set_rider_online(p_rider uuid, p_online boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_test_admin();
  update public.riders set is_online = p_online where user_id = p_rider and verification_status = 'approved' and not is_suspended;
  if not found then raise exception 'RIDER_NOT_APPROVED'; end if;
  perform public.log_event('TEST_RIDER_' || case when p_online then 'ONLINE' else 'OFFLINE' end, null, jsonb_build_object('rider_id', p_rider));
end $$;

-- Same atomic claim the real riders use (radius check skipped so the tester can pick any rider)
create or replace function public.test_assign_rider(p_order uuid, p_rider uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_test_admin();
  return public._claim_job(p_order, p_rider, false);
end $$;

-- Move the assigned rider along the straight line restaurant -> customer (0..1)
create or replace function public.test_simulate_travel(p_order uuid, p_progress numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; loc public.rider_locations; v_lat float8; v_lng float8; t float8 := least(greatest(p_progress, 0), 1);
begin
  perform public._require_test_admin();
  select * into o from public.orders where id = p_order;
  if o.rider_id is null then raise exception 'NO_RIDER'; end if;
  if o.status = 'RIDER_ASSIGNED' then
    select * into loc from public.rider_locations where rider_id = o.rider_id;
    v_lat := coalesce(loc.lat, o.pickup_lat) + (o.pickup_lat - coalesce(loc.lat, o.pickup_lat)) * t;
    v_lng := coalesce(loc.lng, o.pickup_lng) + (o.pickup_lng - coalesce(loc.lng, o.pickup_lng)) * t;
  else
    v_lat := o.pickup_lat + (o.delivery_lat - o.pickup_lat) * t;
    v_lng := o.pickup_lng + (o.delivery_lng - o.pickup_lng) * t;
  end if;
  insert into public.rider_locations(rider_id, lat, lng, is_simulated, updated_at) values (o.rider_id, v_lat, v_lng, true, now())
  on conflict (rider_id) do update set lat = excluded.lat, lng = excluded.lng, is_simulated = true, updated_at = now();
  perform public.log_event('RIDER_LOCATION_UPDATED', p_order, jsonb_build_object('lat', v_lat, 'lng', v_lng, 'simulated', true));
end $$;

create or replace function public.test_rider_pickup(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_test_admin();
  if (select status from public.orders where id = p_order) <> 'RIDER_ASSIGNED' then raise exception 'INVALID_STATUS'; end if;
  perform public._set_order_status(p_order, 'PICKED_UP', 'admin', 'TEST');
  perform public._set_order_status(p_order, 'DELIVERING', 'admin', 'TEST');
end $$;

create or replace function public.test_complete_delivery(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_test_admin();
  if (select status from public.orders where id = p_order) not in ('PICKED_UP','DELIVERING') then raise exception 'INVALID_STATUS'; end if;
  perform public._complete_delivery(p_order, false, null);
  perform public.log_event('TEST_DELIVERED', p_order, null);
end $$;

-- Force a subscription to lapse now (TEST 12)
create or replace function public.test_expire_subscription(p_restaurant uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_test_admin();
  update public.subscriptions set trial_end = least(trial_end, now() - interval '1 second'),
    current_period_end = least(current_period_end, now() - interval '1 second') where restaurant_id = p_restaurant;
  perform public.refresh_subscriptions();
end $$;

-- Wipe transactional test data. Refuses in production. Master data (users, restaurants, menus) is kept.
create or replace function public.test_reset_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_orders int;
begin
  perform public._require_test_admin();
  select count(*) into v_orders from public.orders;
  delete from public.refunds; delete from public.payment_transactions; delete from public.payments where purpose = 'order';
  delete from public.notifications; delete from public.reviews; delete from public.delivery_records;
  delete from public.rider_assignments; delete from public.rider_job_declines; delete from public.orders;
  delete from public.rate_limits;
  update public.coupons set used_count = 0, budget_used = 0;
  update public.restaurants set rating_avg = 0, rating_count = 0;
  update public.riders set is_online = false;
  update public.menu_items set sold_count = 0;
  perform public.log_audit('test.reset', 'database', null, 'Reset ข้อมูลทดสอบ', jsonb_build_object('orders', v_orders), null);
  perform public.log_event('TEST_RESET', null, jsonb_build_object('orders_removed', v_orders), 'warn');
  return jsonb_build_object('orders_removed', v_orders);
end $$;

-- Lock down internal helpers
revoke execute on function public._require_test_admin() from public, anon, authenticated;
revoke execute on function public.notify_order_status() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.log_event(text, uuid, jsonb, text) from public, anon, authenticated;
revoke execute on function public.log_audit(text, text, text, text, jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.refresh_subscriptions() from anon;

-- Optional: run expiry every 10 minutes when pg_cron is enabled on the Supabase project
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('im-refresh-subscriptions', '*/10 * * * *', 'select public.refresh_subscriptions()');
  end if;
end $$;
