-- TAMBRA Production OS 2.0 — initial PostgreSQL schema
-- Run in Supabase SQL Editor in a NEW project. Review before production use.
create extension if not exists pgcrypto;
create type public.team_role as enum ('owner','manager','production','inventory','finance');
create type public.order_status as enum ('quote','confirmed','cutting','sewing','decoration','quality_check','hold','dispatched','cancelled');
create type public.production_stage as enum ('cutting','sewing','embroidery','dtf','finishing','quality_check','packing');

create table public.organizations (
  id uuid primary key default gen_random_uuid(), name text not null, currency char(3) not null default 'LKR', country text not null default 'Sri Lanka', created_at timestamptz not null default now()
);
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  full_name text, role public.team_role not null default 'production', active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.customers (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null, phone text, email text, billing_address text, notes text, created_at timestamptz not null default now()
);
create table public.orders (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null, order_number text not null,
  status public.order_status not null default 'quote', due_date date, decoration text, fabric_colour text,
  gsm integer, quantity integer not null check (quantity > 0), unit_price_lkr numeric(14,2) not null default 0 check (unit_price_lkr >= 0),
  total_lkr numeric(14,2) generated always as (quantity * unit_price_lkr) stored,
  notes text, created_by uuid references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (organization_id, order_number)
);
create table public.order_items (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade, size_label text not null,
  quantity integer not null check (quantity >= 0), created_at timestamptz not null default now(), unique(order_id,size_label)
);
create table public.production_tasks (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade, stage public.production_stage not null,
  assigned_to uuid references auth.users(id) on delete set null, status text not null default 'queued' check(status in ('queued','in_progress','blocked','done')),
  planned_quantity integer not null default 0 check(planned_quantity >= 0), completed_quantity integer not null default 0 check(completed_quantity >= 0),
  started_at timestamptz, completed_at timestamptz, notes text, created_at timestamptz not null default now()
);
create table public.materials (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
  sku text not null, name text not null, category text not null, unit text not null, on_hand numeric(14,3) not null default 0,
  reorder_level numeric(14,3) not null default 0, average_cost_lkr numeric(14,2) not null default 0, created_at timestamptz not null default now(), unique(organization_id,sku)
);
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete restrict, movement_type text not null check(movement_type in ('purchase','issue','return','adjustment')),
  quantity numeric(14,3) not null check(quantity > 0), unit_cost_lkr numeric(14,2), reference text, recorded_by uuid references auth.users(id), created_at timestamptz not null default now()
);
create table public.payments (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null, customer_id uuid references public.customers(id) on delete set null,
  amount_lkr numeric(14,2) not null check(amount_lkr > 0), method text, reference text, received_at timestamptz not null default now(), recorded_by uuid references auth.users(id)
);
create table public.audit_logs (
  id bigint generated always as identity primary key, organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id), action text not null, entity_type text not null, entity_id text, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);

create or replace function public.current_org_id() returns uuid language sql stable security definer set search_path = public as $$
  select organization_id from public.profiles where id = auth.uid() and active = true limit 1;
$$;
create or replace function public.current_role() returns public.team_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active = true limit 1;
$$;
create or replace function public.has_any_role(allowed public.team_role[]) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_role() = any(allowed), false);
$$;

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.production_tasks enable row level security;
alter table public.materials enable row level security;
alter table public.stock_movements enable row level security;
alter table public.payments enable row level security;
alter table public.audit_logs enable row level security;

create policy "members read own organization" on public.organizations for select using (id = public.current_org_id());
create policy "owners and managers read team profiles" on public.profiles for select using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "owners manage profiles" on public.profiles for all using (organization_id = public.current_org_id() and public.has_any_role(array['owner']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner']::public.team_role[]));
create policy "authorized staff read customers" on public.customers for select using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','finance']::public.team_role[]));
create policy "owner manager finance manage customers" on public.customers for all using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','finance']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','finance']::public.team_role[]));
create policy "office roles read orders" on public.orders for select using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','finance']::public.team_role[]));
create policy "owner manager create orders" on public.orders for insert with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "owner manager update orders" on public.orders for update using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "owner delete orders" on public.orders for delete using (organization_id = public.current_org_id() and public.has_any_role(array['owner']::public.team_role[]));
create policy "team read order sizes" on public.order_items for select using (organization_id = public.current_org_id());
create policy "managers manage order sizes" on public.order_items for all using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "team read production tasks" on public.production_tasks for select using (organization_id = public.current_org_id());
create policy "production team update tasks" on public.production_tasks for all using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','production']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','production']::public.team_role[]));
create policy "team read materials" on public.materials for select using (organization_id = public.current_org_id());
create policy "inventory roles manage materials" on public.materials for all using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','inventory']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','inventory']::public.team_role[]));
create policy "team read stock movements" on public.stock_movements for select using (organization_id = public.current_org_id());
create policy "inventory roles record stock" on public.stock_movements for insert with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','inventory']::public.team_role[]));
create policy "finance read payments" on public.payments for select using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','finance']::public.team_role[]));
create policy "finance record payments" on public.payments for insert with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','finance']::public.team_role[]));
create policy "owners read audit logs" on public.audit_logs for select using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "members insert audit logs" on public.audit_logs for insert with check (organization_id = public.current_org_id() and actor_id = auth.uid());

create index orders_org_status_idx on public.orders(organization_id,status);
create index orders_org_due_idx on public.orders(organization_id,due_date);
create index tasks_org_assignee_idx on public.production_tasks(organization_id,assigned_to,status);
create index payments_org_received_idx on public.payments(organization_id,received_at desc);


-- A deliberately limited floor ticket: production staff can see specifications
-- and assigned work without seeing customer contacts, prices or payments.
create or replace view public.production_floor_jobs
with (security_barrier = true)
as
select
  t.id as task_id, t.organization_id, t.order_id, o.order_number,
  t.stage, t.status as task_status, t.planned_quantity, t.completed_quantity,
  t.assigned_to, t.started_at, t.completed_at, t.notes as task_notes,
  o.due_date, o.decoration, o.fabric_colour, o.gsm, o.quantity as order_quantity
from public.production_tasks t
join public.orders o on o.id = t.order_id and o.organization_id = t.organization_id
where t.organization_id = public.current_org_id()
  and public.has_any_role(array['owner','manager','production']::public.team_role[]);
grant select on public.production_floor_jobs to authenticated;
