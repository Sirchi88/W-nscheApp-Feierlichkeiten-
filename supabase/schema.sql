-- =====================================================================
-- Wunschwerk – Datenbank-Einrichtung für Supabase
-- Einmal komplett im SQL Editor ausführen (New query → einfügen → Run).
-- Kann gefahrlos erneut ausgeführt werden.
-- Anmeldung ohne E-Mail: Jedes Gerät bekommt eine anonyme Supabase-Sitzung und wird
-- über den Einladungscode mit einer Person der Familie verknüpft (member_devices).
-- =====================================================================

-- ---------- Tabellen ----------
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null default 'member' check (role in ('admin','member')),
  created_at timestamptz not null default now()
);

-- Welches Gerät (anonyme Sitzung) gehört zu welcher Person
create table if not exists public.member_devices (
  auth_uid uuid primary key references auth.users(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Admin-PINs (nur über Funktionen erreichbar)
create table if not exists public.member_pins (
  member_id uuid primary key references public.members(id) on delete cascade,
  pin_hash text not null
);

-- Die Person, die zum aktuellen Gerät gehört
create or replace function public.me_id() returns uuid
language sql stable security definer set search_path = public as
$$ select member_id from member_devices where auth_uid = auth.uid() $$;

create table if not exists public.kids (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  birthday date,
  photo_path text,
  created_at timestamptz not null default now()
);

create table if not exists public.feste (
  id uuid primary key default gen_random_uuid(),
  kid_id uuid not null references public.kids(id) on delete cascade,
  anlass text not null,
  title text,
  datum date not null,
  note text,
  auto boolean not null default false,
  archived boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.wishes (
  id uuid primary key default gen_random_uuid(),
  fest_id uuid not null references public.feste(id) on delete cascade,
  title text not null,
  descr text,
  details text,
  qty int not null default 1,
  price numeric(10,2),
  links jsonb not null default '[]'::jsonb,
  prio boolean not null default false,
  emoji text,
  image text,
  status text not null default 'offen' check (status in ('offen','reserviert','gekauft')),
  reserved_by uuid references public.members(id) on delete set null,
  reserved_at timestamptz,
  created_by uuid references public.members(id) on delete set null,
  from_suggestion boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.suggestions (
  id uuid primary key default gen_random_uuid(),
  fest_id uuid not null references public.feste(id) on delete cascade,
  by_id uuid not null references public.members(id) on delete cascade default public.me_id(),
  title text not null,
  url text,
  price numeric(10,2),
  note text,
  self_gift boolean not null default false,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  reason text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.notes (
  member_id uuid not null references public.members(id) on delete cascade default public.me_id(),
  wish_id uuid not null references public.wishes(id) on delete cascade,
  text text not null default '',
  primary key (member_id, wish_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  to_target text not null,              -- 'all' | 'admins' | <member-uuid>
  text text not null,
  from_id uuid references public.members(id) on delete set null default public.me_id(),
  fest_id uuid references public.feste(id) on delete set null,
  link text,
  created_at timestamptz not null default now()
);

create table if not exists public.notification_reads (
  notification_id uuid not null references public.notifications(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade default public.me_id(),
  primary key (notification_id, member_id)
);

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  auto_feste boolean not null default true,
  reminder_days int[] not null default '{14,3}',
  invite_code text not null default replace(gen_random_uuid()::text, '-', ''),
  family_photo_path text,
  wink_path text,
  wink_enabled boolean not null default true,
  dismissed_auto text[] not null default '{}'
);
alter table public.settings add column if not exists fest_tabs boolean not null default true;
insert into public.settings (id) values (1) on conflict do nothing;

create index if not exists wishes_fest_idx on public.wishes(fest_id);
create index if not exists feste_kid_idx on public.feste(kid_id);
create index if not exists notifications_created_idx on public.notifications(created_at desc);

-- ---------- Hilfsfunktionen ----------
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from member_devices where auth_uid = auth.uid()) $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from member_devices d join members m on m.id = d.member_id where d.auth_uid = auth.uid() and m.role = 'admin') $$;

create or replace function public.member_name(p uuid) returns text
language sql stable security definer set search_path = public as
$$ select coalesce((select name from members where id = p), 'Jemand') $$;

-- ---------- Row Level Security ----------
alter table public.members enable row level security;
alter table public.member_devices enable row level security;
alter table public.member_pins enable row level security;
alter table public.kids enable row level security;
alter table public.feste enable row level security;
alter table public.wishes enable row level security;
alter table public.suggestions enable row level security;
alter table public.notes enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_reads enable row level security;
alter table public.settings enable row level security;

do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('members','member_devices','member_pins','kids','feste','wishes','suggestions','notes','notifications','notification_reads','settings')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;

-- Mitglieder
create policy members_read on public.members for select using (is_member());
create policy members_admin_update on public.members for update using (is_admin());
create policy members_admin_delete on public.members for delete using (is_admin() and id <> me_id());
create policy devices_own on public.member_devices for select using (auth_uid = auth.uid());
create policy devices_leave on public.member_devices for delete using (auth_uid = auth.uid());

-- Kinder, Feste, Einstellungen: alle lesen, Admins schreiben
create policy kids_read on public.kids for select using (is_member());
create policy kids_admin on public.kids for all using (is_admin()) with check (is_admin());
create policy feste_read on public.feste for select using (is_member());
create policy feste_admin on public.feste for all using (is_admin()) with check (is_admin());
create policy settings_read on public.settings for select using (is_member());
create policy settings_admin on public.settings for update using (is_admin()) with check (is_admin());

-- Wünsche: alle lesen, Admins schreiben; Reservieren läuft über Funktionen
create policy wishes_read on public.wishes for select using (is_member());
create policy wishes_admin on public.wishes for all using (is_admin()) with check (is_admin());

-- Vorschläge: Admins sehen alle, Mitglieder ihre eigenen
create policy sugg_read on public.suggestions for select using (is_admin() or by_id = me_id());
create policy sugg_insert on public.suggestions for insert with check (is_member() and by_id = me_id());
create policy sugg_admin on public.suggestions for update using (is_admin());

-- Private Notizen: nur die eigenen
create policy notes_own on public.notes for all using (member_id = me_id()) with check (member_id = me_id() and is_member());

-- Mitteilungen
create policy notif_read on public.notifications for select using (
  is_member() and (to_target = 'all' or to_target = me_id()::text or (to_target = 'admins' and is_admin())));
create policy notif_insert on public.notifications for insert with check (is_member() and from_id = me_id());
create policy reads_own on public.notification_reads for all using (member_id = me_id()) with check (member_id = me_id());

-- ---------- Funktionen für Aktionen ----------

-- Einladungscode prüfen (die allererste Person braucht keinen)
create or replace function public.check_code(p_code text) returns boolean
language sql stable security definer set search_path = public as
$$ select not exists (select 1 from members) or coalesce(p_code, '') = (select invite_code from settings where id = 1) $$;

-- Wer ist schon dabei? (für die Namensauswahl beim ersten Öffnen)
create or replace function public.family_roster(p_code text) returns table (id uuid, name text, role text, has_pin boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not check_code(p_code) then raise exception 'Einladungslink ungültig'; end if;
  return query select m.id, m.name, m.role, exists (select 1 from member_pins p where p.member_id = m.id) from members m order by m.created_at;
end $$;

-- Neu beitreten. Die allererste Person wird automatisch Admin.
create or replace function public.join_family(p_code text, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare v_first boolean; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if nullif(trim(p_name), '') is null then raise exception 'Name fehlt'; end if;
  if not check_code(p_code) then raise exception 'Einladungslink ungültig'; end if;
  v_first := not exists (select 1 from members);
  insert into members (name, role) values (trim(p_name), case when v_first then 'admin' else 'member' end) returning id into v_id;
  insert into member_devices (auth_uid, member_id) values (auth.uid(), v_id)
    on conflict (auth_uid) do update set member_id = excluded.member_id;
  if not v_first then
    insert into notifications (to_target, text, from_id) values ('admins', trim(p_name) || ' ist der Familie beigetreten 👋', v_id);
  end if;
  return case when v_first then 'admin' else 'member' end;
end $$;

-- Als bestehende Person auf diesem Gerät anmelden (Admins mit PIN)
create or replace function public.claim_member(p_code text, p_member uuid, p_pin text default null) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_hash text;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if not check_code(p_code) then raise exception 'Einladungslink ungültig'; end if;
  if not exists (select 1 from members where id = p_member) then raise exception 'Person nicht gefunden'; end if;
  select pin_hash into v_hash from member_pins where member_id = p_member;
  if v_hash is not null and (p_pin is null or crypt(p_pin, v_hash) <> v_hash) then raise exception 'PIN falsch'; end if;
  insert into member_devices (auth_uid, member_id) values (auth.uid(), p_member)
    on conflict (auth_uid) do update set member_id = excluded.member_id;
end $$;

-- Eigenen PIN setzen oder entfernen
create or replace function public.set_my_pin(p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if me_id() is null then raise exception 'Nicht angemeldet'; end if;
  if nullif(p_pin, '') is null then delete from member_pins where member_id = me_id(); return; end if;
  if p_pin !~ '^[0-9]{4,8}$' then raise exception 'PIN: 4 bis 8 Ziffern'; end if;
  insert into member_pins (member_id, pin_hash) values (me_id(), crypt(p_pin, gen_salt('bf')))
    on conflict (member_id) do update set pin_hash = excluded.pin_hash;
end $$;

create or replace function public.my_pin_set() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from member_pins where member_id = me_id()) $$;

create or replace function public.family_has_members() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from members) $$;

-- Reservieren
create or replace function public.reserve_wish(p_wish uuid) returns void
language plpgsql security definer set search_path = public as $$
declare w wishes; k text;
begin
  if not is_member() then raise exception 'Kein Mitglied'; end if;
  update wishes set status = 'reserviert', reserved_by = me_id(), reserved_at = now()
    where id = p_wish and status = 'offen' returning * into w;
  if w.id is null then raise exception 'Schon vergeben'; end if;
  select kids.name into k from feste join kids on kids.id = feste.kid_id where feste.id = w.fest_id;
  insert into notifications (to_target, text, from_id, fest_id)
    values ('admins', member_name(me_id()) || ' kümmert sich um „' || w.title || '“ für ' || coalesce(k, '') || ' 🎁', me_id(), w.fest_id);
end $$;

create or replace function public.set_bought(p_wish uuid, p_bought boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update wishes set status = case when p_bought then 'gekauft' else 'reserviert' end
    where id = p_wish and reserved_by = me_id();
end $$;

create or replace function public.release_wish(p_wish uuid) returns void
language plpgsql security definer set search_path = public as $$
declare w wishes;
begin
  update wishes set status = 'offen', reserved_by = null, reserved_at = null
    where id = p_wish and (reserved_by = me_id() or is_admin()) returning * into w;
  if w.id is not null then
    insert into notifications (to_target, text, from_id, fest_id) values ('all', '„' || w.title || '“ ist wieder frei', me_id(), w.fest_id);
  end if;
end $$;

-- Vorschlag annehmen / ablehnen
create or replace function public.decide_suggestion(p_id uuid, p_accept boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare s suggestions;
begin
  if not is_admin() then raise exception 'Nur Admins'; end if;
  update suggestions set status = case when p_accept then 'accepted' else 'rejected' end, reason = p_reason, decided_at = now()
    where id = p_id and status = 'pending' returning * into s;
  if s.id is null then return; end if;
  if p_accept then
    insert into wishes (fest_id, title, descr, price, links, status, reserved_by, reserved_at, created_by, from_suggestion)
    values (s.fest_id, s.title, s.note, s.price,
            case when coalesce(s.url, '') <> '' then jsonb_build_array(jsonb_build_object('url', s.url)) else '[]'::jsonb end,
            case when s.self_gift then 'reserviert' else 'offen' end,
            case when s.self_gift then s.by_id end, case when s.self_gift then now() end, s.by_id, true);
    insert into notifications (to_target, text, from_id, fest_id) values (s.by_id::text,
      'Dein Vorschlag „' || s.title || '“ wurde angenommen ✓' || case when s.self_gift then ' Er liegt schon auf deinem Zettel.' else '' end, me_id(), s.fest_id);
  else
    insert into notifications (to_target, text, from_id) values (s.by_id::text,
      'Dein Vorschlag „' || s.title || '“ passt leider nicht' || coalesce(': ' || nullif(p_reason, ''), '.'), me_id());
  end if;
end $$;

-- Ostersonntag (Gauß)
create or replace function public.easter_sunday(y int) returns date
language plpgsql immutable as $$
declare a int; b int; c int; d int; e int; f int; g int; h int; i int; k int; l int; m int; mon int; dy int;
begin
  a := y % 19; b := y / 100; c := y % 100; d := b / 4; e := b % 4; f := (b + 8) / 25; g := (b - f + 1) / 3;
  h := (19*a + b - d - g + 15) % 30; i := c / 4; k := c % 4; l := (32 + 2*e + 2*i - h - k) % 7; m := (a + 11*h + 22*l) / 451;
  mon := (h + l - 7*m + 114) / 31; dy := ((h + l - 7*m + 114) % 31) + 1;
  return make_date(y, mon, dy);
end $$;

-- Automatik: vergangene Feste archivieren, wiederkehrende Feste für die nächsten 12 Monate anlegen
create or replace function public.run_automations() returns void
language plpgsql security definer set search_path = public as $$
declare st settings; kid record; yr int; cand record;
begin
  if not is_member() then return; end if;
  update feste set archived = true, archived_at = now() where not archived and datum < current_date;
  select * into st from settings where id = 1;
  if not st.auto_feste then return; end if;
  for kid in select * from kids loop
    for yr in extract(year from current_date)::int .. extract(year from current_date)::int + 1 loop
      for cand in
        select 'Weihnachten'::text as anlass, make_date(yr, 12, 24) as datum
        union all select 'Ostern', easter_sunday(yr)
        union all select 'Geburtstag', make_date(yr, extract(month from kid.birthday)::int, case when extract(month from kid.birthday) = 2 and extract(day from kid.birthday) = 29 then 28 else extract(day from kid.birthday)::int end)
          where kid.birthday is not null
      loop
        if cand.datum >= current_date and cand.datum <= current_date + 365
           and not exists (select 1 from feste where kid_id = kid.id and anlass = cand.anlass and datum = cand.datum)
           and not (kid.id::text || '|' || cand.anlass || '|' || cand.datum::text) = any (st.dismissed_auto) then
          insert into feste (kid_id, anlass, datum, auto) values (kid.id, cand.anlass, cand.datum, true);
        end if;
      end loop;
    end loop;
  end loop;
end $$;

-- Teilen-Link: eine Liste ohne Konto ansehen (ohne Namen der Schenkenden)
create or replace function public.shared_fest(p_fest uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'fest', to_jsonb(f) - 'note',
    'kid', jsonb_build_object('id', k.id, 'name', k.name, 'birthday', k.birthday),
    'wishes', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'fest_id', w.fest_id, 'title', w.title, 'descr', w.descr, 'details', w.details,
        'qty', w.qty, 'price', w.price, 'links', w.links, 'prio', w.prio, 'emoji', w.emoji, 'image', w.image,
        'status', w.status, 'created_at', w.created_at)) from wishes w where w.fest_id = f.id), '[]'::jsonb))
  from feste f join kids k on k.id = f.kid_id where f.id = p_fest and not f.archived
$$;

revoke all on function public.shared_fest(uuid) from public;
grant execute on function public.shared_fest(uuid) to anon, authenticated;
grant execute on function public.check_code(text), public.family_roster(text), public.claim_member(text, uuid, text), public.set_my_pin(text), public.my_pin_set(),
  public.join_family(text, text), public.family_has_members(), public.reserve_wish(uuid), public.set_bought(uuid, boolean),
  public.release_wish(uuid), public.decide_suggestion(uuid, boolean, text), public.run_automations() to authenticated;

-- ---------- Live-Aktualisierung ----------
do $$ declare t text; begin
  foreach t in array array['members','kids','feste','wishes','suggestions','notifications','settings'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- Foto-Speicher (privat, nur für Familienmitglieder) ----------
insert into storage.buckets (id, name, public) values ('photos', 'photos', false) on conflict (id) do nothing;
drop policy if exists "photos_read" on storage.objects;
drop policy if exists "photos_admin_write" on storage.objects;
drop policy if exists "photos_admin_update" on storage.objects;
drop policy if exists "photos_admin_delete" on storage.objects;
create policy "photos_read" on storage.objects for select using (bucket_id = 'photos' and public.is_member());
create policy "photos_admin_write" on storage.objects for insert with check (bucket_id = 'photos' and public.is_admin());
create policy "photos_admin_update" on storage.objects for update using (bucket_id = 'photos' and public.is_admin());
create policy "photos_admin_delete" on storage.objects for delete using (bucket_id = 'photos' and public.is_admin());

-- ---------- Link-Vorschau (Produktbild aus dem Shop-Link) ----------
create extension if not exists http with schema extensions;

-- Liest ein <meta>-Feld (property= oder name=, egal in welcher Reihenfolge)
create or replace function public.ww_meta(html text, key text) returns text
language sql immutable as $$
  select coalesce(
    (regexp_match(html, '<meta[^>]*(?:property|name|itemprop)\s*=\s*["'']' || key || '["''][^>]*content\s*=\s*["'']([^"'']+)', 'i'))[1],
    (regexp_match(html, '<meta[^>]*content\s*=\s*["'']([^"'']+)["''][^>]*(?:property|name|itemprop)\s*=\s*["'']' || key || '["'']', 'i'))[1]
  );
$$;

-- Wertet eine Seite aus (ohne Netz, daher gut testbar)
create or replace function public.ww_parse_preview(html text, page_url text) returns jsonb
language plpgsql immutable as $$
declare img text; ttl text; price text; origin text;
begin
  html := left(coalesce(html, ''), 800000);
  img := coalesce(
    ww_meta(html, 'og:image:secure_url'), ww_meta(html, 'og:image'), ww_meta(html, 'twitter:image'),
    ww_meta(html, 'twitter:image:src'), ww_meta(html, 'image'),
    (regexp_match(html, 'data-old-hires\s*=\s*"(https?://[^"]+)"', 'i'))[1],          -- Amazon
    (regexp_match(html, '"hiRes"\s*:\s*"(https?://[^"]+)"', 'i'))[1],                   -- Amazon
    (regexp_match(html, 'id\s*=\s*"landingImage"[^>]*src\s*=\s*"(https?://[^"]+)"', 'i'))[1],
    (regexp_match(html, '<link[^>]*rel\s*=\s*["'']image_src["''][^>]*href\s*=\s*["'']([^"'']+)', 'i'))[1]
  );
  ttl := coalesce(ww_meta(html, 'og:title'), ww_meta(html, 'twitter:title'),
                  (regexp_match(html, '<title[^>]*>([^<]+)</title>', 'i'))[1]);
  price := coalesce(ww_meta(html, 'product:price:amount'), ww_meta(html, 'og:price:amount'), ww_meta(html, 'price'));
  origin := substring(page_url from '^(https?://[^/?#]+)');
  if img like '//%' then img := 'https:' || img;
  elsif img like '/%' then img := origin || img; end if;
  img := replace(img, '&amp;', '&');
  if img !~* '^https?://' then img := null; end if;
  ttl := nullif(btrim(regexp_replace(replace(replace(replace(replace(ttl, '&amp;', '&'), '&quot;', '"'), '&#39;', ''''), '&#x27;', ''''), '\s+', ' ', 'g')), '');
  price := substring(replace(price, ',', '.') from '[0-9]+(?:\.[0-9]+)?');
  return jsonb_strip_nulls(jsonb_build_object('image', img, 'title', left(ttl, 120), 'price', price));
end $$;

-- Für die App: Link abrufen und auswerten (nur für Familienmitglieder)
create or replace function public.link_preview(p_url text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r extensions.http_response; host text;
begin
  if not is_member() then raise exception 'Nur für Familienmitglieder'; end if;
  if p_url !~* '^https?://[a-z0-9.-]+\.[a-z]{2,}([/:?#]|$)' then return '{}'::jsonb; end if;
  host := lower(substring(p_url from '^https?://([^/:?#]+)'));
  if host ~ '(^localhost$|\.local$|\.internal$|supabase)' then return '{}'::jsonb; end if;
  begin perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '8'); exception when others then null; end;
  begin
    r := extensions.http((
      'GET', p_url,
      array[
        extensions.http_header('User-Agent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'),
        extensions.http_header('Accept', 'text/html,application/xhtml+xml'),
        extensions.http_header('Accept-Language', 'de-DE,de;q=0.9')
      ], null, null
    )::extensions.http_request);
  exception when others then
    return '{}'::jsonb;
  end;
  if r.status >= 400 then return '{}'::jsonb; end if;
  return ww_parse_preview(r.content, p_url);
end $$;

revoke all on function public.link_preview(text) from public, anon;
grant execute on function public.link_preview(text) to authenticated;

-- ---------- Startdaten: die Kinder ----------
insert into public.kids (name)
select n from (values ('Malia'), ('Nele')) v(n)
where not exists (select 1 from public.kids);
