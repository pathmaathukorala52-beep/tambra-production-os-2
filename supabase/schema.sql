-- TAMBRA Production OS 2.0: schema exported from the live database, Dec 2026.
-- For a NEW, empty Supabase project only. Do NOT run on the live database.
-- Structure only: no business data.
create extension if not exists pgcrypto;

create type public.order_status as enum ('quote','confirmed','cutting','sewing','decoration','quality_check','hold','dispatched','cancelled');
create type public.production_stage as enum ('cutting','sewing','embroidery','dtf','finishing','quality_check','packing');
create type public.team_role as enum ('owner','manager','production','inventory','finance');

create table public.audit_logs (
  id bigint generated always as identity not null,
  organization_id uuid not null,
  actor_id uuid,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null
);

create table public.customers (
  id uuid default gen_random_uuid() not null,
  organization_id uuid not null,
  name text not null,
  phone text,
  email text,
  billing_address text,
  notes text,
  created_at timestamp with time zone default now() not null
);

create table public.employees (
  id uuid default gen_random_uuid() not null,
  organization_id uuid not null,
  full_name text not null,
  phone text,
  job_position text default 'General'::text not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null
);

create table public.expenses (
  id uuid default gen_random_uuid() not null,
  organization_id uuid not null,
  category text not null,
  description text not null,
  amount_lkr numeric not null,
  expense_date date default CURRENT_DATE not null,
  reference text,
  recorded_by uuid,
  created_at timestamp with time zone default now() not null
);

create table public.materials (
  id uuid default gen_random_uuid() not null,
  organization_id uuid not null,
  sku text not null,
  name text not null,
  category text not null,
  unit text not null,
  on_hand numeric(14,3) default 0 not null,
  reorder_level numeric(14,3) default 0 not null,
  average_cost_lkr numeric(14,2) default 0 not null,
  created_at timestamp with time zone default now() not null
);

create table public.order_items (
  id uuid default gen_random_uuid() not null,
  organization_id uuid not null,
  order_id uuid not null,
  size_label text not null,
  quantity integer not null,
  created_at timestamp with time zone default now() not null
);

create table public.orders (
  id uuid default gen_random_uuid() not null,
  organization_id uuid not null,
  customer_id uuid,
  order_number text not null,
  status order_status default 'quote'::order_status not null,
  due_date date,
  decoration text,
  fabric_colour text,
  gsm integer,
  quantity integer not null,
  unit_price_lkr numeric(14,2) default 0 not null,
  total_lkr numeric(14,2) generated always as (((quantity)::numeric * unit_price_lkr)) stored,
  notes text,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  product_name text
);

create table public.organizations (
  id uuid default gen_random_uuid() not null,
  name text not null,
  currency character(3) default 'LKR'::bpchar not null,
  country text default 'Sri Lanka'::text not null,
  created_at timestamp with time zone default now() not null
);

create table public.payments (
  id uuid default gen_random_uuid() not null,
  organization_id uuid not null,
  order_id uuid,
  customer_id uuid,
  amount_lkr numeric(14,2) not null,
  method text,
  reference text,
  received_at timestamp with time zone default now() not null,
  recorded_by uuid
);

create table public.production_tasks (
  id uuid default gen_random_uuid() not null,
  organization_id uuid not null,
  order_id uuid not null,
  stage production_stage not null,
  assigned_to uuid,
  status text default 'queued'::text not null,
  planned_quantity integer default 0 not null,
  completed_quantity integer default 0 not null,
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  notes text,
  created_at timestamp with time zone default now() not null
);

create table public.profiles (
  id uuid not null,
  organization_id uuid not null,
  full_name text,
  role team_role default 'production'::team_role not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null
);

create table public.stock_movements (
  id uuid default gen_random_uuid() not null,
  organization_id uuid not null,
  material_id uuid not null,
  movement_type text not null,
  quantity numeric(14,3) not null,
  unit_cost_lkr numeric(14,2),
  reference text,
  recorded_by uuid,
  created_at timestamp with time zone default now() not null
);

create table public.team_members (
  id uuid default gen_random_uuid() not null,
  organization_id uuid not null,
  full_name text not null,
  role text default 'production'::text not null,
  whatsapp_number text,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null
);

alter table public.audit_logs add constraint audit_logs_pkey primary key (id);
alter table public.customers add constraint customers_pkey primary key (id);
alter table public.employees add constraint employees_pkey primary key (id);
alter table public.expenses add constraint expenses_pkey primary key (id);
alter table public.materials add constraint materials_pkey primary key (id);
alter table public.order_items add constraint order_items_pkey primary key (id);
alter table public.orders add constraint orders_pkey primary key (id);
alter table public.organizations add constraint organizations_pkey primary key (id);
alter table public.payments add constraint payments_pkey primary key (id);
alter table public.production_tasks add constraint production_tasks_pkey primary key (id);
alter table public.profiles add constraint profiles_pkey primary key (id);
alter table public.stock_movements add constraint stock_movements_pkey primary key (id);
alter table public.team_members add constraint team_members_pkey primary key (id);
alter table public.materials add constraint materials_organization_id_sku_key unique (organization_id, sku);
alter table public.order_items add constraint order_items_order_id_size_label_key unique (order_id, size_label);
alter table public.orders add constraint orders_organization_id_order_number_key unique (organization_id, order_number);
alter table public.audit_logs add constraint audit_logs_organization_id_fkey foreign key (organization_id) references public.organizations(id) on delete cascade;
alter table public.customers add constraint customers_organization_id_fkey foreign key (organization_id) references public.organizations(id) on delete cascade;
alter table public.employees add constraint employees_organization_id_fkey foreign key (organization_id) references public.organizations(id);
alter table public.expenses add constraint expenses_organization_id_fkey foreign key (organization_id) references public.organizations(id) on delete cascade;
alter table public.materials add constraint materials_organization_id_fkey foreign key (organization_id) references public.organizations(id) on delete cascade;
alter table public.order_items add constraint order_items_organization_id_fkey foreign key (organization_id) references public.organizations(id) on delete cascade;
alter table public.orders add constraint orders_organization_id_fkey foreign key (organization_id) references public.organizations(id) on delete cascade;
alter table public.payments add constraint payments_organization_id_fkey foreign key (organization_id) references public.organizations(id) on delete cascade;
alter table public.production_tasks add constraint production_tasks_organization_id_fkey foreign key (organization_id) references public.organizations(id) on delete cascade;
alter table public.profiles add constraint profiles_organization_id_fkey foreign key (organization_id) references public.organizations(id) on delete restrict;
alter table public.stock_movements add constraint stock_movements_organization_id_fkey foreign key (organization_id) references public.organizations(id) on delete cascade;
alter table public.team_members add constraint team_members_organization_id_fkey foreign key (organization_id) references public.organizations(id) on delete cascade;
alter table public.profiles add constraint profiles_id_fkey foreign key (id) references auth.users(id) on delete cascade;
alter table public.audit_logs add constraint audit_logs_actor_id_fkey foreign key (actor_id) references auth.users(id);
alter table public.expenses add constraint expenses_recorded_by_fkey foreign key (recorded_by) references auth.users(id);
alter table public.orders add constraint orders_created_by_fkey foreign key (created_by) references auth.users(id);
alter table public.payments add constraint payments_recorded_by_fkey foreign key (recorded_by) references auth.users(id);
alter table public.stock_movements add constraint stock_movements_recorded_by_fkey foreign key (recorded_by) references auth.users(id);
alter table public.orders add constraint orders_customer_id_fkey foreign key (customer_id) references public.customers(id) on delete set null;
alter table public.payments add constraint payments_customer_id_fkey foreign key (customer_id) references public.customers(id) on delete set null;
alter table public.order_items add constraint order_items_order_id_fkey foreign key (order_id) references public.orders(id) on delete cascade;
alter table public.production_tasks add constraint production_tasks_order_id_fkey foreign key (order_id) references public.orders(id) on delete cascade;
alter table public.payments add constraint payments_order_id_fkey foreign key (order_id) references public.orders(id) on delete set null;
alter table public.production_tasks add constraint production_tasks_assigned_to_fkey foreign key (assigned_to) references public.employees(id) on delete set null;
alter table public.stock_movements add constraint stock_movements_material_id_fkey foreign key (material_id) references public.materials(id) on delete restrict;
alter table public.expenses add constraint expenses_amount_lkr_check check (amount_lkr > 0);
alter table public.expenses add constraint expenses_category_check check (category in ('Materials','Labour','Printing & Embroidery','Transport & Delivery','Utilities','Rent','Maintenance','Other'));
alter table public.order_items add constraint order_items_quantity_check check (quantity >= 0);
alter table public.orders add constraint orders_quantity_check check (quantity > 0);
alter table public.orders add constraint orders_unit_price_lkr_check check (unit_price_lkr >= 0);
alter table public.payments add constraint payments_amount_lkr_check check (amount_lkr > 0);
alter table public.production_tasks add constraint production_tasks_completed_quantity_check check (completed_quantity >= 0);
alter table public.production_tasks add constraint production_tasks_planned_quantity_check check (planned_quantity >= 0);
alter table public.production_tasks add constraint production_tasks_status_check check (status in ('queued','in_progress','blocked','done'));
alter table public.stock_movements add constraint stock_movements_movement_type_check check (movement_type in ('purchase','issue','return','adjustment'));
alter table public.stock_movements add constraint stock_movements_quantity_check check (quantity > 0);

CREATE OR REPLACE FUNCTION public."current_role"()
 RETURNS team_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
                                                                      select role from public.profiles where id = auth.uid() and active = true limit 1;
                                                                      $function$;

CREATE OR REPLACE FUNCTION public.current_org_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
                                                                    select organization_id from public.profiles where id = auth.uid() and active = true limit 1;
                                                                    $function$;

CREATE OR REPLACE FUNCTION public.has_any_role(allowed team_role[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
                                                                        select coalesce(public.current_role() = any(allowed), false);
                                                                        $function$;


create view public.production_floor_jobs with (security_barrier = true) as
 SELECT t.id AS task_id,
    t.organization_id,
    t.order_id,
    o.order_number,
    t.stage,
    t.status AS task_status,
    t.planned_quantity,
    t.completed_quantity,
    t.assigned_to,
    t.started_at,
    t.completed_at,
    t.notes AS task_notes,
    o.due_date,
    o.decoration,
    o.fabric_colour,
    o.gsm,
    o.quantity AS order_quantity
   FROM (production_tasks t
     JOIN orders o ON (((o.id = t.order_id) AND (o.organization_id = t.organization_id))))
  WHERE ((t.organization_id = current_org_id()) AND has_any_role(ARRAY['owner'::team_role, 'manager'::team_role, 'production'::team_role]));
grant select on public.production_floor_jobs to authenticated;

CREATE INDEX employees_organization_idx ON public.employees USING btree (organization_id);
CREATE INDEX orders_org_due_idx ON public.orders USING btree (organization_id, due_date);
CREATE INDEX orders_org_status_idx ON public.orders USING btree (organization_id, status);
CREATE INDEX payments_org_received_idx ON public.payments USING btree (organization_id, received_at DESC);
CREATE INDEX tasks_org_assignee_idx ON public.production_tasks USING btree (organization_id, assigned_to, status);

alter table public.audit_logs enable row level security;
alter table public.customers enable row level security;
alter table public.employees enable row level security;
alter table public.expenses enable row level security;
alter table public.materials enable row level security;
alter table public.order_items enable row level security;
alter table public.orders enable row level security;
alter table public.organizations enable row level security;
alter table public.payments enable row level security;
alter table public.production_tasks enable row level security;
alter table public.profiles enable row level security;
alter table public.stock_movements enable row level security;
alter table public.team_members enable row level security;
create policy "owners read audit logs" on public.audit_logs for select using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "authorized staff read customers" on public.customers for select using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','finance']::public.team_role[]));
create policy "owner manager finance manage customers" on public.customers for all using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','finance']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','finance']::public.team_role[]));
create policy "owners and managers add employees" on public.employees for insert with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "owners and managers read employees" on public.employees for select using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "owners and managers update employees" on public.employees for update using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "Owners and managers add expenses" on public.expenses for insert with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "Owners and managers read expenses" on public.expenses for select using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "Owners and managers update expenses" on public.expenses for update using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "inventory roles manage materials" on public.materials for all using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','inventory']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','inventory']::public.team_role[]));
create policy "team read materials" on public.materials for select using (organization_id = public.current_org_id());
create policy "managers manage order sizes" on public.order_items for all using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "team read order sizes" on public.order_items for select using (organization_id = public.current_org_id());
create policy "office roles read orders" on public.orders for select using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','finance']::public.team_role[]));
create policy "owner delete orders" on public.orders for delete using (organization_id = public.current_org_id() and public.has_any_role(array['owner']::public.team_role[]));
create policy "owner manager create orders" on public.orders for insert with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "owner manager update orders" on public.orders for update using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "Owners and managers add payments" on public.payments for insert with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "Owners and managers read payments" on public.payments for select using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "Owners and managers update payments" on public.payments for update using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "finance read payments" on public.payments for select using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','finance']::public.team_role[]));
create policy "finance record payments" on public.payments for insert with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','finance']::public.team_role[]));
create policy "management manage production tasks" on public.production_tasks for all using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "team read production tasks" on public.production_tasks for select using (organization_id = public.current_org_id());
create policy "owners and managers read team profiles" on public.profiles for select using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "owners manage profiles" on public.profiles for all using (organization_id = public.current_org_id() and public.has_any_role(array['owner']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner']::public.team_role[]));
create policy "inventory roles record stock" on public.stock_movements for insert with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager','inventory']::public.team_role[]));
create policy "team read stock movements" on public.stock_movements for select using (organization_id = public.current_org_id());
create policy "Owners and managers manage team members" on public.team_members for all using (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[])) with check (organization_id = public.current_org_id() and public.has_any_role(array['owner','manager']::public.team_role[]));
create policy "members read own organization" on public.organizations for select using (id = public.current_org_id());
create policy "members insert audit logs" on public.audit_logs for insert with check (organization_id = public.current_org_id() and actor_id = auth.uid());
