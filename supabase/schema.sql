-- =====================================================================
-- Wunschwerk – Datenbank-Einrichtung für Supabase
-- Einmal komplett im SQL Editor ausführen (New query → einfügen → Run).
-- Kann gefahrlos erneut ausgeführt werden.
-- =====================================================================

-- ---------- Tabellen ----------
create table if not exists public.members (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  role text not null default 'member' check (role in ('admin','member')),
  created_at timestamptz not null default now()
);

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
  by_id uuid not null references public.members(id) on delete cascade default auth.uid(),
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
  member_id uuid not null references public.members(id) on delete cascade default auth.uid(),
  wish_id uuid not null references public.wishes(id) on delete cascade,
  text text not null default '',
  primary key (member_id, wish_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  to_target text not null,              -- 'all' | 'admins' | <member-uuid>
  text text not null,
  from_id uuid references public.members(id) on delete set null default auth.uid(),
  fest_id uuid references public.feste(id) on delete set null,
  link text,
  created_at timestamptz not null default now()
);

create table if not exists public.notification_reads (
  notification_id uuid not null references public.notifications(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade default auth.uid(),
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
insert into public.settings (id) values (1) on conflict do nothing;

create index if not exists wishes_fest_idx on public.wishes(fest_id);
create index if not exists feste_kid_idx on public.feste(kid_id);
create index if not exists notifications_created_idx on public.notifications(created_at desc);

-- ---------- Hilfsfunktionen ----------
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from members where id = auth.uid()) $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from members where id = auth.uid() and role = 'admin') $$;

create or replace function public.member_name(p uuid) returns text
language sql stable security definer set search_path = public as
$$ select coalesce((select name from members where id = p), 'Jemand') $$;

-- ---------- Row Level Security ----------
alter table public.members enable row level security;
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
    and tablename in ('members','kids','feste','wishes','suggestions','notes','notifications','notification_reads','settings')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;

-- Mitglieder
create policy members_read on public.members for select using (is_member());
create policy members_admin_update on public.members for update using (is_admin());
create policy members_admin_delete on public.members for delete using (is_admin() and id <> auth.uid());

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
create policy sugg_read on public.suggestions for select using (is_admin() or by_id = auth.uid());
create policy sugg_insert on public.suggestions for insert with check (is_member() and by_id = auth.uid());
create policy sugg_admin on public.suggestions for update using (is_admin());

-- Private Notizen: nur die eigenen
create policy notes_own on public.notes for all using (member_id = auth.uid()) with check (member_id = auth.uid() and is_member());

-- Mitteilungen
create policy notif_read on public.notifications for select using (
  is_member() and (to_target = 'all' or to_target = auth.uid()::text or (to_target = 'admins' and is_admin())));
create policy notif_insert on public.notifications for insert with check (is_member() and from_id = auth.uid());
create policy reads_own on public.notification_reads for all using (member_id = auth.uid()) with check (member_id = auth.uid());

-- ---------- Funktionen für Aktionen ----------

-- Familie beitreten. Die allererste Person wird automatisch Admin.
create or replace function public.join_family(p_code text, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare v_first boolean;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from members where id = auth.uid()) then
    update members set name = coalesce(nullif(trim(p_name), ''), name) where id = auth.uid();
    return 'schon_dabei';
  end if;
  v_first := not exists (select 1 from members);
  if not v_first and coalesce(p_code, '') <> (select invite_code from settings where id = 1) then
    raise exception 'Einladungslink ungültig';
  end if;
  insert into members (id, name, role) values (auth.uid(), trim(p_name), case when v_first then 'admin' else 'member' end);
  if not v_first then
    insert into notifications (to_target, text, from_id) values ('admins', trim(p_name) || ' ist der Familie beigetreten 👋', auth.uid());
  end if;
  return case when v_first then 'admin' else 'member' end;
end $$;

create or replace function public.family_has_members() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from members) $$;

-- Reservieren
create or replace function public.reserve_wish(p_wish uuid) returns void
language plpgsql security definer set search_path = public as $$
declare w wishes; k text;
begin
  if not is_member() then raise exception 'Kein Mitglied'; end if;
  update wishes set status = 'reserviert', reserved_by = auth.uid(), reserved_at = now()
    where id = p_wish and status = 'offen' returning * into w;
  if w.id is null then raise exception 'Schon vergeben'; end if;
  select kids.name into k from feste join kids on kids.id = feste.kid_id where feste.id = w.fest_id;
  insert into notifications (to_target, text, from_id, fest_id)
    values ('admins', member_name(auth.uid()) || ' kümmert sich um „' || w.title || '“ für ' || coalesce(k, '') || ' 🎁', auth.uid(), w.fest_id);
end $$;

create or replace function public.set_bought(p_wish uuid, p_bought boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update wishes set status = case when p_bought then 'gekauft' else 'reserviert' end
    where id = p_wish and reserved_by = auth.uid();
end $$;

create or replace function public.release_wish(p_wish uuid) returns void
language plpgsql security definer set search_path = public as $$
declare w wishes;
begin
  update wishes set status = 'offen', reserved_by = null, reserved_at = null
    where id = p_wish and (reserved_by = auth.uid() or is_admin()) returning * into w;
  if w.id is not null then
    insert into notifications (to_target, text, from_id, fest_id) values ('all', '„' || w.title || '“ ist wieder frei', auth.uid(), w.fest_id);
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
      'Dein Vorschlag „' || s.title || '“ wurde angenommen ✓' || case when s.self_gift then ' Er liegt schon auf deinem Zettel.' else '' end, auth.uid(), s.fest_id);
  else
    insert into notifications (to_target, text, from_id) values (s.by_id::text,
      'Dein Vorschlag „' || s.title || '“ passt leider nicht' || coalesce(': ' || nullif(p_reason, ''), '.'), auth.uid());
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
grant execute on function public.join_family(text, text), public.family_has_members(), public.reserve_wish(uuid), public.set_bought(uuid, boolean),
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

-- ---------- Startdaten: die Kinder ----------
insert into public.kids (name)
select n from (values ('Malia'), ('Nele')) v(n)
where not exists (select 1 from public.kids);
