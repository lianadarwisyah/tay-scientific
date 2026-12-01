-- Admin access per area: Sales / Admin-Finance / Services.
-- Each admin only sees and opens the areas ticked for them (the database also blocks the others).
--
-- Run in Supabase -> SQL Editor (choose "Run without RLS" if asked). Safe to run again.
--
-- BEFORE running: each staff email must already have a sign-in account
--   (Supabase -> Authentication -> Users -> Add user -> Create new user).
-- Emails without an account are skipped and shown as "NO ACCOUNT YET" in the result;
-- create those accounts and run this file again.
--
-- To change someone's access later: Supabase -> Table Editor -> admin_users -> tick / untick
-- can_sales, can_finance, can_services. (Running this file again resets the people listed below
-- to what is written here.) Admins NOT in the list below keep their current access.

-- 1. Access columns --------------------------------------------------------------------------
alter table admin_users add column if not exists email text;
-- Existing admins keep full access (default true when the column is added) ...
alter table admin_users add column if not exists can_sales    boolean not null default true;
alter table admin_users add column if not exists can_finance  boolean not null default true;
alter table admin_users add column if not exists can_services boolean not null default true;
-- ... but anyone added later starts with no area until it is ticked
alter table admin_users alter column can_sales    set default false;
alter table admin_users alter column can_finance  set default false;
alter table admin_users alter column can_services set default false;

update admin_users a set email = u.email from auth.users u where u.id = a.user_id and a.email is distinct from u.email;

-- 2. Helpers ---------------------------------------------------------------------------------
-- admin_can('sales' | 'finance' | 'services'): is the signed-in user an admin with that area?
create or replace function admin_can(area text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from admin_users
     where user_id = auth.uid()
       and case area when 'sales' then can_sales
                     when 'finance' then can_finance
                     when 'services' then can_services
                     else false end
  );
$$;
revoke all on function admin_can(text) from public;
grant execute on function admin_can(text) to anon, authenticated, service_role;

-- my_admin_access(): what the signed-in admin may open (null = not an admin). Used by the website.
create or replace function my_admin_access() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('sales', can_sales, 'finance', can_finance, 'services', can_services)
    from admin_users where user_id = auth.uid();
$$;
revoke all on function my_admin_access() from public;
grant execute on function my_admin_access() to authenticated;

-- 3. Database rules per area ------------------------------------------------------------------
-- (Public reading of the website — products, events, banners, jobs — is not changed.)

-- Sales: catalogue, quotations, enquiries, events
drop policy if exists "admin all brands" on brands;
create policy "admin all brands" on brands for all using (admin_can('sales')) with check (admin_can('sales'));
drop policy if exists "admin all categories" on categories;
create policy "admin all categories" on categories for all using (admin_can('sales')) with check (admin_can('sales'));
drop policy if exists "admin all products" on products;
create policy "admin all products" on products for all using (admin_can('sales')) with check (admin_can('sales'));
drop policy if exists "admin all quotations" on quotations;
create policy "admin all quotations" on quotations for all using (admin_can('sales')) with check (admin_can('sales'));
drop policy if exists "admin all quotation items" on quotation_items;
create policy "admin all quotation items" on quotation_items for all using (admin_can('sales')) with check (admin_can('sales'));
drop policy if exists "admin all enquiries" on enquiries;
create policy "admin all enquiries" on enquiries for all using (admin_can('sales')) with check (admin_can('sales'));
drop policy if exists "admin all events" on events;
create policy "admin all events" on events for all using (admin_can('sales')) with check (admin_can('sales'));

drop policy if exists "admin upload product images" on storage.objects;
create policy "admin upload product images" on storage.objects for insert with check (bucket_id = 'product-images' and admin_can('sales'));
drop policy if exists "admin update product images" on storage.objects;
create policy "admin update product images" on storage.objects for update using (bucket_id = 'product-images' and admin_can('sales'));
drop policy if exists "admin delete product images" on storage.objects;
create policy "admin delete product images" on storage.objects for delete using (bucket_id = 'product-images' and admin_can('sales'));
drop policy if exists "admin upload event images" on storage.objects;
create policy "admin upload event images" on storage.objects for insert with check (bucket_id = 'events' and admin_can('sales'));
drop policy if exists "admin update event images" on storage.objects;
create policy "admin update event images" on storage.objects for update using (bucket_id = 'events' and admin_can('sales'));
drop policy if exists "admin delete event images" on storage.objects;
create policy "admin delete event images" on storage.objects for delete using (bucket_id = 'events' and admin_can('sales'));

-- Banners: Sales OR Admin/Finance (the Banners tile is in both)
drop policy if exists "admin all promotions" on promotions;
create policy "admin all promotions" on promotions for all
  using (admin_can('sales') or admin_can('finance')) with check (admin_can('sales') or admin_can('finance'));
drop policy if exists "admin upload promotion images" on storage.objects;
create policy "admin upload promotion images" on storage.objects for insert with check (bucket_id = 'promotions' and (admin_can('sales') or admin_can('finance')));
drop policy if exists "admin update promotion images" on storage.objects;
create policy "admin update promotion images" on storage.objects for update using (bucket_id = 'promotions' and (admin_can('sales') or admin_can('finance')));
drop policy if exists "admin delete promotion images" on storage.objects;
create policy "admin delete promotion images" on storage.objects for delete using (bucket_id = 'promotions' and (admin_can('sales') or admin_can('finance')));

-- Admin / Finance: job openings, applications and CVs
drop policy if exists "admin all jobs" on jobs;
create policy "admin all jobs" on jobs for all using (admin_can('finance')) with check (admin_can('finance'));
drop policy if exists "admin all job applications" on job_applications;
create policy "admin all job applications" on job_applications for all using (admin_can('finance')) with check (admin_can('finance'));
drop policy if exists "admin reads cvs" on storage.objects;
create policy "admin reads cvs" on storage.objects for select using (bucket_id = 'cvs' and admin_can('finance'));
drop policy if exists "admin deletes cvs" on storage.objects;
create policy "admin deletes cvs" on storage.objects for delete using (bucket_id = 'cvs' and admin_can('finance'));

-- Services: service requests, service portal, calibration log
drop policy if exists "admin all service requests" on service_requests;
create policy "admin all service requests" on service_requests for all using (admin_can('services')) with check (admin_can('services'));
drop policy if exists "admin all service jobs" on service_jobs;
create policy "admin all service jobs" on service_jobs for all using (admin_can('services')) with check (admin_can('services'));
drop policy if exists "admin all report counters" on service_report_counters;
create policy "admin all report counters" on service_report_counters for all using (admin_can('services')) with check (admin_can('services'));
drop policy if exists "admin all calibrations" on calibrations;
create policy "admin all calibrations" on calibrations for all using (admin_can('services')) with check (admin_can('services'));
drop policy if exists "admin all sticker counters" on calibration_sticker_counters;
create policy "admin all sticker counters" on calibration_sticker_counters for all using (admin_can('services')) with check (admin_can('services'));
drop policy if exists "admin upload service photos" on storage.objects;
create policy "admin upload service photos" on storage.objects for insert with check (bucket_id = 'service-photos' and admin_can('services'));
drop policy if exists "admin update service photos" on storage.objects;
create policy "admin update service photos" on storage.objects for update using (bucket_id = 'service-photos' and admin_can('services'));
drop policy if exists "admin delete service photos" on storage.objects;
create policy "admin delete service photos" on storage.objects for delete using (bucket_id = 'service-photos' and admin_can('services'));

-- 4. Who can open what (true = can open, false = cannot) --------------------------------------
drop table if exists pg_temp.staff_access;
create temp table staff_access (email text, can_sales boolean, can_finance boolean, can_services boolean);
insert into staff_access values
  --  email                                sales  admin/finance  service
  ('service@tayscientific.com.my',         false, false, true ),
  ('yihong.tan@tayscientific.com.my',      true,  true,  true ),
  ('sales2@tayscientific.com.my',          true,  false, true ),
  ('sales@tayscientific.com.my',           true,  false, true ),
  ('sales3@tayscientific.com.my',          true,  false, true ),
  ('amon@tayscientific.com.my',            true,  true,  true ),
  ('jacqie@tayscientific.com.my',          true,  true,  true ),
  ('accounts@tayscientific.com.my',        false, true,  false),
  ('admin@tayscientific.com.my',           true,  true,  false),
  ('tan@tayscientific.com.my',             true,  false, true ),
  ('adam@tayscientific.com.my',            true,  false, true ),
  ('cs.del@tayscientific.com.my',          true,  false, true ),
  ('helen@tayscientific.com.my',           true,  false, false),
  ('kksales@tayscientific.com.my',         true,  false, false),
  ('kkenquiry@tayscientific.com.my',       true,  false, false),
  ('info@tayscientific.com.my',            true,  true,  true ),
  ('wong@tayscientific.com.my',            true,  true,  true );

insert into admin_users (user_id, email, can_sales, can_finance, can_services)
select u.id, u.email, s.can_sales, s.can_finance, s.can_services
  from staff_access s join auth.users u on lower(u.email) = lower(s.email)
on conflict (user_id) do update
   set email = excluded.email, can_sales = excluded.can_sales,
       can_finance = excluded.can_finance, can_services = excluded.can_services;

-- 5. Result: everyone on the admin list, plus listed emails that still need a sign-in account
select coalesce(a.email, s.email) as email,
       coalesce(a.can_sales, s.can_sales) as sales,
       coalesce(a.can_finance, s.can_finance) as admin_finance,
       coalesce(a.can_services, s.can_services) as services,
       case when a.user_id is null then 'NO ACCOUNT YET: create it in Authentication -> Users, then run this file again'
            else 'OK' end as status
  from admin_users a
  full join staff_access s on lower(s.email) = lower(a.email)
 order by status desc, 1;
