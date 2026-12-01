-- WEBSITE VISITORS: a simple visitor counter kept in your own Supabase (no Google Analytics, no cookies).
-- Run in Supabase -> SQL Editor (choose "Run without RLS" if asked). Safe to run again.
--
-- What is saved for each page view: the page, the time, phone/tablet/computer, where the visitor came from
-- (Google, Facebook, typed the address...) and a scrambled visitor code that changes every day.
-- NOT saved: names, emails, IP addresses or anything typed in forms.
-- Records older than 25 months are deleted automatically (so "this year vs last year" still works).

create table if not exists page_views (
  id bigint generated always as identity primary key,
  viewed_at timestamptz not null default now(),
  day date not null default (now() at time zone 'Asia/Kuala_Lumpur')::date,  -- Malaysia date
  path text not null,
  visitor text not null,                 -- scrambled code, changes daily, cannot be traced back to a person
  device text not null default 'computer' check (device in ('phone', 'tablet', 'computer')),
  source text                            -- only on the first page of a visit: google, facebook, whatsapp, direct...
);
create index if not exists page_views_day_idx on page_views (day);
create index if not exists page_views_recent_idx on page_views (visitor, path, viewed_at desc);
create index if not exists page_views_visitor_day_idx on page_views (visitor, day);

-- Row security ON with no policies: nobody can read or write the table directly.
-- The website server records views with record_page_view(); admins read totals with visitor_stats().
alter table page_views enable row level security;
revoke all on page_views from anon, authenticated;
grant all on page_views to service_role;

-- Record one page view (called only by the website server with the service role key).
-- The same visitor opening the same page again within 30 minutes is counted once (stops refresh-spamming),
-- and one visitor counts at most 300 page views a day (stops someone flooding the counter).
create or replace function record_page_view(p_path text, p_visitor text, p_device text, p_source text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from page_views where visitor = p_visitor and path = p_path and viewed_at > now() - interval '30 minutes') then
    return false;
  end if;
  if (select count(*) from page_views where visitor = p_visitor and day = (now() at time zone 'Asia/Kuala_Lumpur')::date) >= 300 then
    return false;
  end if;
  insert into page_views (path, visitor, device, source)
  values (left(p_path, 200), left(p_visitor, 64),
          case when p_device in ('phone', 'tablet', 'computer') then p_device else 'computer' end,
          nullif(left(p_source, 40), ''));
  -- Tidy up now and then (about 1 in 200 views)
  if random() < 0.005 then
    delete from page_views where day < (now() at time zone 'Asia/Kuala_Lumpur')::date - interval '25 months';
  end if;
  return true;
end $$;
revoke all on function record_page_view(text, text, text, text) from public, anon, authenticated;
grant execute on function record_page_view(text, text, text, text) to service_role;

-- Totals for a period (admins only). p_group: 'hour' (one day), 'day' (week / month) or 'month' (year).
-- "visitors" = different people per day (someone who comes on 3 days counts 3 times).
create or replace function visitor_stats(p_from date, p_to date, p_group text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  result jsonb;
begin
  if not is_admin() then
    raise exception 'Admins only';
  end if;
  with v as (
    select * from page_views where day between p_from and p_to
  ), buckets as (
    select case p_group
             when 'hour'  then extract(hour from viewed_at at time zone 'Asia/Kuala_Lumpur')::int
             when 'month' then extract(month from day)::int
             else (day - p_from)::int end as b,
           visitor, day
      from v
  )
  select jsonb_build_object(
    'views',    (select count(*) from v),
    'visitors', (select count(distinct (day, visitor)) from v),
    'series',   coalesce((select jsonb_agg(jsonb_build_object('b', b, 'views', n, 'visitors', u) order by b)
                            from (select b, count(*) n, count(distinct (day, visitor)) u from buckets group by b) s), '[]'::jsonb),
    'pages',    coalesce((select jsonb_agg(jsonb_build_object('path', path, 'views', n) order by n desc)
                            from (select path, count(*) n from v group by path order by n desc limit 10) s), '[]'::jsonb),
    'sources',  coalesce((select jsonb_agg(jsonb_build_object('source', source, 'n', n) order by n desc)
                            from (select source, count(*) n from v where source is not null group by source) s), '[]'::jsonb),
    'devices',  coalesce((select jsonb_agg(jsonb_build_object('device', device, 'n', n) order by n desc)
                            from (select device, count(distinct (day, visitor)) n from v group by device) s), '[]'::jsonb)
  ) into result;
  return result;
end $$;
revoke all on function visitor_stats(date, date, text) from public, anon;
grant execute on function visitor_stats(date, date, text) to authenticated;

select count(*) as page_views_so_far from page_views;
