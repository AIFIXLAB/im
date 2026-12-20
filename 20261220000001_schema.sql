-- =====================================================================
-- IM Food Delivery Platform — 0001 Schema
-- All timestamps are timestamptz (stored UTC, shown as Asia/Bangkok in UI)
-- All primary keys are UUID. Money is numeric(12,2) in THB.
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

-- ---------- Enums ----------
create type public.app_role as enum ('customer','merchant','rider','admin');
create type public.account_status as enum ('pending','approved','active','trial','expired','suspended','rejected');
create type public.verification_status as enum ('pending','needs_revision','approved','rejected');
create type public.restaurant_status as enum ('open','closed','temporarily_closed','suspended');
create type public.order_status as enum (
  'CREATED','PENDING_RESTAURANT','ACCEPTED','PREPARING','READY_FOR_PICKUP',
  'SEARCHING_RIDER','RIDER_ASSIGNED','PICKED_UP','DELIVERING','DELIVERED',
  'REJECTED','CANCELLED','REFUND_PENDING','REFUNDED');
create type public.payment_status as enum ('pending','paid','failed','refunded');
create type public.payment_method as enum ('mock','promptpay','bank_transfer','card','cod');
create type public.subscription_status as enum ('trial','active','expired','cancelled');
create type public.vehicle_type as enum ('motorcycle','bicycle','car','walk');
create type public.ticket_status as enum ('open','in_progress','waiting_user','resolved','closed');
create type public.ledger_account as enum (
  'subscription_revenue','ads_revenue','addon_revenue',
  'delivery_fee_collected','rider_payable','merchant_payable',
  'customer_refund','delivery_sponsorship','operating_expense');

-- ---------- Identity ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  avatar_url text,
  active_role public.app_role not null default 'customer',
  status public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_email_idx on public.profiles (lower(email));

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.app_role not null,
  status public.account_status not null default 'pending',
  granted_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
create index user_roles_user_idx on public.user_roles(user_id);

create table public.admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  admin_level text not null default 'staff' check (admin_level in ('owner','manager','finance','support','staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Zones ----------
create table public.service_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  center_lat double precision,          -- must be set by admin before activation
  center_lng double precision,
  radius_km numeric(6,2) not null,
  max_delivery_km numeric(6,2),
  min_rider_fee numeric(12,2),           -- zone override; null = use system setting
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint zone_center_required_when_active check (not is_active or (center_lat is not null and center_lng is not null))
);

-- ---------- Customer ----------
create table public.customer_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  default_address_id uuid,
  created_at timestamptz not null default now()
);

create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null default 'home' check (label in ('home','work','other')),
  label_name text,
  address_line text not null,
  details text,
  lat double precision not null,
  lng double precision not null,
  contact_name text,
  contact_phone text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index customer_addresses_user_idx on public.customer_addresses(user_id);

-- ---------- Food categories (platform-level, admin-managed) ----------
create table public.food_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_th text not null,
  name_en text,
  icon text,
  sort_order int not null default 0,
  is_active boolean not null default true
);

-- ---------- Restaurants ----------
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id),
  zone_id uuid references public.service_zones(id),
  name text not null,
  owner_name text,
  description text,
  phone text,
  email text,
  address_line text,
  lat double precision,
  lng double precision,
  category_ids uuid[] not null default '{}',
  cover_url text,
  logo_url text,
  verification_status public.verification_status not null default 'pending',
  verification_note text,
  submitted_at timestamptz,
  verified_at timestamptz,
  status public.restaurant_status not null default 'closed',
  is_accepting_orders boolean not null default false,
  default_prep_minutes int not null default 15 check (default_prep_minutes between 1 and 240),
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index restaurants_owner_idx on public.restaurants(owner_id);
create index restaurants_status_idx on public.restaurants(status, verification_status);
create index restaurants_geo_idx on public.restaurants(lat, lng);
create index restaurants_name_trgm_idx on public.restaurants (lower(name));

create table public.restaurant_branches (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  address_line text,
  lat double precision,
  lng double precision,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.restaurant_documents (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  doc_type text not null check (doc_type in ('id_card','business_license','food_license','bank_book','storefront_photo','other')),
  storage_path text not null,      -- private bucket "documents"
  status public.verification_status not null default 'pending',
  review_note text,
  uploaded_at timestamptz not null default now()
);
create index restaurant_documents_rest_idx on public.restaurant_documents(restaurant_id);

create table public.restaurant_hours (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  day_of_week smallint check (day_of_week between 0 and 6),  -- 0=Sunday; null when special_date used
  special_date date,                                         -- holiday / special day override
  open_time time,
  close_time time,
  is_closed boolean not null default false,
  note text,
  constraint hours_day_or_date check ((day_of_week is not null) <> (special_date is not null))
);
create index restaurant_hours_rest_idx on public.restaurant_hours(restaurant_id);

create table public.merchant_staff (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  permissions text[] not null default '{view_orders}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (restaurant_id, user_id),
  constraint staff_permissions_valid check (permissions <@ array['view_orders','accept_orders','manage_menu','view_reports']::text[])
);

-- ---------- Menu ----------
create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index menu_categories_rest_idx on public.menu_categories(restaurant_id);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id uuid references public.menu_categories(id) on delete set null,
  name text not null,
  description text,
  price numeric(12,2) not null check (price >= 0),
  image_url text,
  is_available boolean not null default true,
  track_stock boolean not null default false,
  stock_qty int check (stock_qty is null or stock_qty >= 0),
  sold_count int not null default 0,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index menu_items_rest_idx on public.menu_items(restaurant_id);
create index menu_items_name_idx on public.menu_items (lower(name));

create table public.menu_options (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  name text not null,
  is_required boolean not null default false,
  min_select int not null default 0,
  max_select int not null default 1 check (max_select >= 1),
  sort_order int not null default 0
);
create index menu_options_item_idx on public.menu_options(menu_item_id);

create table public.menu_option_values (
  id uuid primary key default gen_random_uuid(),
  option_id uuid not null references public.menu_options(id) on delete cascade,
  name text not null,
  price_delta numeric(12,2) not null default 0 check (price_delta >= 0),
  is_available boolean not null default true,
  sort_order int not null default 0
);
create index menu_option_values_opt_idx on public.menu_option_values(option_id);

-- ---------- Riders ----------
create table public.riders (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  zone_id uuid references public.service_zones(id),
  full_name text not null,
  phone text,
  address_line text,
  vehicle public.vehicle_type not null default 'motorcycle',
  license_plate text,
  payout_bank text,
  payout_account_name text,
  payout_account_last4 text,     -- full account number is never stored in plain text here
  verification_status public.verification_status not null default 'pending',
  verification_note text,
  submitted_at timestamptz,
  verified_at timestamptz,
  is_online boolean not null default false,
  is_suspended boolean not null default false,
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index riders_online_idx on public.riders(is_online) where is_online;

create table public.rider_documents (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references public.riders(user_id) on delete cascade,
  doc_type text not null check (doc_type in ('id_card','driver_license','vehicle_registration','profile_photo','bank_book','other')),
  storage_path text not null,
  status public.verification_status not null default 'pending',
  review_note text,
  uploaded_at timestamptz not null default now()
);

create table public.rider_locations (
  rider_id uuid primary key references public.riders(user_id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  heading double precision,
  is_simulated boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ---------- Promotions & coupons ----------
create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid references public.restaurants(id) on delete cascade,   -- null = platform campaign
  kind text not null check (kind in ('menu_discount','bundle','order_discount','sponsored_listing','banner','featured_area','timed_promo')),
  title text not null,
  description text,
  discount_type text check (discount_type in ('percent','fixed')),
  discount_value numeric(12,2),
  min_order_amount numeric(12,2),
  menu_item_ids uuid[],
  zone_id uuid references public.service_zones(id),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_sponsored boolean not null default false,          -- paid placement => must be labelled "สนับสนุน"
  sponsored_fee numeric(12,2),
  approval_status text not null default 'approved' check (approval_status in ('pending','approved','rejected')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index promotions_rest_idx on public.promotions(restaurant_id);
create index promotions_active_idx on public.promotions(is_active, starts_at, ends_at);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  restaurant_id uuid references public.restaurants(id) on delete cascade,   -- null = platform
  sponsor text not null check (sponsor in ('merchant','platform')),
  coupon_type text not null check (coupon_type in ('food_percent','food_fixed','free_delivery','delivery_fixed')),
  value numeric(12,2) not null default 0,
  max_discount numeric(12,2),
  min_order_amount numeric(12,2) not null default 0,
  budget_total numeric(12,2),
  budget_used numeric(12,2) not null default 0,
  usage_limit int,
  used_count int not null default 0,
  per_user_limit int not null default 1,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Orders ----------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique,
  customer_id uuid not null references public.profiles(id),
  restaurant_id uuid not null references public.restaurants(id),
  rider_id uuid references public.riders(user_id),
  zone_id uuid references public.service_zones(id),
  status public.order_status not null default 'CREATED',
  idempotency_key text not null,
  -- delivery snapshot (address may later change or be deleted)
  delivery_address jsonb not null,
  delivery_lat double precision not null,
  delivery_lng double precision not null,
  pickup_lat double precision not null,
  pickup_lng double precision not null,
  distance_km numeric(8,2) not null,
  distance_source text not null default 'straight_line',
  -- money
  food_subtotal numeric(12,2) not null,
  food_discount numeric(12,2) not null default 0,
  rider_fee numeric(12,2) not null,             -- what the rider earns: distance x rate, >= minimum
  delivery_fee numeric(12,2) not null,          -- delivery fee before discount (= rider_fee, platform takes no cut)
  delivery_discount numeric(12,2) not null default 0,
  delivery_discount_sponsor text check (delivery_discount_sponsor in ('merchant','platform')),
  total_amount numeric(12,2) not null,          -- what the customer pays
  coupon_id uuid references public.coupons(id),
  payment_method public.payment_method not null default 'mock',
  payment_status public.payment_status not null default 'pending',
  is_test boolean not null default false,
  note text,
  prep_minutes int,
  dispatch_started_at timestamptz,
  cancel_reason text,
  cancelled_by public.app_role,
  issue_flag text,
  placed_at timestamptz not null default now(),
  accepted_at timestamptz,
  ready_at timestamptz,
  assigned_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (customer_id, idempotency_key)
);
create index orders_customer_idx on public.orders(customer_id, placed_at desc);
create index orders_restaurant_idx on public.orders(restaurant_id, placed_at desc);
create index orders_rider_idx on public.orders(rider_id, placed_at desc);
create index orders_status_idx on public.orders(status);
create index orders_placed_idx on public.orders(placed_at desc);

-- Secrets kept apart from orders so merchant/rider can read orders without ever seeing the OTP
create table public.order_secrets (
  order_id uuid primary key references public.orders(id) on delete cascade,
  delivery_otp text not null
);

create table public.rider_job_declines (
  order_id uuid not null references public.orders(id) on delete cascade,
  rider_id uuid not null references public.riders(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (order_id, rider_id)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  item_name text not null,          -- snapshot
  unit_price numeric(12,2) not null,-- snapshot (base + options)
  base_price numeric(12,2) not null,
  options jsonb not null default '[]'::jsonb,  -- snapshot of chosen option values
  quantity int not null check (quantity between 1 and 99),
  line_total numeric(12,2) not null,
  note text
);
create index order_items_order_idx on public.order_items(order_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  actor_id uuid references public.profiles(id),
  actor_role public.app_role,
  reason text,
  created_at timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history(order_id, created_at);

create table public.rider_assignments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  rider_id uuid not null references public.riders(user_id),
  status text not null default 'assigned' check (status in ('assigned','completed','cancelled','released')),
  distance_to_restaurant_km numeric(8,2),
  assigned_at timestamptz not null default now(),
  ended_at timestamptz,
  end_reason text
);
create index rider_assignments_rider_idx on public.rider_assignments(rider_id, assigned_at desc);
-- at most one live assignment per order (second guard behind the atomic update)
create unique index rider_assignments_one_live on public.rider_assignments(order_id) where status = 'assigned';

create table public.delivery_records (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  rider_id uuid not null references public.riders(user_id),
  picked_up_at timestamptz,
  delivered_at timestamptz,
  otp_verified boolean not null default false,
  proof_photo_path text,
  rider_fee numeric(12,2) not null,
  wait_compensation numeric(12,2) not null default 0,
  cancel_compensation numeric(12,2) not null default 0,
  payout_status text not null default 'pending' check (payout_status in ('pending','paid')),
  paid_at timestamptz,
  is_test boolean not null default false,
  created_at timestamptz not null default now()
);
create index delivery_records_rider_idx on public.delivery_records(rider_id, created_at desc);

-- ---------- Subscriptions ----------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null unique references public.restaurants(id) on delete cascade,
  status public.subscription_status not null default 'trial',
  monthly_fee numeric(12,2) not null,
  trial_start timestamptz,
  trial_end timestamptz,
  paid_start timestamptz,
  current_period_end timestamptz,
  last_reminder_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subscription_invoices (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  amount numeric(12,2) not null,
  period_start timestamptz not null,
  period_end timestamptz not null,
  status public.payment_status not null default 'pending',
  payment_id uuid,
  is_test boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Payments & ledger ----------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  payer_id uuid references public.profiles(id),
  purpose text not null check (purpose in ('order','subscription','sponsored')),
  order_id uuid references public.orders(id) on delete set null,
  invoice_id uuid references public.subscription_invoices(id) on delete set null,
  method public.payment_method not null,
  amount numeric(12,2) not null,
  status public.payment_status not null default 'pending',
  provider text not null default 'mock',
  provider_ref text,
  idempotency_key text unique,
  is_test boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_order_idx on public.payments(order_id);

-- Double-entry style ledger. Platform revenue is ONLY subscription/ads/addon accounts.
create table public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid references public.payments(id) on delete set null,
  order_id uuid references public.orders(id) on delete set null,
  restaurant_id uuid references public.restaurants(id) on delete set null,
  rider_id uuid references public.riders(user_id) on delete set null,
  account public.ledger_account not null,
  amount numeric(12,2) not null,      -- positive = money in / owed; negative = money out / reversal
  description text,
  is_test boolean not null default true,
  created_at timestamptz not null default now()
);
create index payment_transactions_account_idx on public.payment_transactions(account, created_at);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid references public.payments(id),
  order_id uuid references public.orders(id) on delete set null,
  amount numeric(12,2) not null,
  reason text not null,
  status text not null default 'pending' check (status in ('pending','completed','failed')),
  is_test boolean not null default true,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.operating_expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  amount numeric(12,2) not null check (amount >= 0),
  incurred_on date not null default current_date,
  note text,
  is_test boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- ---------- Engagement ----------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  customer_id uuid not null references public.profiles(id),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  rider_id uuid references public.riders(user_id),
  restaurant_rating smallint not null check (restaurant_rating between 1 and 5),
  rider_rating smallint check (rider_rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index reviews_rest_idx on public.reviews(restaurant_id, created_at desc);

create table public.customer_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  restaurant_id uuid references public.restaurants(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint fav_one_target check ((restaurant_id is not null) <> (menu_item_id is not null))
);
create unique index customer_favorites_unique on public.customer_favorites(user_id, coalesce(restaurant_id, menu_item_id));

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  audience public.app_role,
  event text not null,
  title text not null,
  body text,
  link text,
  order_id uuid references public.orders(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_no text not null unique,
  created_by uuid not null references public.profiles(id),
  role public.app_role not null,
  order_id uuid references public.orders(id) on delete set null,
  category text not null check (category in ('order','payment','delivery','account','restaurant','rider','technical','other')),
  subject text not null,
  status public.ticket_status not null default 'open',
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  assigned_to uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_tickets_creator_idx on public.support_tickets(created_by);
create index support_tickets_status_idx on public.support_tickets(status);

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  is_staff boolean not null default false,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index support_messages_ticket_idx on public.support_messages(ticket_id, created_at);

-- ---------- Admin / system ----------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  reason text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs(created_at desc);
create index audit_logs_entity_idx on public.audit_logs(entity_type, entity_id);

create table public.event_logs (
  id bigint generated always as identity primary key,
  level text not null default 'info' check (level in ('info','warn','error')),
  event text not null,
  order_id uuid,
  actor_id uuid,
  payload jsonb,
  created_at timestamptz not null default now()
);
create index event_logs_created_idx on public.event_logs(created_at desc);

create table public.system_settings (
  key text primary key,
  value jsonb,                         -- null = not decided yet (feature blocked until admin sets it)
  description text not null,
  is_public boolean not null default false,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create table public.rate_limits (
  user_id uuid not null,
  action text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (user_id, action, window_start)
);

-- Order number sequence (human friendly: IM + 8 digits)
create sequence public.order_no_seq start 10000001;
create sequence public.ticket_no_seq start 1001;
