-- =====================================================================
-- IM — 0005 Admin staff management, review moderation, order contact info
-- =====================================================================

-- Only an existing admin with level owner/manager can grant admin; never via sign-up.
create or replace function public.admin_grant_admin(p_email text, p_level text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if not exists (select 1 from public.admin_users where user_id = auth.uid() and is_active and admin_level in ('owner','manager')) or not public.is_admin() then
    raise exception 'FORBIDDEN'; end if;
  if p_level not in ('manager','finance','support','staff') then raise exception 'VALIDATION_FAILED'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  select id into v_user from public.profiles where lower(email) = lower(trim(p_email));
  if v_user is null then raise exception 'USER_NOT_FOUND'; end if;
  insert into public.user_roles(user_id, role, status, granted_by) values (v_user, 'admin', 'active', auth.uid())
  on conflict (user_id, role) do update set status = 'active', granted_by = auth.uid();
  insert into public.admin_users(user_id, admin_level, is_active) values (v_user, p_level, true)
  on conflict (user_id) do update set admin_level = excluded.admin_level, is_active = true;
  perform public.log_audit('admin.grant', 'profile', v_user::text, p_reason, null, jsonb_build_object('level', p_level));
end $$;

create or replace function public.admin_revoke_admin(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admin_users where user_id = auth.uid() and is_active and admin_level in ('owner','manager')) then
    raise exception 'FORBIDDEN'; end if;
  if p_user = auth.uid() then raise exception 'VALIDATION_FAILED'; end if;
  if exists (select 1 from public.admin_users where user_id = p_user and admin_level = 'owner') then raise exception 'FORBIDDEN'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  update public.admin_users set is_active = false where user_id = p_user;
  update public.user_roles set status = 'suspended' where user_id = p_user and role = 'admin';
  update public.profiles set active_role = 'customer' where id = p_user and active_role = 'admin';
  perform public.log_audit('admin.revoke', 'profile', p_user::text, p_reason, null, null);
end $$;

create or replace function public.admin_hide_review(p_review uuid, p_hidden boolean, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_rest uuid;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  update public.reviews set is_hidden = p_hidden where id = p_review returning restaurant_id into v_rest;
  if v_rest is null then raise exception 'NOT_FOUND'; end if;
  update public.restaurants set rating_count = s.c, rating_avg = coalesce(s.a, 0) from
    (select count(*) c, round(avg(restaurant_rating), 2) a from public.reviews where restaurant_id = v_rest and not is_hidden) s
    where id = v_rest;
  perform public.log_audit(case when p_hidden then 'review.hide' else 'review.unhide' end, 'review', p_review::text, p_reason, null, null);
end $$;

-- Contact details of the other parties in an order, only for people involved in it (and admins).
create or replace function public.order_parties(p_order uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o public.orders; v_me uuid := auth.uid(); v_is_customer boolean; v_is_rider boolean; v_is_merchant boolean; v_admin boolean := public.is_admin();
        v_live boolean;
begin
  select * into o from public.orders where id = p_order;
  if o.id is null then raise exception 'NOT_FOUND'; end if;
  v_is_customer := o.customer_id = v_me; v_is_rider := o.rider_id = v_me;
  v_is_merchant := public.restaurant_perm(o.restaurant_id, 'view_orders');
  if not (v_is_customer or v_is_rider or v_is_merchant or v_admin) then raise exception 'FORBIDDEN'; end if;
  v_live := o.status in ('RIDER_ASSIGNED','PICKED_UP','DELIVERING');
  return jsonb_build_object(
    'restaurant', (select jsonb_build_object('name', r.name, 'phone', r.phone, 'address', r.address_line, 'lat', r.lat, 'lng', r.lng)
                   from public.restaurants r where r.id = o.restaurant_id),
    'rider', case when o.rider_id is not null and (v_is_customer or v_is_merchant or v_admin or v_is_rider) then
               (select jsonb_build_object('name', rd.full_name, 'phone', case when v_live or v_admin then rd.phone end,
                  'vehicle', rd.vehicle, 'plate', rd.license_plate, 'rating', rd.rating_avg)
                from public.riders rd where rd.user_id = o.rider_id) end,
    -- customer phone only while the delivery is live (privacy) or for admins
    'customer', case when v_is_rider or v_is_merchant or v_admin then
               (select jsonb_build_object('name', coalesce(o.delivery_address->>'contact_name', p.full_name),
                  'phone', case when (v_is_rider and v_live) or v_admin then coalesce(o.delivery_address->>'contact_phone', p.phone) end)
                from public.profiles p where p.id = o.customer_id) end
  );
end $$;

-- Merchant dashboard numbers (Bangkok day boundaries)
create or replace function public.merchant_stats(p_restaurant uuid, p_days int default 1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_from timestamptz := (date_trunc('day', now() at time zone 'Asia/Bangkok') - make_interval(days => greatest(p_days, 1) - 1)) at time zone 'Asia/Bangkok';
begin
  if not (public.restaurant_perm(p_restaurant, 'view_reports') or public.restaurant_perm(p_restaurant, 'view_orders')) then raise exception 'FORBIDDEN'; end if;
  return jsonb_build_object(
    'sales', coalesce((select sum(food_subtotal - food_discount) from public.orders where restaurant_id = p_restaurant and status = 'DELIVERED' and placed_at >= v_from), 0),
    'orders', (select count(*) from public.orders where restaurant_id = p_restaurant and placed_at >= v_from and status <> 'CREATED'),
    'new', (select count(*) from public.orders where restaurant_id = p_restaurant and status = 'PENDING_RESTAURANT'),
    'preparing', (select count(*) from public.orders where restaurant_id = p_restaurant and status in ('ACCEPTED','PREPARING')),
    'ready', (select count(*) from public.orders where restaurant_id = p_restaurant and status in ('READY_FOR_PICKUP','SEARCHING_RIDER','RIDER_ASSIGNED')),
    'completed', (select count(*) from public.orders where restaurant_id = p_restaurant and status = 'DELIVERED' and placed_at >= v_from),
    'cancelled', (select count(*) from public.orders where restaurant_id = p_restaurant and status in ('CANCELLED','REJECTED') and placed_at >= v_from),
    'top_items', (select coalesce(jsonb_agg(t), '[]') from (select oi.item_name name, sum(oi.quantity) qty, sum(oi.line_total) total
        from public.order_items oi join public.orders o on o.id = oi.order_id
        where o.restaurant_id = p_restaurant and o.status = 'DELIVERED' and o.placed_at >= v_from
        group by oi.item_name order by 2 desc limit 5) t),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'sales',
        coalesce((select sum(food_subtotal - food_discount) from public.orders o where o.restaurant_id = p_restaurant and o.status = 'DELIVERED'
                  and (o.placed_at at time zone 'Asia/Bangkok')::date = d::date), 0),
        'orders', (select count(*) from public.orders o where o.restaurant_id = p_restaurant and o.status <> 'CREATED'
                  and (o.placed_at at time zone 'Asia/Bangkok')::date = d::date)) order by d), '[]')
       from generate_series((now() at time zone 'Asia/Bangkok')::date - (greatest(p_days, 1) - 1), (now() at time zone 'Asia/Bangkok')::date, interval '1 day') d)
  );
end $$;

-- Rider earnings summary (Bangkok day/week/month)
create or replace function public.rider_earnings() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_day timestamptz := date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
        v_week timestamptz := date_trunc('week', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
        v_month timestamptz := date_trunc('month', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
begin
  if not exists (select 1 from public.riders where user_id = auth.uid()) then raise exception 'NOT_A_RIDER'; end if;
  return jsonb_build_object(
    'today', coalesce((select sum(rider_fee + wait_compensation + cancel_compensation) from public.delivery_records where rider_id = auth.uid() and created_at >= v_day), 0),
    'week', coalesce((select sum(rider_fee + wait_compensation + cancel_compensation) from public.delivery_records where rider_id = auth.uid() and created_at >= v_week), 0),
    'month', coalesce((select sum(rider_fee + wait_compensation + cancel_compensation) from public.delivery_records where rider_id = auth.uid() and created_at >= v_month), 0),
    'trips_today', (select count(*) from public.delivery_records where rider_id = auth.uid() and delivered_at >= v_day),
    'trips_month', (select count(*) from public.delivery_records where rider_id = auth.uid() and delivered_at >= v_month),
    'km_today', coalesce((select sum(o.distance_km) from public.delivery_records d join public.orders o on o.id = d.order_id where d.rider_id = auth.uid() and d.delivered_at >= v_day), 0),
    'pending', coalesce((select sum(rider_fee + wait_compensation + cancel_compensation) from public.delivery_records where rider_id = auth.uid() and payout_status = 'pending'), 0),
    'paid', coalesce((select sum(rider_fee + wait_compensation + cancel_compensation) from public.delivery_records where rider_id = auth.uid() and payout_status = 'paid'), 0)
  );
end $$;

-- Customer feed / search. Only approved, non-suspended restaurants. Distance is straight-line until a route provider is connected.
create or replace function public.restaurants_feed(p_lat double precision default null, p_lng double precision default null,
  p_search text default null, p_category uuid default null)
returns table (id uuid, name text, description text, cover_url text, address_line text, lat double precision, lng double precision,
  category_ids uuid[], rating_avg numeric, rating_count int, status public.restaurant_status, distance_km numeric, is_open_now boolean,
  delivery_fee numeric, deliverable boolean, has_promo boolean, promo_title text, is_sponsored boolean, sponsored_title text, prep_minutes int)
language plpgsql stable security definer set search_path = '' as $$
declare v_rate numeric := public.setting_num('rider_rate_per_km'); v_min numeric := public.setting_num('rider_min_fee');
        v_factor numeric := coalesce(public.setting_num('route_distance_factor'), 1); v_max numeric := public.setting_num('max_delivery_km');
        v_q text := nullif(trim(lower(p_search)), '');
begin
  return query
  select r.id, r.name, r.description, r.cover_url, r.address_line, r.lat, r.lng, r.category_ids, r.rating_avg, r.rating_count, r.status,
    d.km, public.restaurant_can_accept_orders(r.id),
    case when d.km is null or v_rate is null or coalesce(z.min_rider_fee, v_min) is null then null
         else greatest(round(d.km * v_rate, 2), coalesce(z.min_rider_fee, v_min)) end,
    d.km is null or coalesce(z.max_delivery_km, v_max) is null or d.km <= coalesce(z.max_delivery_km, v_max),
    pr.title is not null, pr.title, sp.title is not null, sp.title, r.default_prep_minutes
  from public.restaurants r
  left join public.service_zones z on z.id = r.zone_id
  cross join lateral (select case when p_lat is null or r.lat is null then null
                       else round(public.distance_km(p_lat, p_lng, r.lat, r.lng) * v_factor, 2) end as km) d
  left join lateral (select p.title from public.promotions p where p.restaurant_id = r.id and p.is_active and p.approval_status = 'approved'
      and not p.is_sponsored and p.starts_at <= now() and (p.ends_at is null or p.ends_at > now()) order by p.created_at desc limit 1) pr on true
  left join lateral (select p.title from public.promotions p where p.restaurant_id = r.id and p.is_active and p.approval_status = 'approved'
      and p.is_sponsored and p.starts_at <= now() and (p.ends_at is null or p.ends_at > now()) order by p.created_at desc limit 1) sp on true
  where r.verification_status = 'approved' and r.status <> 'suspended'
    and (p_category is null or p_category = any(r.category_ids))
    and (v_q is null or lower(r.name) like '%' || v_q || '%' or lower(coalesce(r.description, '')) like '%' || v_q || '%'
         or exists (select 1 from public.menu_items m where m.restaurant_id = r.id and lower(m.name) like '%' || v_q || '%'))
  order by d.km nulls last, r.rating_avg desc;
end $$;

create or replace function public.merchant_staff_list(p_restaurant uuid) returns table (id uuid, full_name text, email text, permissions text[], created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_restaurant_member(p_restaurant) and not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  return query select s.id, p.full_name, p.email, s.permissions, s.created_at
    from public.merchant_staff s join public.profiles p on p.id = s.user_id where s.restaurant_id = p_restaurant and s.is_active order by s.created_at;
end $$;
