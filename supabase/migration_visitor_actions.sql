-- WEBSITE VISITORS, part 2: what visitors DO (add to quote cart, click WhatsApp, send a quotation, search...)
-- and anonymous visitor journeys ("Google -> Home -> Products -> Balance X -> Quote cart -> Sent quotation").
-- Run AFTER supabase-new-project-9-visitor-stats.sql, in Supabase -> SQL Editor. Safe to run again.
--
-- Safe for customers:
--   * No names, emails, phone numbers, IP addresses or form contents are saved. Never linked to a quotation or enquiry.
--   * The visitor code changes every day, so nobody can follow a person from one day to the next.
--   * Searches that look like an email or phone number are not saved.
--   * Journeys can only be viewed for the last 90 days. Action records are deleted after 25 months.
-- Safe for us:
--   * Nobody can read or write the table directly; only the website server records actions, only admins read them.
--   * Only a fixed list of actions is accepted, labels are short, and one visitor is limited to 200 actions a day.

create table if not exists visit_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  day date not null default (now() at time zone 'Asia/Kuala_Lumpur')::date,
  visitor text not null,
  kind text not null check (kind in ('add_to_cart', 'quotation_sent', 'enquiry_sent', 'service_request_sent',
                                     'application_sent', 'whatsapp', 'phone', 'email', 'search')),
  label text,                      -- product code (add_to_cart) or search words (search); otherwise empty
  path text                        -- page where it happened
);
create index if not exists visit_events_day_idx on visit_events (day);
create index if not exists visit_events_visitor_idx on visit_events (visitor, day, at);

alter table visit_events enable row level security;
revoke all on visit_events from anon, authenticated;
grant all on visit_events to service_role;

-- Record one action (website server only).
create or replace function record_visit_event(p_visitor text, p_kind text, p_label text, p_path text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
begin
  if p_kind not in ('add_to_cart', 'quotation_sent', 'enquiry_sent', 'service_request_sent', 'application_sent', 'whatsapp', 'phone', 'email', 'search') then
    return false;
  end if;
  -- the same action twice within 10 seconds counts once (double clicks)
  if exists (select 1 from visit_events where visitor = p_visitor and kind = p_kind and coalesce(label, '') = coalesce(p_label, '')
             and at > now() - interval '10 seconds') then
    return false;
  end if;
  if (select count(*) from visit_events where visitor = p_visitor and day = today) >= 200 then
    return false;
  end if;
  insert into visit_events (visitor, kind, label, path)
  values (left(p_visitor, 64), p_kind, nullif(left(p_label, 80), ''), nullif(left(p_path, 200), ''));
  if random() < 0.005 then
    delete from visit_events where day < today - interval '25 months';
  end if;
  return true;
end $$;
revoke all on function record_visit_event(text, text, text, text) from public, anon, authenticated;
grant execute on function record_visit_event(text, text, text, text) to service_role;

-- A. Action totals for a period (admins only)
create or replace function visitor_actions(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  result jsonb;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  with e as (select * from visit_events where day between p_from and p_to)
  select jsonb_build_object(
    'counts',   coalesce((select jsonb_object_agg(kind, n) from (select kind, count(*) n from e group by kind) s), '{}'::jsonb),
    'cart',     coalesce((select jsonb_agg(jsonb_build_object('slug', label, 'n', n) order by n desc)
                            from (select label, count(*) n from e where kind = 'add_to_cart' and label is not null group by label order by n desc limit 10) s), '[]'::jsonb),
    'searches', coalesce((select jsonb_agg(jsonb_build_object('q', label, 'n', n) order by n desc)
                            from (select label, count(*) n from e where kind = 'search' and label is not null group by label order by n desc limit 15) s), '[]'::jsonb),
    -- visitors who added to the quote cart, and how many of them sent a quotation the same day
    'cart_visitors', (select count(distinct (day, visitor)) from e where kind = 'add_to_cart'),
    'cart_then_sent', (select count(distinct (day, visitor)) from e a where kind = 'add_to_cart'
                         and exists (select 1 from e b where b.visitor = a.visitor and b.day = a.day and b.kind = 'quotation_sent'))
  ) into result;
  return result;
end $$;
revoke all on function visitor_actions(date, date) from public, anon;
grant execute on function visitor_actions(date, date) to authenticated;

-- B. Anonymous journeys (admins only, last 90 days only). p_filter: 'all', 'sent' (sent a form), 'cart_not_sent' (left without sending)
create or replace function visitor_journeys(p_from date, p_to date, p_filter text, p_limit int, p_offset int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  result jsonb;
  oldest date := (now() at time zone 'Asia/Kuala_Lumpur')::date - 90;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  with visits as (
    select day, visitor, min(viewed_at) as started, max(viewed_at) as last_view, count(*) as pages,
           (array_agg(source order by viewed_at) filter (where source is not null))[1] as source,
           (array_agg(device order by viewed_at))[1] as device
      from page_views
     where day between greatest(p_from, oldest) and p_to
     group by day, visitor
  ), flagged as (
    select v.*,
           exists (select 1 from visit_events e where e.visitor = v.visitor and e.day = v.day
                    and e.kind in ('quotation_sent', 'enquiry_sent', 'service_request_sent', 'application_sent')) as sent,
           exists (select 1 from visit_events e where e.visitor = v.visitor and e.day = v.day and e.kind = 'add_to_cart') as carted
      from visits v
  ), chosen as (
    select * from flagged
     where case p_filter when 'sent' then sent when 'cart_not_sent' then carted and not sent else true end
  )
  select jsonb_build_object(
    'total', (select count(*) from chosen),
    'items', coalesce((select jsonb_agg(j order by (j->>'started') desc) from (
      select jsonb_build_object(
        'code', upper(left(md5(c.day::text || c.visitor), 5)),   -- short display code, different from the stored one
        'day', c.day, 'started', c.started, 'pages', c.pages, 'source', c.source, 'device', c.device, 'sent', c.sent,
        'minutes', ceil(extract(epoch from (greatest(c.last_view, coalesce((select max(at) from visit_events e where e.visitor = c.visitor and e.day = c.day), c.last_view)) - c.started)) / 60),
        'steps', (select jsonb_agg(st order by st->>'t') from (
                    select jsonb_build_object('t', viewed_at, 'type', 'page', 'path', path) st
                      from page_views pv where pv.visitor = c.visitor and pv.day = c.day
                    union all
                    select jsonb_build_object('t', at, 'type', kind, 'label', label, 'path', path)
                      from visit_events e where e.visitor = c.visitor and e.day = c.day
                    order by 1 limit 60) x)
      ) j
      from chosen c order by c.started desc limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0)
    ) s), '[]'::jsonb)
  ) into result;
  return result;
end $$;
revoke all on function visitor_journeys(date, date, text, int, int) from public, anon;
grant execute on function visitor_journeys(date, date, text, int, int) to authenticated;

select count(*) as actions_so_far from visit_events;
