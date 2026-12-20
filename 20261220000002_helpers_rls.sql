-- =====================================================================
-- IM — 0002 Helper functions + Row Level Security
-- Principle: clients may READ what they are entitled to; every state
-- change with business meaning goes through SECURITY DEFINER functions
-- (0003) that re-check permissions server-side.
-- =====================================================================

-- ---------- Helpers ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admin_users a
    join public.user_roles r on r.user_id = a.user_id and r.role = 'admin' and r.status = 'active'
    where a.user_id = auth.uid() and a.is_active
  );
$$;

create or replace function public.has_role(p_role public.app_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles
    where user_id = auth.uid() and role = p_role and status in ('active','approved','trial'));
$$;

create or replace function public.restaurant_perm(p_restaurant uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.restaurants where id = p_restaurant and owner_id = auth.uid())
      or exists (select 1 from public.merchant_staff s where s.restaurant_id = p_restaurant
                 and s.user_id = auth.uid() and s.is_active and p_perm = any(s.permissions));
$$;

create or replace function public.is_restaurant_member(p_restaurant uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.restaurants where id = p_restaurant and owner_id = auth.uid())
      or exists (select 1 from public.merchant_staff s where s.restaurant_id = p_restaurant
                 and s.user_id = auth.uid() and s.is_active);
$$;

create or replace function public.setting(p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select value from public.system_settings where key = p_key;
$$;

create or replace function public.setting_num(p_key text) returns numeric
language sql stable security definer set search_path = '' as $$
  select case when jsonb_typeof(value) = 'number' then (value #>> '{}')::numeric end
  from public.system_settings where key = p_key;
$$;

create or replace function public.is_test_mode() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select value #>> '{}' from public.system_settings where key = 'environment'), 'production') in ('development','test');
$$;

create or replace function public.log_event(p_event text, p_order uuid default null, p_payload jsonb default null, p_level text default 'info')
returns void language sql security definer set search_path = '' as $$
  insert into public.event_logs(level, event, order_id, actor_id, payload) values (p_level, p_event, p_order, auth.uid(), p_payload);
$$;

create or replace function public.log_audit(p_action text, p_entity text, p_entity_id text, p_reason text, p_before jsonb, p_after jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, reason, before_data, after_data)
  values (auth.uid(), p_action, p_entity, p_entity_id, p_reason, p_before, p_after);
$$;

-- Fixed-window rate limiter. Raises RATE_LIMITED when exceeded.
create or replace function public.rate_limit(p_action text, p_max int, p_window_seconds int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_window timestamptz; v_count int;
begin
  if auth.uid() is null then return; end if;
  v_window := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.rate_limits(user_id, action, window_start, count) values (auth.uid(), p_action, v_window, 1)
  on conflict (user_id, action, window_start) do update set count = public.rate_limits.count + 1
  returning count into v_count;
  if v_count > p_max then raise exception 'RATE_LIMITED' using errcode = 'P0001'; end if;
end $$;

-- Great-circle distance in km (used until a road-route provider is connected)
create or replace function public.distance_km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns numeric language sql immutable as $$
  select round((6371 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))))::numeric, 2);
$$;

-- ---------- Enable RLS everywhere ----------
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Writes with business meaning are function-only: revoke broad table writes first
revoke insert, update, delete on all tables in schema public from anon, authenticated;
revoke all on public.rate_limits, public.event_logs, public.audit_logs from anon, authenticated;
grant select on public.event_logs, public.audit_logs to authenticated;

-- ---------- profiles ----------
create policy profiles_self_read on public.profiles for select using (id = auth.uid() or public.is_admin());
-- Assigned parties can see each other's display name (order context) via functions/views, not raw table.
grant update (full_name, phone, avatar_url, updated_at) on public.profiles to authenticated;  -- active_role only via switch_active_role()
create policy profiles_self_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- ---------- user_roles ----------
create policy user_roles_self_read on public.user_roles for select using (user_id = auth.uid() or public.is_admin());

-- ---------- admin_users ----------
create policy admin_users_admin_read on public.admin_users for select using (public.is_admin() or user_id = auth.uid());

-- ---------- service_zones / food_categories (public read) ----------
create policy zones_read on public.service_zones for select using (true);
create policy food_categories_read on public.food_categories for select using (is_active or public.is_admin());

-- ---------- customer ----------
create policy customer_profiles_self on public.customer_profiles for select using (user_id = auth.uid() or public.is_admin());
create policy addresses_self_read on public.customer_addresses for select using (user_id = auth.uid() or public.is_admin());
create policy addresses_self_ins on public.customer_addresses for insert with check (user_id = auth.uid());
create policy addresses_self_upd on public.customer_addresses for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy addresses_self_del on public.customer_addresses for delete using (user_id = auth.uid());
grant insert, update, delete on public.customer_addresses to authenticated;

create policy favorites_self on public.customer_favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant insert, delete on public.customer_favorites to authenticated;

-- ---------- restaurants ----------
-- Public can browse approved restaurants (even temporarily closed: shown as closed, history kept)
create policy restaurants_public_read on public.restaurants for select
  using (verification_status = 'approved' and status <> 'suspended' or public.is_restaurant_member(id) or public.is_admin());
-- Owners may edit only descriptive columns; status/verification/subscription are function-controlled.
grant update (name, owner_name, description, phone, email, address_line, lat, lng, category_ids, cover_url, logo_url,
              default_prep_minutes, updated_at) on public.restaurants to authenticated;
create policy restaurants_owner_update on public.restaurants for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy branches_read on public.restaurant_branches for select using (true);
create policy branches_owner_write on public.restaurant_branches for all
  using (public.restaurant_perm(restaurant_id, 'manage_menu')) with check (public.restaurant_perm(restaurant_id, 'manage_menu'));
grant insert, update, delete on public.restaurant_branches to authenticated;

create policy rdocs_read on public.restaurant_documents for select
  using (exists (select 1 from public.restaurants r where r.id = restaurant_id and r.owner_id = auth.uid()) or public.is_admin());
create policy rdocs_owner_insert on public.restaurant_documents for insert
  with check (exists (select 1 from public.restaurants r where r.id = restaurant_id and r.owner_id = auth.uid()) and status = 'pending');
grant insert on public.restaurant_documents to authenticated;

create policy hours_read on public.restaurant_hours for select using (true);
create policy hours_write on public.restaurant_hours for all
  using (public.restaurant_perm(restaurant_id, 'manage_menu')) with check (public.restaurant_perm(restaurant_id, 'manage_menu'));
grant insert, update, delete on public.restaurant_hours to authenticated;

create policy staff_read on public.merchant_staff for select
  using (user_id = auth.uid() or public.is_restaurant_member(restaurant_id) or public.is_admin());

-- ---------- menu ----------
create policy menu_categories_read on public.menu_categories for select using (true);
create policy menu_categories_write on public.menu_categories for all
  using (public.restaurant_perm(restaurant_id, 'manage_menu')) with check (public.restaurant_perm(restaurant_id, 'manage_menu'));
create policy menu_items_read on public.menu_items for select using (true);
create policy menu_items_write on public.menu_items for all
  using (public.restaurant_perm(restaurant_id, 'manage_menu')) with check (public.restaurant_perm(restaurant_id, 'manage_menu'));
create policy menu_options_read on public.menu_options for select using (true);
create policy menu_options_write on public.menu_options for all
  using (exists (select 1 from public.menu_items m where m.id = menu_item_id and public.restaurant_perm(m.restaurant_id, 'manage_menu')))
  with check (exists (select 1 from public.menu_items m where m.id = menu_item_id and public.restaurant_perm(m.restaurant_id, 'manage_menu')));
create policy menu_option_values_read on public.menu_option_values for select using (true);
create policy menu_option_values_write on public.menu_option_values for all
  using (exists (select 1 from public.menu_options o join public.menu_items m on m.id = o.menu_item_id
                 where o.id = option_id and public.restaurant_perm(m.restaurant_id, 'manage_menu')))
  with check (exists (select 1 from public.menu_options o join public.menu_items m on m.id = o.menu_item_id
                 where o.id = option_id and public.restaurant_perm(m.restaurant_id, 'manage_menu')));
grant insert, update, delete on public.menu_categories, public.menu_options, public.menu_option_values to authenticated;
-- menu_items: sold_count is maintained by the order engine only (column grants, not table grant)
grant delete on public.menu_items to authenticated;
grant insert (restaurant_id, category_id, name, description, price, image_url, is_available, track_stock, stock_qty, sort_order)
  on public.menu_items to authenticated;
grant update (category_id, name, description, price, image_url, is_available, track_stock, stock_qty, sort_order, updated_at)
  on public.menu_items to authenticated;

-- ---------- riders ----------
create policy riders_self_read on public.riders for select using (user_id = auth.uid() or public.is_admin());
grant update (full_name, phone, address_line, vehicle, license_plate, payout_bank, payout_account_name, payout_account_last4, updated_at)
  on public.riders to authenticated;
create policy riders_self_update on public.riders for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy rider_docs_read on public.rider_documents for select using (rider_id = auth.uid() or public.is_admin());
create policy rider_docs_insert on public.rider_documents for insert with check (rider_id = auth.uid() and status = 'pending');
grant insert on public.rider_documents to authenticated;

-- Rider location: the rider, admins, and the customer of an order currently assigned to that rider (only while in transit)
create policy rider_locations_read on public.rider_locations for select using (
  rider_id = auth.uid() or public.is_admin() or exists (
    select 1 from public.orders o where o.rider_id = rider_locations.rider_id and o.customer_id = auth.uid()
      and o.status in ('RIDER_ASSIGNED','PICKED_UP','DELIVERING')));

-- ---------- promotions / coupons ----------
create policy promotions_read on public.promotions for select
  using ((is_active and approval_status = 'approved') or (restaurant_id is not null and public.is_restaurant_member(restaurant_id)) or public.is_admin());
create policy coupons_read on public.coupons for select
  using (is_active or (restaurant_id is not null and public.is_restaurant_member(restaurant_id)) or public.is_admin());

-- ---------- orders ----------
create policy orders_read on public.orders for select using (
  customer_id = auth.uid()
  or rider_id = auth.uid()
  or public.restaurant_perm(restaurant_id, 'view_orders')
  or public.is_admin());
create policy order_items_read on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or o.rider_id = auth.uid()
          or public.restaurant_perm(o.restaurant_id, 'view_orders') or public.is_admin())));
create policy order_history_read on public.order_status_history for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or o.rider_id = auth.uid()
          or public.restaurant_perm(o.restaurant_id, 'view_orders') or public.is_admin())));
-- OTP lives in order_secrets: only the ordering customer can read it
create policy order_secrets_customer on public.order_secrets for select using (
  exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()));
create policy declines_self on public.rider_job_declines for select using (rider_id = auth.uid());

create policy assignments_read on public.rider_assignments for select using (
  rider_id = auth.uid() or public.is_admin()
  or exists (select 1 from public.orders o where o.id = order_id and public.restaurant_perm(o.restaurant_id, 'view_orders')));
create policy delivery_records_read on public.delivery_records for select using (rider_id = auth.uid() or public.is_admin());

-- ---------- subscriptions / payments ----------
create policy subs_read on public.subscriptions for select using (public.is_restaurant_member(restaurant_id) or public.is_admin());
create policy sub_inv_read on public.subscription_invoices for select using (
  exists (select 1 from public.restaurants r where r.id = restaurant_id and r.owner_id = auth.uid()) or public.is_admin());
create policy payments_read on public.payments for select using (payer_id = auth.uid() or public.is_admin());
create policy ptx_read on public.payment_transactions for select using (public.is_admin());
create policy refunds_read on public.refunds for select using (
  public.is_admin() or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()));
create policy opex_admin on public.operating_expenses for select using (public.is_admin());

-- ---------- reviews ----------
create policy reviews_read on public.reviews for select using (not is_hidden or customer_id = auth.uid() or public.is_admin()
  or public.is_restaurant_member(restaurant_id));

-- ---------- notifications ----------
create policy notifications_self on public.notifications for select using (user_id = auth.uid());
create policy notifications_mark_read on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
grant update (read_at) on public.notifications to authenticated;

-- ---------- support ----------
create policy tickets_read on public.support_tickets for select using (created_by = auth.uid() or public.is_admin());
create policy tmsg_read on public.support_messages for select using (
  public.is_admin() or exists (select 1 from public.support_tickets t where t.id = ticket_id and t.created_by = auth.uid()));

-- ---------- admin-only ----------
create policy audit_admin on public.audit_logs for select using (public.is_admin());
create policy events_admin on public.event_logs for select using (public.is_admin());
create policy settings_read on public.system_settings for select using (is_public or public.is_admin());
