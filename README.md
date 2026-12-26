# TAMBRA Production OS 2.0 — Cloud foundation

This is the first development scaffold for a multi-user, mobile + desktop garment-production system. It includes a Next.js sign-in/dashboard shell, Supabase browser client, PostgreSQL schema with organization-scoped Row Level Security (RLS), and a copy of the original HTML prototype for workflow reference.

## Included now
- Next.js app shell and responsive sign-in screen.
- Supabase email/password authentication integration.
- Profile lookup with organization and role.
- Initial database tables: organizations, profiles, customers, orders, order sizes, production tasks, materials, stock movements, payments and audit logs.
- Organization-scoped RLS policies and role checks.
- Original prototype preserved as `legacy-prototype.html`.

## Not yet implemented
This is a foundation, not a deployed or complete ERP. The operational CRUD screens, invitation workflow, full audit triggers, PDF suite, Trello/Make integrations, stock valuation, costing, payroll, backups/monitoring and production-grade testing still need implementation. Do not enter live customer or financial data until deployment, access policies and backups have been reviewed.

## Requirements
- Node.js 20+
- A Supabase project
- Git and a hosting account (e.g. Vercel)

## Local setup
1. Install Node.js 20 or newer.
2. In this folder run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Add your Supabase Project URL and anon/public key to `.env.local`.
5. In Supabase SQL Editor, run `supabase/schema.sql`.
6. Start with `npm run dev` and open http://localhost:3000.

## First owner bootstrap
1. Create the first user in Supabase Authentication (email/password).
2. In SQL Editor, create an organization and attach the new auth user to an owner profile. Replace the example values:

```sql
insert into public.organizations (name) values ('TAMBRA') returning id;
-- Copy the returned UUID and the user's UUID from Authentication > Users.
insert into public.profiles (id, organization_id, full_name, role)
values ('AUTH-USER-UUID', 'ORGANIZATION-UUID', 'Business Owner', 'owner');
```

3. Sign in using that account. Create additional auth users from Supabase Dashboard, then add each user's profile with the correct role. Never share one login among employees.

## Initial roles
- `owner`: full business oversight and team administration.
- `manager`: orders, customers, team profiles and production oversight.
- `production`: production task updates.
- `inventory`: materials and stock movements.
- `finance`: customer and payment records.

Review the RLS policy matrix against the actual job duties before onboarding staff. A Supabase service-role key must never be exposed in browser code. Only the anon/public key belongs in `NEXT_PUBLIC_` variables.

## Data migration
The original prototype is retained as `legacy-prototype.html`. Its localStorage data does not automatically sync to this database. Export a JSON backup from the old prototype, keep a secure copy, then design and test a reviewed migration/import script before moving real records.
