-- =====================================================================
-- IM — 0003 Business logic (server-side, SECURITY DEFINER)
-- Every function re-checks the caller's identity and permission.
-- Error codes are raised as short upper-case strings the UI translates.
-- =====================================================================

-- ---------- Account bootstrap ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_roles text[]; r text;
begin
  insert into public.profiles(id, full_name, email, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), new.email,
          coalesce(new.phone, new.raw_user_meta_data->>'phone'));
  -- everyone is a customer (free)
  insert into public.user_roles(user_id, role, status) values (new.id, 'customer', 'active');
  insert into public.customer_profiles(user_id) values (new.id);
  -- merchant / rider requested at sign-up start as pending; admin can NEVER be self-assigned
  select coalesce(array_agg(x), '{}') into v_roles
    from jsonb_array_elements_text(coalesce(new.raw_user_meta_data->'requested_roles', '[]'::jsonb)) x;
  foreach r in array v_roles loop
    if r in ('merchant','rider') then
      insert into public.user_roles(user_id, role, status) values (new.id, r::public.app_role, 'pending')
      on conflict do nothing;
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Add merchant/rider role to an existing account (customer is automatic; admin impossible)
create or replace function public.request_role(p_role public.app_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_role not in ('merchant','rider') then raise exception 'ROLE_NOT_REQUESTABLE'; end if;
  insert into public.user_roles(user_id, role, status) values (auth.uid(), p_role, 'pending') on conflict do nothing;
end $$;

create or replace function public.switch_active_role(p_role public.app_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.user_roles where user_id = auth.uid() and role = p_role
                 and status not in ('rejected','suspended')) then
    raise exception 'ROLE_NOT_GRANTED';
  end if;
  if p_role = 'admin' and not public.is_admin() then raise exception 'ROLE_NOT_GRANTED'; end if;
  update public.profiles set active_role = p_role, updated_at = now() where id = auth.uid();
end $$;

-- ---------- Merchant onboarding ----------
create or replace function public.merchant_submit_application(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_existing public.restaurants;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  perform public.rate_limit('merchant_apply', 10, 3600);
  if coalesce(trim(p->>'name'), '') = '' or coalesce(trim(p->>'phone'), '') = '' or coalesce(trim(p->>'address_line'), '') = ''
     or (p->>'lat') is null or (p->>'lng') is null then
    raise exception 'VALIDATION_FAILED';
  end if;
  insert into public.user_roles(user_id, role, status) values (auth.uid(), 'merchant', 'pending') on conflict do nothing;
  select * into v_existing from public.restaurants where owner_id = auth.uid() order by created_at limit 1;
  if v_existing.id is not null then
    if v_existing.verification_status = 'approved' then raise exception 'ALREADY_APPROVED'; end if;
    update public.restaurants set name = p->>'name', owner_name = p->>'owner_name', phone = p->>'phone', email = p->>'email',
      address_line = p->>'address_line', lat = (p->>'lat')::float8, lng = (p->>'lng')::float8, description = p->>'description',
      category_ids = coalesce((select array_agg(x::uuid) from jsonb_array_elements_text(p->'category_ids') x), '{}'),
      zone_id = coalesce((p->>'zone_id')::uuid, zone_id),
      verification_status = 'pending', submitted_at = now(), updated_at = now()
    where id = v_existing.id returning id into v_id;
  else
    insert into public.restaurants(owner_id, name, owner_name, phone, email, address_line, lat, lng, description, category_ids,
      zone_id, verification_status, submitted_at, status)
    values (auth.uid(), p->>'name', p->>'owner_name', p->>'phone', p->>'email', p->>'address_line', (p->>'lat')::float8,
      (p->>'lng')::float8, p->>'description',
      coalesce((select array_agg(x::uuid) from jsonb_array_elements_text(p->'category_ids') x), '{}'),
      coalesce((p->>'zone_id')::uuid, (select id from public.service_zones where is_active order by created_at limit 1)),
      'pending', now(), 'closed')
    returning id into v_id;
  end if;
  update public.user_roles set status = 'pending' where user_id = auth.uid() and role = 'merchant' and status = 'rejected';
  perform public.log_event('MERCHANT_APPLICATION_SUBMITTED', null, jsonb_build_object('restaurant_id', v_id));
  return v_id;
end $$;

-- ---------- Rider onboarding ----------
create or replace function public.rider_submit_application(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  perform public.rate_limit('rider_apply', 10, 3600);
  if coalesce(trim(p->>'full_name'), '') = '' or coalesce(trim(p->>'phone'), '') = '' then raise exception 'VALIDATION_FAILED'; end if;
  if (p->>'vehicle') in ('motorcycle','car') and coalesce(trim(p->>'license_plate'), '') = '' then raise exception 'PLATE_REQUIRED'; end if;
  insert into public.user_roles(user_id, role, status) values (auth.uid(), 'rider', 'pending') on conflict do nothing;
  insert into public.riders(user_id, full_name, phone, address_line, vehicle, license_plate, payout_bank, payout_account_name,
    payout_account_last4, zone_id, verification_status, submitted_at)
  values (auth.uid(), p->>'full_name', p->>'phone', p->>'address_line', coalesce(p->>'vehicle','motorcycle')::public.vehicle_type,
    p->>'license_plate', p->>'payout_bank', p->>'payout_account_name', right(coalesce(p->>'payout_account_no',''), 4),
    (select id from public.service_zones where is_active order by created_at limit 1), 'pending', now())
  on conflict (user_id) do update set full_name = excluded.full_name, phone = excluded.phone, address_line = excluded.address_line,
    vehicle = excluded.vehicle, license_plate = excluded.license_plate, payout_bank = excluded.payout_bank,
    payout_account_name = excluded.payout_account_name, payout_account_last4 = excluded.payout_account_last4,
    verification_status = case when public.riders.verification_status = 'approved' then 'approved'::public.verification_status else 'pending' end,
    submitted_at = now(), updated_at = now();
  update public.user_roles set status = 'pending' where user_id = auth.uid() and role = 'rider' and status = 'rejected';
end $$;

-- ---------- Subscription state ----------
create or replace function public.subscription_valid(p_restaurant uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.subscriptions s where s.restaurant_id = p_restaurant and (
    (s.status = 'trial' and s.trial_end > now()) or (s.status = 'active' and s.current_period_end > now())));
$$;

-- Expire lapsed subscriptions: restaurant becomes temporarily_closed, NOTHING is deleted.
create or replace function public.refresh_subscriptions() returns int
language plpgsql security definer set search_path = '' as $$
declare v_count int := 0; s record;
begin
  for s in select * from public.subscriptions where
      (status = 'trial' and trial_end <= now()) or (status = 'active' and current_period_end <= now())
    for update skip locked
  loop
    update public.subscriptions set status = 'expired', updated_at = now() where id = s.id;
    update public.restaurants set status = case when status = 'suspended' then status else 'temporarily_closed' end,
      is_accepting_orders = false, updated_at = now() where id = s.restaurant_id;
    insert into public.notifications(user_id, audience, event, title, body, link)
      select owner_id, 'merchant', 'SUBSCRIPTION_EXPIRED', 'สมาชิกหมดอายุ',
             'ร้านถูกปิดชั่วคราว ข้อมูลร้าน เมนู และรีวิวยังอยู่ครบ ต่ออายุเพื่อเปิดร้านอีกครั้ง', '/merchant/subscription'
      from public.restaurants where id = s.restaurant_id;
    perform public.log_event('SUBSCRIPTION_EXPIRED', null, jsonb_build_object('restaurant_id', s.restaurant_id));
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- Renewal (mock gateway in test phase). p_outcome: paid | failed | pending
create or replace function public.merchant_renew_subscription(p_restaurant uuid, p_outcome text default 'paid', p_idempotency_key text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_sub public.subscriptions; v_payment uuid; v_inv uuid; v_start timestamptz; v_end timestamptz; v_fee numeric;
        v_is_test boolean := true; v_existing uuid;
begin
  if not exists (select 1 from public.restaurants where id = p_restaurant and owner_id = auth.uid()) and not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  if p_outcome not in ('paid','failed','pending') then raise exception 'VALIDATION_FAILED'; end if;
  if coalesce(public.setting('allow_mock_payment') #>> '{}', 'false') <> 'true' then raise exception 'PAYMENT_METHOD_UNAVAILABLE'; end if;
  if p_idempotency_key is not null then
    select id into v_existing from public.payments where idempotency_key = p_idempotency_key;
    if v_existing is not null then
      return jsonb_build_object('payment_id', v_existing, 'duplicate', true);
    end if;
  end if;
  select * into v_sub from public.subscriptions where restaurant_id = p_restaurant for update;
  if v_sub.id is null then raise exception 'NO_SUBSCRIPTION'; end if;
  v_fee := v_sub.monthly_fee;
  -- new period starts at the later of now / current paid end / trial end (paying early never loses days)
  v_start := greatest(now(), coalesce(case when v_sub.status = 'active' then v_sub.current_period_end end, now()),
                      coalesce(case when v_sub.status = 'trial' then v_sub.trial_end end, now()));
  v_end := v_start + interval '1 month';
  insert into public.subscription_invoices(subscription_id, restaurant_id, amount, period_start, period_end, status, is_test)
  values (v_sub.id, p_restaurant, v_fee, v_start, v_end, p_outcome::public.payment_status, v_is_test) returning id into v_inv;
  insert into public.payments(payer_id, purpose, invoice_id, method, amount, status, provider, idempotency_key, is_test)
  values (auth.uid(), 'subscription', v_inv, 'mock', v_fee, p_outcome::public.payment_status, 'mock', p_idempotency_key, v_is_test)
  returning id into v_payment;
  update public.subscription_invoices set payment_id = v_payment where id = v_inv;
  if p_outcome = 'paid' then
    update public.subscriptions set status = 'active', paid_start = coalesce(paid_start, v_start), current_period_end = v_end,
      updated_at = now() where id = v_sub.id;
    update public.restaurants set status = case when status = 'temporarily_closed' then 'closed' else status end, updated_at = now()
      where id = p_restaurant and status <> 'suspended';
    insert into public.payment_transactions(payment_id, restaurant_id, account, amount, description, is_test)
    values (v_payment, p_restaurant, 'subscription_revenue', v_fee, 'ค่าสมาชิกร้านค้ารายเดือน', v_is_test);
    update public.user_roles set status = 'active' where role = 'merchant'
      and user_id = (select owner_id from public.restaurants where id = p_restaurant) and status = 'expired';
  end if;
  perform public.log_event('SUBSCRIPTION_PAYMENT_' || upper(p_outcome), null, jsonb_build_object('restaurant_id', p_restaurant, 'payment_id', v_payment));
  return jsonb_build_object('payment_id', v_payment, 'invoice_id', v_inv, 'status', p_outcome, 'period_end', v_end);
end $$;

-- ---------- Opening hours ----------
create or replace function public.restaurant_hours_open(p_restaurant uuid, p_at timestamptz default now()) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_local timestamp := p_at at time zone 'Asia/Bangkok'; v_row public.restaurant_hours; v_any boolean;
begin
  -- special date overrides weekly hours
  select * into v_row from public.restaurant_hours where restaurant_id = p_restaurant and special_date = v_local::date limit 1;
  if v_row.id is not null then
    return not v_row.is_closed and v_local::time >= v_row.open_time and v_local::time < v_row.close_time;
  end if;
  select exists (select 1 from public.restaurant_hours where restaurant_id = p_restaurant and day_of_week is not null) into v_any;
  if not v_any then return true; end if;  -- no schedule configured: governed by the open/closed switch only
  return exists (select 1 from public.restaurant_hours where restaurant_id = p_restaurant
    and day_of_week = extract(dow from v_local)::int and not is_closed
    and v_local::time >= open_time and v_local::time < close_time);
end $$;

create or replace function public.restaurant_can_accept_orders(p_restaurant uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.restaurants r
    left join public.service_zones z on z.id = r.zone_id
    where r.id = p_restaurant and r.verification_status = 'approved' and r.status = 'open' and r.is_accepting_orders
      and (z.id is null or z.is_active))
    and public.subscription_valid(p_restaurant)
    and public.restaurant_hours_open(p_restaurant);
$$;

create or replace function public.merchant_set_open(p_restaurant uuid, p_open boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare v public.restaurants;
begin
  if not public.restaurant_perm(p_restaurant, 'accept_orders') then raise exception 'FORBIDDEN'; end if;
  perform public.refresh_subscriptions();
  select * into v from public.restaurants where id = p_restaurant for update;
  if v.status = 'suspended' then raise exception 'RESTAURANT_SUSPENDED'; end if;
  if v.verification_status <> 'approved' then raise exception 'NOT_APPROVED'; end if;
  if p_open and not public.subscription_valid(p_restaurant) then raise exception 'SUBSCRIPTION_EXPIRED'; end if;
  update public.restaurants set status = case when p_open then 'open' else 'closed' end::public.restaurant_status,
    is_accepting_orders = p_open, updated_at = now() where id = p_restaurant;
  return case when p_open then 'open' else 'closed' end;
end $$;

-- ---------- Order engine internals ----------
create or replace function public._set_order_status(p_order uuid, p_to public.order_status, p_actor_role public.app_role, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_from public.order_status;
begin
  select status into v_from from public.orders where id = p_order;
  update public.orders set status = p_to, updated_at = now(),
    accepted_at = case when p_to = 'ACCEPTED' then now() else accepted_at end,
    ready_at = case when p_to = 'READY_FOR_PICKUP' then now() else ready_at end,
    dispatch_started_at = case when p_to = 'SEARCHING_RIDER' then now() else dispatch_started_at end,
    assigned_at = case when p_to = 'RIDER_ASSIGNED' then now() else assigned_at end,
    picked_up_at = case when p_to = 'PICKED_UP' then now() else picked_up_at end,
    delivered_at = case when p_to = 'DELIVERED' then now() else delivered_at end,
    cancelled_at = case when p_to in ('CANCELLED','REJECTED') then now() else cancelled_at end
  where id = p_order;
  insert into public.order_status_history(order_id, from_status, to_status, actor_id, actor_role, reason)
  values (p_order, v_from, p_to, auth.uid(), p_actor_role, p_reason);
end $$;
revoke execute on function public._set_order_status(uuid, public.order_status, public.app_role, text) from public, anon, authenticated;

create or replace function public.rider_fee_for(p_distance numeric, p_zone uuid) returns numeric
language plpgsql stable security definer set search_path = '' as $$
declare v_rate numeric := public.setting_num('rider_rate_per_km'); v_min numeric;
begin
  select min_rider_fee into v_min from public.service_zones where id = p_zone;
  v_min := coalesce(v_min, public.setting_num('rider_min_fee'));
  if v_rate is null then raise exception 'RIDER_RATE_NOT_SET'; end if;
  if v_min is null then raise exception 'MIN_RIDER_FEE_NOT_SET'; end if;
  return greatest(round(p_distance * v_rate, 2), v_min);
end $$;

-- Quote shown at checkout (same math as place_order)
create or replace function public.quote_delivery(p_restaurant uuid, p_lat double precision, p_lng double precision) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.restaurants; v_dist numeric; v_max numeric; v_fee numeric;
begin
  select * into r from public.restaurants where id = p_restaurant;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  v_dist := round(public.distance_km(r.lat, r.lng, p_lat, p_lng) * coalesce(public.setting_num('route_distance_factor'), 1), 2);
  select coalesce(max_delivery_km, public.setting_num('max_delivery_km')) into v_max from public.service_zones where id = r.zone_id;
  v_max := coalesce(v_max, public.setting_num('max_delivery_km'));
  v_fee := public.rider_fee_for(v_dist, r.zone_id);
  return jsonb_build_object('distance_km', v_dist, 'delivery_fee', v_fee, 'max_km', v_max,
    'deliverable', v_max is null or v_dist <= v_max, 'distance_source', 'straight_line_estimate');
end $$;

-- Core order placement. All prices re-read from DB; client prices are ignored.
create or replace function public._place_order(p_customer uuid, p_restaurant uuid, p_address uuid, p_items jsonb,
  p_coupon_code text, p_payment_method public.payment_method, p_idempotency_key text, p_note text, p_mock_outcome text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.restaurants; a public.customer_addresses; v_order uuid; v_existing public.orders;
  it jsonb; m public.menu_items; v_unit numeric; v_opts jsonb; v_subtotal numeric := 0; v_line numeric;
  v_qty int; v_dist numeric; v_max numeric; v_rider_fee numeric; v_food_disc numeric := 0; v_del_disc numeric := 0;
  v_sponsor text; c public.coupons; v_total numeric; v_payment uuid; v_status public.order_status; v_is_test boolean;
  v_promo_disc numeric := 0; opt record; v_sel_count int; v_val record; v_item_rows jsonb := '[]'::jsonb;
begin
  if p_idempotency_key is null or length(p_idempotency_key) < 8 then raise exception 'IDEMPOTENCY_KEY_REQUIRED'; end if;
  select * into v_existing from public.orders where customer_id = p_customer and idempotency_key = p_idempotency_key;
  if v_existing.id is not null then
    return jsonb_build_object('order_id', v_existing.id, 'order_no', v_existing.order_no, 'status', v_existing.status, 'duplicate', true);
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'CART_EMPTY';
  end if;

  perform public.refresh_subscriptions();
  select * into r from public.restaurants where id = p_restaurant;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  if not public.restaurant_can_accept_orders(p_restaurant) then raise exception 'RESTAURANT_CLOSED'; end if;
  select * into a from public.customer_addresses where id = p_address and user_id = p_customer;
  if a.id is null then raise exception 'ADDRESS_REQUIRED'; end if;

  -- payment method gate
  if p_payment_method = 'mock' and coalesce(public.setting('allow_mock_payment') #>> '{}', 'false') <> 'true' then
    raise exception 'PAYMENT_METHOD_UNAVAILABLE'; end if;
  if p_payment_method = 'cod' and coalesce(public.setting('cod_enabled') #>> '{}', 'false') <> 'true' then
    raise exception 'PAYMENT_METHOD_UNAVAILABLE'; end if;
  if p_payment_method in ('promptpay','bank_transfer','card') then raise exception 'PAYMENT_METHOD_UNAVAILABLE'; end if;
  v_is_test := p_payment_method = 'mock' or r.is_test or public.is_test_mode();

  -- items: validate availability, options; snapshot names/prices
  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((it->>'quantity')::int, 0);
    if v_qty < 1 or v_qty > 99 then raise exception 'INVALID_QUANTITY'; end if;
    select * into m from public.menu_items where id = (it->>'menu_item_id')::uuid and restaurant_id = p_restaurant for update;
    if m.id is null then raise exception 'ITEM_NOT_FOUND'; end if;
    if not m.is_available then raise exception 'ITEM_UNAVAILABLE:%', m.name; end if;
    if m.track_stock and coalesce(m.stock_qty, 0) < v_qty then raise exception 'OUT_OF_STOCK:%', m.name; end if;
    v_unit := m.price; v_opts := '[]'::jsonb;
    -- every chosen value must belong to this item and be available
    if exists (select 1 from jsonb_array_elements_text(coalesce(it->'option_value_ids','[]')) x
               where not exists (select 1 from public.menu_option_values v join public.menu_options o on o.id = v.option_id
                                 where v.id = x::uuid and o.menu_item_id = m.id and v.is_available)) then
      raise exception 'INVALID_OPTION:%', m.name;
    end if;
    for opt in select * from public.menu_options where menu_item_id = m.id loop
      select count(*) into v_sel_count from jsonb_array_elements_text(coalesce(it->'option_value_ids','[]')) x
        join public.menu_option_values v on v.id = x::uuid where v.option_id = opt.id;
      if (opt.is_required and v_sel_count < greatest(opt.min_select, 1)) or v_sel_count < opt.min_select or v_sel_count > opt.max_select then
        raise exception 'OPTION_SELECTION_INVALID:%', opt.name;
      end if;
    end loop;
    for v_val in select o.name as option_name, v.name, v.price_delta, v.id from jsonb_array_elements_text(coalesce(it->'option_value_ids','[]')) x
        join public.menu_option_values v on v.id = x::uuid join public.menu_options o on o.id = v.option_id loop
      v_unit := v_unit + v_val.price_delta;
      v_opts := v_opts || jsonb_build_object('id', v_val.id, 'option', v_val.option_name, 'value', v_val.name, 'price_delta', v_val.price_delta);
    end loop;
    v_line := v_unit * v_qty;
    v_subtotal := v_subtotal + v_line;
    -- automatic menu discounts (merchant promotions)
    select coalesce(max(case when p.discount_type = 'percent' then round(v_line * p.discount_value / 100, 2)
                         else least(p.discount_value * v_qty, v_line) end), 0)
      into v_line from public.promotions p
      where p.restaurant_id = p_restaurant and p.kind = 'menu_discount' and p.is_active and p.approval_status = 'approved'
        and p.starts_at <= now() and (p.ends_at is null or p.ends_at > now()) and m.id = any(p.menu_item_ids);
    v_promo_disc := v_promo_disc + v_line;
    v_item_rows := v_item_rows || jsonb_build_object('menu_item_id', m.id, 'name', m.name, 'base', m.price, 'unit', v_unit,
      'options', v_opts, 'qty', v_qty, 'line', v_unit * v_qty, 'note', left(it->>'note', 200), 'track', m.track_stock);
  end loop;

  -- best order-level promotion
  select coalesce(max(case when p.discount_type = 'percent' then round(v_subtotal * p.discount_value / 100, 2) else p.discount_value end), 0)
    into v_line from public.promotions p
    where p.restaurant_id = p_restaurant and p.kind = 'order_discount' and p.is_active and p.approval_status = 'approved'
      and p.starts_at <= now() and (p.ends_at is null or p.ends_at > now()) and v_subtotal >= coalesce(p.min_order_amount, 0);
  v_food_disc := least(v_promo_disc + v_line, v_subtotal);

  -- delivery
  v_dist := round(public.distance_km(r.lat, r.lng, a.lat, a.lng) * coalesce(public.setting_num('route_distance_factor'), 1), 2);
  select coalesce(max_delivery_km, public.setting_num('max_delivery_km')) into v_max from public.service_zones where id = r.zone_id;
  v_max := coalesce(v_max, public.setting_num('max_delivery_km'));
  if v_max is not null and v_dist > v_max then raise exception 'OUT_OF_DELIVERY_RANGE'; end if;
  v_rider_fee := public.rider_fee_for(v_dist, r.zone_id);

  -- coupon
  if nullif(trim(p_coupon_code), '') is not null then
    select * into c from public.coupons where upper(code) = upper(trim(p_coupon_code)) for update;
    if c.id is null or not c.is_active or c.starts_at > now() or (c.ends_at is not null and c.ends_at <= now()) then raise exception 'COUPON_INVALID'; end if;
    if c.restaurant_id is not null and c.restaurant_id <> p_restaurant then raise exception 'COUPON_NOT_FOR_RESTAURANT'; end if;
    if v_subtotal - v_food_disc < c.min_order_amount then raise exception 'COUPON_MIN_NOT_MET'; end if;
    if c.usage_limit is not null and c.used_count >= c.usage_limit then raise exception 'COUPON_EXHAUSTED'; end if;
    if (select count(*) from public.orders where customer_id = p_customer and coupon_id = c.id and status not in ('CANCELLED','REJECTED','REFUNDED')) >= c.per_user_limit then
      raise exception 'COUPON_ALREADY_USED'; end if;
    if c.coupon_type = 'food_percent' then
      v_line := least(round((v_subtotal - v_food_disc) * c.value / 100, 2), coalesce(c.max_discount, 1e9)); v_food_disc := v_food_disc + v_line;
    elsif c.coupon_type = 'food_fixed' then
      v_line := least(c.value, v_subtotal - v_food_disc); v_food_disc := v_food_disc + v_line;
    elsif c.coupon_type = 'free_delivery' then
      v_line := least(v_rider_fee, coalesce(c.max_discount, v_rider_fee)); v_del_disc := v_line; v_sponsor := c.sponsor;
    else
      v_line := least(c.value, v_rider_fee); v_del_disc := v_line; v_sponsor := c.sponsor;
    end if;
    if c.budget_total is not null and c.budget_used + v_line > c.budget_total then raise exception 'COUPON_BUDGET_EXHAUSTED'; end if;
    update public.coupons set used_count = used_count + 1, budget_used = budget_used + v_line where id = c.id;
  end if;

  -- Rider is ALWAYS paid the full rider_fee; any delivery discount is paid by its sponsor, never by the rider.
  v_total := (v_subtotal - v_food_disc) + (v_rider_fee - v_del_disc);
  v_status := case when p_payment_method = 'cod' or p_mock_outcome = 'paid' then 'PENDING_RESTAURANT'
                   when p_mock_outcome = 'failed' then 'CANCELLED' else 'CREATED' end;

  insert into public.orders(order_no, customer_id, restaurant_id, zone_id, status, idempotency_key, delivery_address,
    delivery_lat, delivery_lng, pickup_lat, pickup_lng, distance_km, distance_source, food_subtotal, food_discount,
    rider_fee, delivery_fee, delivery_discount, delivery_discount_sponsor, total_amount, coupon_id, payment_method,
    payment_status, is_test, note, prep_minutes, cancel_reason, cancelled_by, cancelled_at)
  values ('IM' || nextval('public.order_no_seq'), p_customer, p_restaurant, r.zone_id, 'CREATED', p_idempotency_key,
    jsonb_build_object('label', a.label, 'address_line', a.address_line, 'details', a.details, 'contact_name', a.contact_name, 'contact_phone', a.contact_phone),
    a.lat, a.lng, r.lat, r.lng, v_dist, 'straight_line_estimate', v_subtotal, v_food_disc, v_rider_fee, v_rider_fee, v_del_disc,
    v_sponsor, v_total, c.id, p_payment_method,
    case when p_payment_method = 'cod' then 'pending' else coalesce(nullif(p_mock_outcome,''), 'pending') end::public.payment_status,
    v_is_test, left(p_note, 500), r.default_prep_minutes, null, null, null)
  returning id into v_order;

  insert into public.order_items(order_id, menu_item_id, item_name, unit_price, base_price, options, quantity, line_total, note)
  select v_order, (x->>'menu_item_id')::uuid, x->>'name', (x->>'unit')::numeric, (x->>'base')::numeric, x->'options',
         (x->>'qty')::int, (x->>'line')::numeric, x->>'note' from jsonb_array_elements(v_item_rows) x;
  update public.menu_items mi set stock_qty = case when mi.track_stock then mi.stock_qty - (x->>'qty')::int else mi.stock_qty end
    from jsonb_array_elements(v_item_rows) x where mi.id = (x->>'menu_item_id')::uuid;

  insert into public.order_secrets(order_id, delivery_otp) values (v_order, lpad((floor(random() * 10000))::int::text, 4, '0'));
  insert into public.order_status_history(order_id, from_status, to_status, actor_id, actor_role, reason)
  values (v_order, null, 'CREATED', p_customer, 'customer', null);

  if p_payment_method <> 'cod' then
    insert into public.payments(payer_id, purpose, order_id, method, amount, status, provider, idempotency_key, is_test)
    values (p_customer, 'order', v_order, p_payment_method, v_total,
            coalesce(nullif(p_mock_outcome,''), 'pending')::public.payment_status, 'mock', 'order:' || v_order, v_is_test)
    returning id into v_payment;
  end if;

  if v_status = 'PENDING_RESTAURANT' then
    perform public._set_order_status(v_order, 'PENDING_RESTAURANT', 'customer', null);
  elsif v_status = 'CANCELLED' then
    update public.orders set cancel_reason = 'ชำระเงินไม่สำเร็จ', cancelled_by = 'customer' where id = v_order;
    perform public._set_order_status(v_order, 'CANCELLED', 'customer', 'ชำระเงินไม่สำเร็จ (Mock Failed)');
    perform public._release_coupon(v_order);  -- coupon usage and stock go back
  end if;
  perform public.log_event('ORDER_CREATED', v_order, jsonb_build_object('total', v_total, 'payment', p_mock_outcome));
  return jsonb_build_object('order_id', v_order, 'order_no', (select order_no from public.orders where id = v_order),
                            'status', (select status from public.orders where id = v_order), 'total', v_total, 'duplicate', false);
end $$;
revoke execute on function public._place_order(uuid, uuid, uuid, jsonb, text, public.payment_method, text, text, text) from public, anon, authenticated;

create or replace function public.place_order(p_restaurant uuid, p_address uuid, p_items jsonb, p_coupon_code text,
  p_payment_method public.payment_method, p_idempotency_key text, p_note text default null, p_mock_outcome text default 'paid')
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if (select status from public.profiles where id = auth.uid()) = 'suspended' then raise exception 'ACCOUNT_SUSPENDED'; end if;
  if p_mock_outcome not in ('paid','failed','pending') then raise exception 'VALIDATION_FAILED'; end if;
  perform public.rate_limit('place_order', 10, 60);
  return public._place_order(auth.uid(), p_restaurant, p_address, p_items, p_coupon_code, p_payment_method, p_idempotency_key, p_note, p_mock_outcome);
end $$;

create or replace function public.get_order_otp(p_order uuid) returns text
language sql stable security definer set search_path = '' as $$
  select s.delivery_otp from public.order_secrets s join public.orders o on o.id = s.order_id
  where o.id = p_order and o.customer_id = auth.uid() and o.status in ('RIDER_ASSIGNED','PICKED_UP','DELIVERING');
$$;

-- ---------- Merchant order actions ----------
create or replace function public.merchant_accept_order(p_order uuid, p_prep_minutes int default null) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null or not public.restaurant_perm(o.restaurant_id, 'accept_orders') then raise exception 'FORBIDDEN'; end if;
  if o.status <> 'PENDING_RESTAURANT' then raise exception 'INVALID_STATUS'; end if;
  if p_prep_minutes is not null and (p_prep_minutes < 1 or p_prep_minutes > 240) then raise exception 'VALIDATION_FAILED'; end if;
  update public.orders set prep_minutes = coalesce(p_prep_minutes, prep_minutes) where id = p_order;
  perform public._set_order_status(p_order, 'ACCEPTED', 'merchant', null);
end $$;

create or replace function public.merchant_start_preparing(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null or not public.restaurant_perm(o.restaurant_id, 'accept_orders') then raise exception 'FORBIDDEN'; end if;
  if o.status <> 'ACCEPTED' then raise exception 'INVALID_STATUS'; end if;
  perform public._set_order_status(p_order, 'PREPARING', 'merchant', null);
end $$;

-- Food ready -> immediately open the job to riders (READY_FOR_PICKUP -> SEARCHING_RIDER)
create or replace function public.merchant_mark_ready(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null or not public.restaurant_perm(o.restaurant_id, 'accept_orders') then raise exception 'FORBIDDEN'; end if;
  if o.status not in ('ACCEPTED','PREPARING') then raise exception 'INVALID_STATUS'; end if;
  perform public._set_order_status(p_order, 'READY_FOR_PICKUP', 'merchant', null);
  perform public._set_order_status(p_order, 'SEARCHING_RIDER', 'merchant', null);
end $$;

-- ---------- Refunds (mock) ----------
create or replace function public._refund_order(p_order uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; p public.payments;
begin
  select * into o from public.orders where id = p_order;
  select * into p from public.payments where order_id = p_order and status = 'paid' order by created_at desc limit 1;
  if p.id is null then return; end if;
  insert into public.refunds(payment_id, order_id, amount, reason, status, is_test, completed_at)
  values (p.id, p_order, p.amount, p_reason, case when p.provider = 'mock' then 'completed' else 'pending' end, p.is_test,
          case when p.provider = 'mock' then now() end);
  if p.provider = 'mock' then
    update public.payments set status = 'refunded', updated_at = now() where id = p.id;
    update public.orders set payment_status = 'refunded' where id = p_order;
  end if;
  insert into public.payment_transactions(payment_id, order_id, account, amount, description, is_test)
  values (p.id, p_order, 'customer_refund', -p.amount, 'คืนเงินลูกค้า: ' || p_reason, p.is_test);
end $$;
revoke execute on function public._refund_order(uuid, text) from public, anon, authenticated;

create or replace function public.merchant_reject_order(p_order uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null or not public.restaurant_perm(o.restaurant_id, 'accept_orders') then raise exception 'FORBIDDEN'; end if;
  if o.status <> 'PENDING_RESTAURANT' then raise exception 'INVALID_STATUS'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  update public.orders set cancel_reason = p_reason, cancelled_by = 'merchant' where id = p_order;
  perform public._set_order_status(p_order, 'REJECTED', 'merchant', p_reason);
  perform public._refund_order(p_order, 'ร้านปฏิเสธออเดอร์');
  perform public._release_coupon(p_order);
end $$;

-- ---------- Cancellation (status-aware) ----------
create or replace function public._release_coupon(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order;
  if o.coupon_id is not null then
    update public.coupons set used_count = greatest(used_count - 1, 0),
      budget_used = greatest(budget_used - (o.food_discount + o.delivery_discount), 0) where id = o.coupon_id;
  end if;
  update public.menu_items mi set stock_qty = mi.stock_qty + oi.quantity
    from public.order_items oi where oi.order_id = p_order and oi.menu_item_id = mi.id and mi.track_stock;
end $$;
revoke execute on function public._release_coupon(uuid) from public, anon, authenticated;

-- Who may cancel when:
--   customer: CREATED, PENDING_RESTAURANT only (afterwards via support)
--   merchant: ACCEPTED .. RIDER_ASSIGNED
--   admin:    any non-final status
-- If a rider was already assigned, the rider receives cancellation compensation (system setting).
create or replace function public.cancel_order(p_order uuid, p_reason text, p_as public.app_role) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_comp numeric := 0; v_allowed boolean := false;
begin
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  select * into o from public.orders where id = p_order for update;
  if o.id is null then raise exception 'NOT_FOUND'; end if;
  if o.status in ('DELIVERED','REJECTED','CANCELLED','REFUND_PENDING','REFUNDED') then raise exception 'INVALID_STATUS'; end if;
  if p_as = 'customer' then
    v_allowed := o.customer_id = auth.uid() and o.status in ('CREATED','PENDING_RESTAURANT');
  elsif p_as = 'merchant' then
    v_allowed := public.restaurant_perm(o.restaurant_id, 'accept_orders')
      and o.status in ('ACCEPTED','PREPARING','READY_FOR_PICKUP','SEARCHING_RIDER','RIDER_ASSIGNED');
  elsif p_as = 'admin' then
    v_allowed := public.is_admin();
  end if;
  if not v_allowed then raise exception 'CANCEL_NOT_ALLOWED'; end if;

  if o.rider_id is not null then
    v_comp := coalesce(case when o.status in ('PICKED_UP','DELIVERING') then public.setting_num('rider_cancel_comp_after_pickup')
                            else public.setting_num('rider_cancel_comp_after_assign') end, 0);
    update public.rider_assignments set status = 'cancelled', ended_at = now(), end_reason = p_reason
      where order_id = p_order and status = 'assigned';
    if v_comp > 0 then
      insert into public.delivery_records(order_id, rider_id, picked_up_at, rider_fee, cancel_compensation, is_test)
      values (p_order, o.rider_id, o.picked_up_at, 0, v_comp, o.is_test)
      on conflict (order_id) do update set cancel_compensation = excluded.cancel_compensation;
      insert into public.payment_transactions(order_id, rider_id, account, amount, description, is_test)
      values (p_order, o.rider_id, 'rider_payable', v_comp, 'ค่าชดเชยไรเดอร์จากงานถูกยกเลิก', o.is_test);
    end if;
  end if;
  update public.orders set cancel_reason = p_reason, cancelled_by = p_as where id = p_order;
  perform public._set_order_status(p_order, 'CANCELLED', p_as, p_reason);
  perform public._refund_order(p_order, p_reason);
  perform public._release_coupon(p_order);
  perform public.log_event('ORDER_CANCELLED', p_order, jsonb_build_object('by', p_as, 'rider_comp', v_comp));
  if p_as = 'admin' then
    perform public.log_audit('order.cancel', 'order', p_order::text, p_reason, to_jsonb(o), null);
  end if;
  return jsonb_build_object('rider_compensation', v_comp);
end $$;

-- ---------- Rider ----------
create or replace function public.rider_is_eligible(p_rider uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.riders r
    join public.user_roles ur on ur.user_id = r.user_id and ur.role = 'rider' and ur.status in ('active','approved')
    where r.user_id = p_rider and r.verification_status = 'approved' and not r.is_suspended and r.is_online)
  and not exists (select 1 from public.orders where rider_id = p_rider and status in ('RIDER_ASSIGNED','PICKED_UP','DELIVERING'));
$$;

create or replace function public.dispatch_radius_km(p_order uuid) returns numeric
language sql stable security definer set search_path = '' as $$
  select least(coalesce(public.setting_num('dispatch_max_radius_km'), 10),
    coalesce(public.setting_num('dispatch_initial_radius_km'), 3)
    + coalesce(public.setting_num('dispatch_radius_step_km'), 1)
      * floor(extract(epoch from (now() - coalesce(o.dispatch_started_at, now()))) / 60
              / greatest(coalesce(public.setting_num('dispatch_step_minutes'), 2), 0.1)))
  from public.orders o where o.id = p_order;
$$;

create or replace function public.rider_set_online(p_online boolean, p_lat double precision default null, p_lng double precision default null)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.riders;
begin
  select * into r from public.riders where user_id = auth.uid();
  if r.user_id is null then raise exception 'NOT_A_RIDER'; end if;
  if p_online and (r.verification_status <> 'approved' or r.is_suspended) then raise exception 'RIDER_NOT_APPROVED'; end if;
  update public.riders set is_online = p_online, updated_at = now() where user_id = auth.uid();
  if p_lat is not null and p_lng is not null then
    insert into public.rider_locations(rider_id, lat, lng, updated_at) values (auth.uid(), p_lat, p_lng, now())
    on conflict (rider_id) do update set lat = excluded.lat, lng = excluded.lng, is_simulated = false, updated_at = now();
  end if;
end $$;

create or replace function public.rider_update_location(p_lat double precision, p_lng double precision, p_heading double precision default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.riders where user_id = auth.uid()) then raise exception 'NOT_A_RIDER'; end if;
  if p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'VALIDATION_FAILED'; end if;
  perform public.rate_limit('rider_location', 120, 60);
  insert into public.rider_locations(rider_id, lat, lng, heading, updated_at) values (auth.uid(), p_lat, p_lng, p_heading, now())
  on conflict (rider_id) do update set lat = excluded.lat, lng = excluded.lng, heading = excluded.heading, is_simulated = false, updated_at = now();
end $$;

-- Jobs visible to the calling rider. Nearby riders see a job first; the circle widens over time.
-- Customer address is NOT revealed before acceptance (only distance & area).
create or replace function public.rider_available_jobs() returns table (
  order_id uuid, order_no text, restaurant_name text, restaurant_address text, pickup_lat double precision, pickup_lng double precision,
  distance_to_restaurant_km numeric, delivery_distance_km numeric, rider_fee numeric, estimated_minutes int, note text,
  dropoff_area text, waiting_since timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare loc public.rider_locations;
begin
  if not public.rider_is_eligible(auth.uid()) then return; end if;
  select * into loc from public.rider_locations where rider_id = auth.uid();
  if loc.rider_id is null then return; end if;
  return query
    select o.id, o.order_no, r.name, r.address_line, o.pickup_lat, o.pickup_lng,
      public.distance_km(loc.lat, loc.lng, o.pickup_lat, o.pickup_lng), o.distance_km, o.rider_fee,
      (ceil((public.distance_km(loc.lat, loc.lng, o.pickup_lat, o.pickup_lng) + o.distance_km)
            / greatest(coalesce(public.setting_num('avg_rider_speed_kmh'), 25), 1) * 60))::int,
      o.note, split_part(o.delivery_address->>'address_line', ' ', 1), o.dispatch_started_at
    from public.orders o join public.restaurants r on r.id = o.restaurant_id
    where o.status = 'SEARCHING_RIDER' and o.rider_id is null
      and not exists (select 1 from public.rider_job_declines d where d.order_id = o.id and d.rider_id = auth.uid())
      and public.distance_km(loc.lat, loc.lng, o.pickup_lat, o.pickup_lng) <= public.dispatch_radius_km(o.id)
    order by 7 asc, o.dispatch_started_at asc;
end $$;

-- Internal atomic claim. A single conditional UPDATE is the lock: only one rider can win.
create or replace function public._claim_job(p_order uuid, p_rider uuid, p_check_radius boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; loc public.rider_locations; o public.orders; v_dist numeric;
begin
  if not public.rider_is_eligible(p_rider) then raise exception 'RIDER_NOT_ELIGIBLE'; end if;
  select * into loc from public.rider_locations where rider_id = p_rider;
  select * into o from public.orders where id = p_order;
  if o.id is null then raise exception 'NOT_FOUND'; end if;
  v_dist := case when loc.rider_id is not null then public.distance_km(loc.lat, loc.lng, o.pickup_lat, o.pickup_lng) end;
  if p_check_radius and (v_dist is null or v_dist > public.dispatch_radius_km(p_order)) then raise exception 'OUT_OF_RANGE'; end if;

  update public.orders set rider_id = p_rider
  where id = p_order and status = 'SEARCHING_RIDER' and rider_id is null
  returning id into v_id;
  if v_id is null then raise exception 'JOB_ALREADY_TAKEN'; end if;

  insert into public.rider_assignments(order_id, rider_id, distance_to_restaurant_km) values (p_order, p_rider, v_dist);
  perform public._set_order_status(p_order, 'RIDER_ASSIGNED', 'rider', null);
  perform public.log_event('RIDER_ASSIGNED', p_order, jsonb_build_object('rider_id', p_rider));
  return jsonb_build_object('order_id', p_order, 'status', 'RIDER_ASSIGNED');
end $$;
revoke execute on function public._claim_job(uuid, uuid, boolean) from public, anon, authenticated;

create or replace function public.rider_accept_job(p_order uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  perform public.rate_limit('rider_accept', 30, 60);
  return public._claim_job(p_order, auth.uid(), true);
end $$;

create or replace function public.rider_decline_job(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.riders where user_id = auth.uid()) then raise exception 'NOT_A_RIDER'; end if;
  insert into public.rider_job_declines(order_id, rider_id) values (p_order, auth.uid()) on conflict do nothing;
end $$;

-- Pickup: RIDER_ASSIGNED -> PICKED_UP -> DELIVERING
create or replace function public.rider_confirm_pickup(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null or o.rider_id is distinct from auth.uid() then raise exception 'FORBIDDEN'; end if;
  if o.status <> 'RIDER_ASSIGNED' then raise exception 'INVALID_STATUS'; end if;
  perform public._set_order_status(p_order, 'PICKED_UP', 'rider', null);
  perform public._set_order_status(p_order, 'DELIVERING', 'rider', null);
end $$;

create or replace function public._complete_delivery(p_order uuid, p_otp_verified boolean, p_proof text) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_wait numeric := 0; v_rate numeric; v_grace numeric; v_wait_min numeric;
begin
  select * into o from public.orders where id = p_order for update;
  -- waiting compensation: minutes the rider waited at the restaurant beyond the grace period
  v_rate := public.setting_num('rider_wait_fee_per_min'); v_grace := coalesce(public.setting_num('rider_wait_grace_min'), 0);
  if v_rate is not null and o.assigned_at is not null and o.picked_up_at is not null and o.ready_at is not null then
    v_wait_min := greatest(extract(epoch from (o.picked_up_at - greatest(o.assigned_at, o.ready_at))) / 60 - v_grace, 0);
    v_wait := round(floor(v_wait_min) * v_rate, 2);
  end if;
  perform public._set_order_status(p_order, 'DELIVERED', 'rider', null);
  update public.orders set payment_status = case when payment_method = 'cod' then 'paid' else payment_status end where id = p_order;
  update public.rider_assignments set status = 'completed', ended_at = now() where order_id = p_order and status = 'assigned';
  insert into public.delivery_records(order_id, rider_id, picked_up_at, delivered_at, otp_verified, proof_photo_path, rider_fee, wait_compensation, is_test)
  values (p_order, o.rider_id, o.picked_up_at, now(), p_otp_verified, p_proof, o.rider_fee, v_wait, o.is_test)
  on conflict (order_id) do update set delivered_at = now(), otp_verified = excluded.otp_verified, rider_fee = excluded.rider_fee,
    wait_compensation = excluded.wait_compensation;
  update public.menu_items mi set sold_count = sold_count + oi.quantity from public.order_items oi
    where oi.order_id = p_order and oi.menu_item_id = mi.id;
  -- ledger: collected money is mostly owed to others; it is NOT platform revenue
  insert into public.payment_transactions(order_id, restaurant_id, rider_id, account, amount, description, is_test) values
    (p_order, o.restaurant_id, null, 'delivery_fee_collected', o.delivery_fee - o.delivery_discount, 'ค่าส่งที่เก็บจากลูกค้า', o.is_test),
    (p_order, null, o.rider_id, 'rider_payable', o.rider_fee + v_wait, 'ค่ารอบไรเดอร์' || case when v_wait > 0 then ' + ค่ารอ' else '' end, o.is_test),
    (p_order, o.restaurant_id, null, 'merchant_payable',
      (o.food_subtotal - o.food_discount) - case when o.delivery_discount_sponsor = 'merchant' then o.delivery_discount else 0 end,
      'ยอดค่าอาหารที่ต้องโอนให้ร้าน (หักคูปองส่งฟรีที่ร้านสนับสนุน)', o.is_test);
  if o.delivery_discount > 0 then
    insert into public.payment_transactions(order_id, restaurant_id, account, amount, description, is_test)
    values (p_order, o.restaurant_id, 'delivery_sponsorship', o.delivery_discount,
      'ส่วนลดค่าส่งสนับสนุนโดย ' || coalesce(o.delivery_discount_sponsor, '-') || ' (ไรเดอร์ได้ค่ารอบเต็ม)', o.is_test);
  end if;
end $$;
revoke execute on function public._complete_delivery(uuid, boolean, text) from public, anon, authenticated;

create or replace function public.rider_confirm_delivery(p_order uuid, p_otp text default null, p_proof_path text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_otp text; v_require boolean;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null or o.rider_id is distinct from auth.uid() then raise exception 'FORBIDDEN'; end if;
  if o.status not in ('PICKED_UP','DELIVERING') then raise exception 'INVALID_STATUS'; end if;
  perform public.rate_limit('otp_attempt:' || p_order, 5, 300);
  v_require := coalesce(public.setting('require_delivery_otp') #>> '{}', 'true') = 'true';
  select delivery_otp into v_otp from public.order_secrets where order_id = p_order;
  if v_require and (p_otp is null or p_otp <> v_otp) then raise exception 'OTP_INVALID'; end if;
  perform public._complete_delivery(p_order, p_otp is not null and p_otp = v_otp, p_proof_path);
end $$;

-- ---------- Reviews ----------
create or replace function public.submit_review(p_order uuid, p_restaurant_rating int, p_rider_rating int, p_comment text) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order;
  if o.id is null or o.customer_id <> auth.uid() then raise exception 'FORBIDDEN'; end if;
  if o.status <> 'DELIVERED' then raise exception 'ORDER_NOT_DELIVERED'; end if;
  if p_restaurant_rating not between 1 and 5 or (p_rider_rating is not null and p_rider_rating not between 1 and 5) then raise exception 'VALIDATION_FAILED'; end if;
  insert into public.reviews(order_id, customer_id, restaurant_id, rider_id, restaurant_rating, rider_rating, comment)
  values (p_order, auth.uid(), o.restaurant_id, o.rider_id, p_restaurant_rating, p_rider_rating, left(p_comment, 1000));
  update public.restaurants set rating_count = s.c, rating_avg = s.a from
    (select count(*) c, round(avg(restaurant_rating), 2) a from public.reviews where restaurant_id = o.restaurant_id and not is_hidden) s
    where id = o.restaurant_id;
  if o.rider_id is not null and p_rider_rating is not null then
    update public.riders set rating_count = s.c, rating_avg = s.a from
      (select count(rider_rating) c, round(avg(rider_rating), 2) a from public.reviews where rider_id = o.rider_id) s
      where user_id = o.rider_id;
  end if;
exception when unique_violation then raise exception 'ALREADY_REVIEWED';
end $$;

-- ---------- Merchant staff ----------
create or replace function public.merchant_add_staff(p_restaurant uuid, p_email text, p_permissions text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if not exists (select 1 from public.restaurants where id = p_restaurant and owner_id = auth.uid()) then raise exception 'FORBIDDEN'; end if;
  select id into v_user from public.profiles where lower(email) = lower(trim(p_email));
  if v_user is null then raise exception 'USER_NOT_FOUND'; end if;
  if v_user = auth.uid() then raise exception 'VALIDATION_FAILED'; end if;
  insert into public.merchant_staff(restaurant_id, user_id, permissions) values (p_restaurant, v_user, p_permissions)
  on conflict (restaurant_id, user_id) do update set permissions = excluded.permissions, is_active = true;
  insert into public.user_roles(user_id, role, status) values (v_user, 'merchant', 'active')
  on conflict (user_id, role) do update set status = case when public.user_roles.status in ('pending','rejected') then 'active'::public.account_status else public.user_roles.status end;
end $$;

create or replace function public.merchant_remove_staff(p_staff uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.merchant_staff s set is_active = false
  where s.id = p_staff and exists (select 1 from public.restaurants r where r.id = s.restaurant_id and r.owner_id = auth.uid());
  if not found then raise exception 'FORBIDDEN'; end if;
end $$;

-- ---------- Merchant promotions & coupons ----------
create or replace function public.merchant_save_promotion(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_rest uuid := (p->>'restaurant_id')::uuid; v_kind text := p->>'kind'; v_sponsored boolean;
begin
  if not public.restaurant_perm(v_rest, 'manage_menu') then raise exception 'FORBIDDEN'; end if;
  if v_kind not in ('menu_discount','bundle','order_discount','sponsored_listing','banner','featured_area','timed_promo') then raise exception 'VALIDATION_FAILED'; end if;
  if coalesce(trim(p->>'title'), '') = '' then raise exception 'VALIDATION_FAILED'; end if;
  if (p->>'discount_type') = 'percent' and ((p->>'discount_value')::numeric <= 0 or (p->>'discount_value')::numeric > 100) then raise exception 'VALIDATION_FAILED'; end if;
  v_sponsored := v_kind in ('sponsored_listing','banner','featured_area');
  insert into public.promotions(id, restaurant_id, kind, title, description, discount_type, discount_value, min_order_amount,
    menu_item_ids, starts_at, ends_at, is_sponsored, approval_status, is_active)
  values (coalesce((p->>'id')::uuid, gen_random_uuid()), v_rest, v_kind, p->>'title', p->>'description', p->>'discount_type',
    (p->>'discount_value')::numeric, (p->>'min_order_amount')::numeric,
    (select array_agg(x::uuid) from jsonb_array_elements_text(coalesce(p->'menu_item_ids','[]')) x),
    coalesce((p->>'starts_at')::timestamptz, now()), (p->>'ends_at')::timestamptz, v_sponsored,
    case when v_sponsored then 'pending' else 'approved' end, coalesce((p->>'is_active')::boolean, true))
  on conflict (id) do update set title = excluded.title, description = excluded.description, discount_type = excluded.discount_type,
    discount_value = excluded.discount_value, min_order_amount = excluded.min_order_amount, menu_item_ids = excluded.menu_item_ids,
    starts_at = excluded.starts_at, ends_at = excluded.ends_at, is_active = excluded.is_active
    where public.promotions.restaurant_id = v_rest
  returning id into v_id;
  if v_id is null then raise exception 'FORBIDDEN'; end if;
  return v_id;
end $$;

create or replace function public.merchant_create_coupon(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_rest uuid := (p->>'restaurant_id')::uuid;
begin
  if not public.restaurant_perm(v_rest, 'manage_menu') then raise exception 'FORBIDDEN'; end if;
  if coalesce(trim(p->>'code'), '') !~ '^[A-Za-z0-9_-]{4,20}$' then raise exception 'COUPON_CODE_INVALID'; end if;
  if (p->>'coupon_type') not in ('food_percent','food_fixed','free_delivery','delivery_fixed') then raise exception 'VALIDATION_FAILED'; end if;
  if (p->>'coupon_type') = 'free_delivery' and (p->>'budget_total') is null then raise exception 'BUDGET_REQUIRED'; end if;
  insert into public.coupons(code, restaurant_id, sponsor, coupon_type, value, max_discount, min_order_amount, budget_total,
    usage_limit, per_user_limit, starts_at, ends_at)
  values (upper(trim(p->>'code')), v_rest, 'merchant', p->>'coupon_type', coalesce((p->>'value')::numeric, 0), (p->>'max_discount')::numeric,
    coalesce((p->>'min_order_amount')::numeric, 0), (p->>'budget_total')::numeric, (p->>'usage_limit')::int,
    coalesce((p->>'per_user_limit')::int, 1), coalesce((p->>'starts_at')::timestamptz, now()), (p->>'ends_at')::timestamptz)
  returning id into v_id;
  return v_id;
exception when unique_violation then raise exception 'COUPON_CODE_TAKEN';
end $$;

create or replace function public.merchant_toggle_coupon(p_coupon uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.coupons set is_active = p_active where id = p_coupon and restaurant_id is not null
    and public.restaurant_perm(restaurant_id, 'manage_menu');
  if not found then raise exception 'FORBIDDEN'; end if;
end $$;

-- ---------- Support ----------
create or replace function public.create_support_ticket(p_role public.app_role, p_category text, p_subject text, p_body text, p_order uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  perform public.rate_limit('support_ticket', 5, 3600);
  if coalesce(trim(p_subject), '') = '' or coalesce(trim(p_body), '') = '' then raise exception 'VALIDATION_FAILED'; end if;
  if p_order is not null and not exists (select 1 from public.orders o where o.id = p_order and
     (o.customer_id = auth.uid() or o.rider_id = auth.uid() or public.is_restaurant_member(o.restaurant_id))) then
    raise exception 'FORBIDDEN'; end if;
  insert into public.support_tickets(ticket_no, created_by, role, order_id, category, subject)
  values ('T' || nextval('public.ticket_no_seq'), auth.uid(), p_role, p_order, p_category, left(p_subject, 200)) returning id into v_id;
  insert into public.support_messages(ticket_id, sender_id, is_staff, body) values (v_id, auth.uid(), false, p_body);
  return v_id;
end $$;

create or replace function public.add_support_message(p_ticket uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.support_tickets; v_staff boolean := public.is_admin();
begin
  select * into t from public.support_tickets where id = p_ticket;
  if t.id is null or (t.created_by <> auth.uid() and not v_staff) then raise exception 'FORBIDDEN'; end if;
  perform public.rate_limit('support_msg', 30, 600);
  insert into public.support_messages(ticket_id, sender_id, is_staff, body) values (p_ticket, auth.uid(), v_staff, p_body);
  update public.support_tickets set updated_at = now(),
    status = case when v_staff then 'waiting_user'::public.ticket_status when status in ('resolved','closed','waiting_user') then 'open' else status end
  where id = p_ticket;
  if v_staff then
    insert into public.notifications(user_id, event, title, body, link)
    values (t.created_by, 'SUPPORT_REPLY', 'ทีม IM ตอบกลับเรื่อง ' || t.ticket_no, left(p_body, 140), '/' || t.role || '/support');
  end if;
end $$;

-- ---------- Admin ----------
create or replace function public.admin_review_restaurant(p_restaurant uuid, p_decision text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.restaurants; v_trial_days int := coalesce(public.setting_num('merchant_trial_days'), 30)::int;
        v_fee numeric := public.setting_num('merchant_monthly_fee');
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_decision not in ('approved','needs_revision','rejected') then raise exception 'VALIDATION_FAILED'; end if;
  if p_decision <> 'approved' and coalesce(trim(p_note), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  select * into r from public.restaurants where id = p_restaurant for update;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  if v_fee is null then raise exception 'MONTHLY_FEE_NOT_SET'; end if;
  update public.restaurants set verification_status = p_decision::public.verification_status, verification_note = p_note,
    verified_at = case when p_decision = 'approved' then now() else verified_at end, updated_at = now() where id = p_restaurant;
  update public.restaurant_documents set status = case when p_decision = 'approved' then 'approved'::public.verification_status else status end
    where restaurant_id = p_restaurant;
  update public.user_roles set status = case p_decision when 'approved' then 'active' when 'rejected' then 'rejected' else 'pending' end::public.account_status,
    granted_by = auth.uid() where user_id = r.owner_id and role = 'merchant';
  if p_decision = 'approved' then
    -- trial starts at approval (the moment the shop can really operate)
    insert into public.subscriptions(restaurant_id, status, monthly_fee, trial_start, trial_end)
    values (p_restaurant, 'trial', v_fee, now(), now() + make_interval(days => v_trial_days))
    on conflict (restaurant_id) do nothing;
  end if;
  insert into public.notifications(user_id, audience, event, title, body, link)
  values (r.owner_id, 'merchant', 'RESTAURANT_REVIEWED',
    case p_decision when 'approved' then 'ร้านของคุณผ่านการอนุมัติแล้ว' when 'rejected' then 'ร้านไม่ผ่านการอนุมัติ' else 'กรุณาแก้ไขเอกสาร' end,
    coalesce(p_note, 'เริ่มทดลองใช้ฟรี ' || v_trial_days || ' วัน'), '/merchant');
  perform public.log_audit('restaurant.review.' || p_decision, 'restaurant', p_restaurant::text, p_note,
    jsonb_build_object('verification_status', r.verification_status), jsonb_build_object('verification_status', p_decision));
end $$;

create or replace function public.admin_review_rider(p_rider uuid, p_decision text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.riders;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_decision not in ('approved','needs_revision','rejected') then raise exception 'VALIDATION_FAILED'; end if;
  if p_decision <> 'approved' and coalesce(trim(p_note), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  select * into r from public.riders where user_id = p_rider for update;
  if r.user_id is null then raise exception 'NOT_FOUND'; end if;
  update public.riders set verification_status = p_decision::public.verification_status, verification_note = p_note,
    verified_at = case when p_decision = 'approved' then now() else verified_at end, updated_at = now() where user_id = p_rider;
  update public.rider_documents set status = case when p_decision = 'approved' then 'approved'::public.verification_status else status end where rider_id = p_rider;
  update public.user_roles set status = case p_decision when 'approved' then 'active' when 'rejected' then 'rejected' else 'pending' end::public.account_status,
    granted_by = auth.uid() where user_id = p_rider and role = 'rider';
  insert into public.notifications(user_id, audience, event, title, body, link)
  values (p_rider, 'rider', 'RIDER_REVIEWED',
    case p_decision when 'approved' then 'บัญชีไรเดอร์ผ่านการอนุมัติ เปิดรับงานได้แล้ว' when 'rejected' then 'บัญชีไรเดอร์ไม่ผ่านการอนุมัติ' else 'เอกสารไม่ครบ กรุณาแก้ไข' end,
    p_note, '/rider');
  perform public.log_audit('rider.review.' || p_decision, 'rider', p_rider::text, p_note,
    jsonb_build_object('verification_status', r.verification_status), jsonb_build_object('verification_status', p_decision));
end $$;

create or replace function public.admin_set_restaurant_status(p_restaurant uuid, p_status public.restaurant_status, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.restaurants;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  select * into r from public.restaurants where id = p_restaurant for update;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  if p_status = 'open' and not public.subscription_valid(p_restaurant) then raise exception 'SUBSCRIPTION_EXPIRED'; end if;
  update public.restaurants set status = p_status, is_accepting_orders = (p_status = 'open'), updated_at = now() where id = p_restaurant;
  update public.user_roles set status = case when p_status = 'suspended' then 'suspended' else 'active' end::public.account_status
    where user_id = r.owner_id and role = 'merchant' and r.verification_status = 'approved';
  perform public.log_audit('restaurant.status', 'restaurant', p_restaurant::text, p_reason,
    jsonb_build_object('status', r.status), jsonb_build_object('status', p_status));
end $$;

create or replace function public.admin_set_rider_suspended(p_rider uuid, p_suspended boolean, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.riders;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  select * into r from public.riders where user_id = p_rider for update;
  if r.user_id is null then raise exception 'NOT_FOUND'; end if;
  update public.riders set is_suspended = p_suspended, is_online = case when p_suspended then false else is_online end, updated_at = now()
    where user_id = p_rider;
  update public.user_roles set status = case when p_suspended then 'suspended' else 'active' end::public.account_status
    where user_id = p_rider and role = 'rider' and r.verification_status = 'approved';
  perform public.log_audit(case when p_suspended then 'rider.suspend' else 'rider.unsuspend' end, 'rider', p_rider::text, p_reason,
    jsonb_build_object('is_suspended', r.is_suspended), jsonb_build_object('is_suspended', p_suspended));
end $$;

create or replace function public.admin_set_customer_status(p_user uuid, p_status public.account_status, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_old public.account_status;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_status not in ('active','suspended') or coalesce(trim(p_reason), '') = '' then raise exception 'VALIDATION_FAILED'; end if;
  select status into v_old from public.profiles where id = p_user;
  update public.profiles set status = p_status, updated_at = now() where id = p_user;
  perform public.log_audit('customer.status', 'profile', p_user::text, p_reason, jsonb_build_object('status', v_old), jsonb_build_object('status', p_status));
end $$;

create or replace function public.admin_update_setting(p_key text, p_value jsonb, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_old jsonb;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  if p_key = 'environment' then raise exception 'SETTING_LOCKED'; end if;  -- environment is set by deployment, not the UI
  select value into v_old from public.system_settings where key = p_key for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_value is not null and jsonb_typeof(p_value) = 'number' and (p_value #>> '{}')::numeric < 0 then raise exception 'VALIDATION_FAILED'; end if;
  update public.system_settings set value = p_value, updated_by = auth.uid(), updated_at = now() where key = p_key;
  perform public.log_audit('setting.update', 'system_setting', p_key, p_reason, jsonb_build_object('value', v_old), jsonb_build_object('value', p_value));
end $$;

create or replace function public.admin_save_zone(p jsonb, p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_old jsonb;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if coalesce(trim(p->>'name'), '') = '' or (p->>'radius_km') is null then raise exception 'VALIDATION_FAILED'; end if;
  if coalesce((p->>'is_active')::boolean, false) and ((p->>'center_lat') is null or (p->>'center_lng') is null) then
    raise exception 'ZONE_CENTER_REQUIRED'; end if;
  if (p->>'id') is not null then select to_jsonb(z) into v_old from public.service_zones z where id = (p->>'id')::uuid; end if;
  insert into public.service_zones(id, name, center_lat, center_lng, radius_km, max_delivery_km, min_rider_fee, is_active)
  values (coalesce((p->>'id')::uuid, gen_random_uuid()), p->>'name', (p->>'center_lat')::float8, (p->>'center_lng')::float8,
    (p->>'radius_km')::numeric, (p->>'max_delivery_km')::numeric, (p->>'min_rider_fee')::numeric, coalesce((p->>'is_active')::boolean, false))
  on conflict (id) do update set name = excluded.name, center_lat = excluded.center_lat, center_lng = excluded.center_lng,
    radius_km = excluded.radius_km, max_delivery_km = excluded.max_delivery_km, min_rider_fee = excluded.min_rider_fee,
    is_active = excluded.is_active, updated_at = now()
  returning id into v_id;
  perform public.log_audit('zone.save', 'service_zone', v_id::text, p_reason, v_old, p);
  return v_id;
end $$;

create or replace function public.admin_review_promotion(p_promotion uuid, p_decision text, p_fee numeric, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare pr public.promotions;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_decision not in ('approved','rejected','disabled') then raise exception 'VALIDATION_FAILED'; end if;
  select * into pr from public.promotions where id = p_promotion for update;
  if pr.id is null then raise exception 'NOT_FOUND'; end if;
  update public.promotions set approval_status = case when p_decision = 'disabled' then approval_status else p_decision end,
    is_active = p_decision <> 'disabled' and p_decision <> 'rejected', sponsored_fee = coalesce(p_fee, sponsored_fee) where id = p_promotion;
  if p_decision = 'approved' and pr.is_sponsored and coalesce(p_fee, 0) > 0 then
    insert into public.payment_transactions(restaurant_id, account, amount, description, is_test)
    values (pr.restaurant_id, 'ads_revenue', p_fee, 'ค่าพื้นที่สนับสนุน: ' || pr.title, public.is_test_mode());
  end if;
  perform public.log_audit('promotion.' || p_decision, 'promotion', p_promotion::text, p_reason, to_jsonb(pr), null);
end $$;

create or replace function public.admin_update_ticket(p_ticket uuid, p_status public.ticket_status, p_assign uuid, p_priority text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  update public.support_tickets set status = coalesce(p_status, status), assigned_to = coalesce(p_assign, assigned_to),
    priority = coalesce(p_priority, priority), updated_at = now() where id = p_ticket;
  perform public.log_audit('ticket.update', 'support_ticket', p_ticket::text, null, null,
    jsonb_build_object('status', p_status, 'assigned_to', p_assign, 'priority', p_priority));
end $$;

create or replace function public.admin_mark_rider_payout_paid(p_rider uuid, p_reason text) returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  update public.delivery_records set payout_status = 'paid', paid_at = now() where rider_id = p_rider and payout_status = 'pending';
  get diagnostics v_n = row_count;
  perform public.log_audit('rider.payout.mark_paid', 'rider', p_rider::text, p_reason, null, jsonb_build_object('records', v_n));
  return v_n;
end $$;

create or replace function public.admin_add_expense(p_category text, p_amount numeric, p_date date, p_note text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  insert into public.operating_expenses(category, amount, incurred_on, note, is_test, created_by)
  values (p_category, p_amount, coalesce(p_date, current_date), p_note, public.is_test_mode(), auth.uid()) returning id into v_id;
  insert into public.payment_transactions(account, amount, description, is_test)
  values ('operating_expense', -p_amount, p_category || coalesce(': ' || p_note, ''), public.is_test_mode());
  perform public.log_audit('expense.add', 'operating_expense', v_id::text, p_note, null, jsonb_build_object('amount', p_amount));
  return v_id;
end $$;

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_today timestamptz := date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  return jsonb_build_object(
    'restaurants_total', (select count(*) from public.restaurants),
    'restaurants_active', (select count(*) from public.restaurants where status = 'open'),
    'restaurants_pending', (select count(*) from public.restaurants where verification_status in ('pending','needs_revision') and submitted_at is not null),
    'restaurants_expired', (select count(*) from public.subscriptions where status = 'expired'),
    'riders_total', (select count(*) from public.riders),
    'riders_online', (select count(*) from public.riders where is_online),
    'riders_pending', (select count(*) from public.riders where verification_status in ('pending','needs_revision')),
    'customers_total', (select count(*) from public.user_roles where role = 'customer'),
    'orders_today', (select count(*) from public.orders where placed_at >= v_today),
    'orders_in_progress', (select count(*) from public.orders where status in ('PENDING_RESTAURANT','ACCEPTED','PREPARING','READY_FOR_PICKUP','SEARCHING_RIDER','RIDER_ASSIGNED','PICKED_UP','DELIVERING')),
    'orders_delivered_today', (select count(*) from public.orders where status = 'DELIVERED' and delivered_at >= v_today),
    'orders_cancelled_today', (select count(*) from public.orders where status in ('CANCELLED','REJECTED') and cancelled_at >= v_today),
    'searching_rider', (select count(*) from public.orders where status = 'SEARCHING_RIDER'),
    'subscription_revenue', (select coalesce(sum(amount), 0) from public.payment_transactions where account = 'subscription_revenue'),
    'ads_revenue', (select coalesce(sum(amount), 0) from public.payment_transactions where account = 'ads_revenue'),
    'expenses', (select coalesce(sum(amount), 0) from public.operating_expenses),
    'open_tickets', (select count(*) from public.support_tickets where status in ('open','in_progress')),
    'errors_24h', (select count(*) from public.event_logs where level = 'error' and created_at > now() - interval '24 hours'),
    'test_mode', public.is_test_mode(),
    'orders_7d', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'count',
        (select count(*) from public.orders o where (o.placed_at at time zone 'Asia/Bangkok')::date = d::date)) order by d), '[]')
       from generate_series((now() at time zone 'Asia/Bangkok')::date - 6, (now() at time zone 'Asia/Bangkok')::date, interval '1 day') d)
  );
end $$;

-- Financial summary. Platform revenue = subscription + ads + addon ONLY.
-- Money collected for merchants and riders is a liability, never revenue.
create or replace function public.admin_financial_summary(p_from timestamptz, p_to timestamptz, p_test boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select jsonb_object_agg(account, total) into v from (
    select account::text, sum(amount) total from public.payment_transactions
    where created_at >= p_from and created_at < p_to and is_test = p_test group by account) s;
  v := coalesce(v, '{}'::jsonb);
  return v || jsonb_build_object(
    'platform_revenue', coalesce((v->>'subscription_revenue')::numeric, 0) + coalesce((v->>'ads_revenue')::numeric, 0) + coalesce((v->>'addon_revenue')::numeric, 0),
    'operating_expenses', coalesce((select sum(amount) from public.operating_expenses where incurred_on >= p_from::date and incurred_on < p_to::date and is_test = p_test), 0),
    'platform_sponsored_delivery', coalesce((select sum(delivery_discount) from public.orders where delivery_discount_sponsor = 'platform' and status = 'DELIVERED'
        and delivered_at >= p_from and delivered_at < p_to and is_test = p_test), 0),
    'merchant_sales', coalesce((select sum(food_subtotal - food_discount) from public.orders where status = 'DELIVERED' and delivered_at >= p_from and delivered_at < p_to and is_test = p_test), 0),
    'orders_delivered', (select count(*) from public.orders where status = 'DELIVERED' and delivered_at >= p_from and delivered_at < p_to and is_test = p_test),
    'rider_payout_pending', coalesce((select sum(rider_fee + wait_compensation + cancel_compensation) from public.delivery_records where payout_status = 'pending' and is_test = p_test), 0),
    'rider_payout_paid', coalesce((select sum(rider_fee + wait_compensation + cancel_compensation) from public.delivery_records where payout_status = 'paid' and is_test = p_test
        and paid_at >= p_from and paid_at < p_to), 0),
    'refunds', coalesce((select sum(amount) from public.refunds where created_at >= p_from and created_at < p_to and is_test = p_test), 0),
    'is_test', p_test);
end $$;
