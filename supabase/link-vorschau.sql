-- ============================================================
-- Wunschwerk · Link-Vorschau
-- Holt zu einem Shop-Link das Produktbild (und Titel/Preis),
-- damit es beim Wunsch automatisch erscheint.
-- Kann beliebig oft ausgeführt werden.
-- ============================================================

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
