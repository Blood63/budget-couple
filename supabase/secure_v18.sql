-- Budget Couple v18 : mise à jour de sécurité (S2 / S4) pour un projet qui a déjà
-- exécuté schema.sql, storage.sql et l''ancienne version de secure.sql.
-- Ré-exécutable sans risque (idempotent). Ne touche pas aux données des espaces
-- ni aux fichiers Storage existants.
--
-- À faire dans Supabase > SQL Editor (vous seul, jamais par l''appli) :
--   1. Ouvrez ce fichier supabase/secure_v18.sql (ou le secure.sql à jour, c''est le même script).
--   2. Exécutez-le une fois.
--   3. Vérifications (lecture seule) en bas de fichier.
--
-- Budget Couple v13 + v18 : sécurité renforcée (à exécuter dans Supabase > SQL Editor,
-- APRÈS schema.sql et storage.sql). Ré-exécutable sans risque (idempotent).
--
-- Ce script NE SUPPRIME AUCUNE ligne, AUCUN fichier, NE MODIFIE AUCUNE donnée :
-- il remplace seulement des droits d'accès (policies / GRANT) et ajoute 3 fonctions.
--
-- AVANT : la clé publishable (publique, visible dans l'appli) permettait de LISTER tous
--         les espaces (select using(true)), d'écraser n'importe lequel, et de lister /
--         télécharger / supprimer tous les fichiers du bucket « documents ».
-- APRÈS : - plus aucun accès direct à la table pour anon/authenticated ;
--         - lecture/écriture uniquement via get_space / save_space / sync_ts, qui exigent
--           le code EXACT (impossible de lister ou de deviner les codes existants autrement
--           qu'en les essayant un par un) ;
--         - Storage : lister le bucket est interdit ; lire / remplacer / supprimer un
--           fichier n'est possible qu'en connaissant son chemin complet, dont le dossier est
--           une empreinte SHA-256 (128 bits) du code d'espace.
-- LIMITE : la protection repose entièrement sur le secret du code d'espace. Un code court
--          ou devinable (prénoms + date) peut être trouvé par essais. Utilisez le bouton
--          « Changer le code d'espace » de l'appli (code aléatoire de 128 bits).
--          Il n'y a pas de comptes utilisateurs : quiconque a le code (et la clé publique)
--          a un accès complet à l'espace.

-- 1) Table interne de limitation (essais / créations) — invisible pour anon
create table if not exists public.bc_rate (
  bucket text primary key,
  n int not null default 0,
  win timestamptz not null default clock_timestamp()
);
alter table public.bc_rate enable row level security;
revoke all on public.bc_rate from public, anon, authenticated;
-- Fonction interne : incrémente un seau et le remet à zéro à la fin de la fenêtre. Nettoie les seaux d'une heure.
create or replace function public.bc_rate_ok(p_bucket text, p_limit int, p_win interval)
returns boolean language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare r public.bc_rate;
begin
  delete from public.bc_rate where win < clock_timestamp() - interval '1 hour';
  insert into public.bc_rate(bucket, n, win) values (p_bucket, 1, clock_timestamp())
  on conflict (bucket) do update
    set n = case when public.bc_rate.win < clock_timestamp() - p_win then 1 else public.bc_rate.n + 1 end,
        win = case when public.bc_rate.win < clock_timestamp() - p_win then clock_timestamp() else public.bc_rate.win end
    returning * into r;
  return r.n <= p_limit;
end $$;
revoke all on function public.bc_rate_ok(text, int, interval) from public, anon, authenticated;

-- 2) Fonctions RPC (SECURITY DEFINER : s'exécutent avec les droits du propriétaire)
create or replace function public.get_space(p_code text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  if p_code is null or length(p_code) < 8 then return null; end if;
  select jsonb_build_object('data', s.data, 'updated_at', s.updated_at)
    into r from public.budget_spaces s where s.code = p_code;
  if r is null then
    if not public.bc_rate_ok('miss', 30, interval '10 minutes') then
      raise exception 'trop d’essais, réessayez dans quelques minutes' using errcode = '53400';
    end if;
    return null;
  end if;
  return r;
end $$;

create or replace function public.sync_ts(p_code text)
returns timestamptz language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare t timestamptz;
begin
  if p_code is null or length(p_code) < 8 then return null; end if;
  select s.updated_at into t from public.budget_spaces s where s.code = p_code;
  if t is null then
    if not public.bc_rate_ok('miss', 30, interval '10 minutes') then
      raise exception 'trop d’essais, réessayez dans quelques minutes' using errcode = '53400';
    end if;
  end if;
  return t;
end $$;

-- Verrou optimiste : p_expected = updated_at lu juste avant (null = création d'un espace).
-- Renvoie {"ok":true,"updated_at":...} ou {"ok":false,"updated_at":<valeur actuelle>}.
-- v18 : plafond 2 Mo, format du code pour les CRÉATIONS seulement, limitation des écritures.
create or replace function public.save_space(p_code text, p_data jsonb, p_expected timestamptz)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_ts timestamptz;
begin
  if p_code is null or length(p_code) < 8 then
    raise exception 'code trop court' using errcode = '23514';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'données invalides' using errcode = '22023';
  end if;
  if octet_length(p_data::text) > 2097152 then
    raise exception 'données trop volumineuses (maximum 2 Mo)' using errcode = '54000';
  end if;
  if p_expected is null then
    if p_code !~ '^[A-Za-z0-9._-]{8,80}$' then
      raise exception 'code d’espace : 8 à 80 caractères (lettres, chiffres, point, tiret, underscore)'
        using errcode = '23514';
    end if;
    if not public.bc_rate_ok('create', 20, interval '1 hour') then
      raise exception 'trop de créations d’espace, réessayez plus tard' using errcode = '53400';
    end if;
  elsif not public.bc_rate_ok('save:' || substr(md5(p_code), 1, 16), 120, interval '10 minutes') then
    raise exception 'trop d’écritures, réessayez dans quelques minutes' using errcode = '53400';
  end if;
  if p_expected is null then
    insert into public.budget_spaces(code, data, updated_at) values (p_code, p_data, clock_timestamp())
    on conflict (code) do nothing returning updated_at into v_ts;
  else
    update public.budget_spaces set data = p_data, updated_at = clock_timestamp()
    where code = p_code and updated_at = p_expected returning updated_at into v_ts;
  end if;
  if v_ts is not null then return jsonb_build_object('ok', true, 'updated_at', v_ts); end if;
  return jsonb_build_object('ok', false, 'updated_at', (select updated_at from public.budget_spaces where code = p_code));
end $$;

revoke all on function public.get_space(text) from public;
revoke all on function public.sync_ts(text) from public;
revoke all on function public.save_space(text, jsonb, timestamptz) from public;
grant execute on function public.get_space(text) to anon, authenticated;
grant execute on function public.sync_ts(text) to anon, authenticated;
grant execute on function public.save_space(text, jsonb, timestamptz) to anon, authenticated;


-- 2) Table : plus d'accès direct (RLS reste activée, aucune ligne touchée)
alter table public.budget_spaces enable row level security;
drop policy if exists "lecture par code" on public.budget_spaces;
drop policy if exists "insertion" on public.budget_spaces;
drop policy if exists "mise a jour" on public.budget_spaces;
revoke select, insert, update, delete, truncate, references, trigger on public.budget_spaces from anon, authenticated;

-- 3) Storage : pas de listing ; accès seulement au chemin exact (dossier = empreinte du code)
create or replace function public.bc_doc_op_allowed(p_ops text[])
returns boolean language sql stable set search_path = pg_catalog, pg_temp as $$
  select coalesce(regexp_replace(current_setting('storage.operation', true), '^storage\.', '') = any(p_ops), false);
$$;
grant execute on function public.bc_doc_op_allowed(text[]) to anon, authenticated;

drop policy if exists "budget_couple_docs_select" on storage.objects;
drop policy if exists "budget_couple_docs_insert" on storage.objects;
drop policy if exists "budget_couple_docs_update" on storage.objects;
drop policy if exists "budget_couple_docs_delete" on storage.objects;

create policy "budget_couple_docs_select" on storage.objects for select to anon
  using (bucket_id = 'documents' and (storage.foldername(name))[1] ~ '^[0-9a-f]{32}$'
    and public.bc_doc_op_allowed(array['object.get_authenticated','object.get_authenticated_info',
      'object.head_authenticated_info','object.info_authenticated','object.upload','object.upload_update',
      'object.delete','object.delete_many']));
create policy "budget_couple_docs_insert" on storage.objects for insert to anon
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] ~ '^[0-9a-f]{32}$'
    and lower(coalesce((regexp_match(name, '\.([A-Za-z0-9]+)$'))[1], ''))
        in ('pdf','jpg','jpeg','png','webp','heic','heif')
    and (select count(*) from storage.objects o
         where o.bucket_id = 'documents'
           and (storage.foldername(o.name))[1] = (storage.foldername(name))[1]) < 80);
create policy "budget_couple_docs_update" on storage.objects for update to anon
  using (bucket_id = 'documents' and (storage.foldername(name))[1] ~ '^[0-9a-f]{32}$'
    and public.bc_doc_op_allowed(array['object.upload','object.upload_update']))
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] ~ '^[0-9a-f]{32}$'
    and lower(coalesce((regexp_match(name, '\.([A-Za-z0-9]+)$'))[1], ''))
        in ('pdf','jpg','jpeg','png','webp','heic','heif'));
create policy "budget_couple_docs_delete" on storage.objects for delete to anon
  using (bucket_id = 'documents' and (storage.foldername(name))[1] ~ '^[0-9a-f]{32}$'
    and public.bc_doc_op_allowed(array['object.delete','object.delete_many']));

-- 4) Vérification (LECTURE SEULE) — à lancer séparément après le script :
-- select count(*) as espaces_conserves from public.budget_spaces;
-- select count(*) as fichiers_conserves from storage.objects where bucket_id = 'documents';
-- select has_table_privilege('anon','public.budget_spaces','select') as anon_lit_table_directement; -- attendu : false
-- select proname, prosecdef from pg_proc where proname in ('get_space','save_space','sync_ts'); -- prosecdef = true
-- select policyname, cmd from pg_policies where tablename in ('budget_spaces','objects') and policyname like any(array['%code%','budget_couple%']);
-- select relname from pg_class where relname = 'bc_rate'; -- table interne, sans droit anon
-- select octet_length(repeat('x', 2097153)::text) > 2097152 as plafond_2mo; -- attendu : true
