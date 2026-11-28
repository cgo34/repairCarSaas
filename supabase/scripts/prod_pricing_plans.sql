-- Pricing plans: Essentiel (code ESSENTIAL), Pro (code PRO), Business (code BUSINESS).
-- Internal codes/names are renamed (FREE -> ESSENTIAL, PREMIUM/SOLO -> PRO); the displayed
-- labels (Essentiel / Pro / Business) live in the front-end locales.
-- Idempotent: safe to replay on a database that already holds the plans.

-- 1. Rename the plan codes/names and every place that hard-codes them
update public.subscription_plans set code = 'ESSENTIAL', name = 'essential' where code = 'FREE';
update public.subscription_plans set code = 'PRO',       name = 'pro'       where code in ('PREMIUM', 'SOLO');
alter table public.subscription_plans alter column code set default 'ESSENTIAL';

do $$
declare
  r record;
  v_def text;
begin
  for r in
    select p.oid
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('expire_subscriptions', 'get_platform_stats', 'grant_premium',
                         'list_platform_organizations', 'provision_organization')
  loop
    v_def := pg_get_functiondef(r.oid);
    v_def := replace(v_def, '''FREE''', '''ESSENTIAL''');
    v_def := replace(v_def, '''PREMIUM''', '''PRO''');
    v_def := replace(v_def, '''SOLO''', '''PRO''');
    -- "premium" organizations in the platform stats = every paid plan
    v_def := replace(v_def, 'from org_plan where code = ''PRO''', 'from org_plan where code <> ''ESSENTIAL''');
    execute v_def;
  end loop;
end $$;

do $$
declare
  v_def text;
begin
  v_def := replace(pg_get_viewdef('public.organization_effective_features'::regclass, true),
                   '''FREE''', '''ESSENTIAL''');
  execute 'create or replace view public.organization_effective_features with (security_invoker = true) as ' || v_def;
end $$;

-- 2. Features, plans and plan_features
insert into public.features (key, type, name, description, is_addon) values
  ('hail_monitoring',  'boolean', 'Suivi grêle',                  'Alertes météo grêle et suivi des départements', true),
  ('custom_pdf_logo',  'boolean', 'Logo personnalisé sur les PDF', 'Afficher le logo de l''organisation sur les devis et factures PDF', true),
  ('hide_pdf_branding','boolean', 'Sans mention CarDentRepair',    'Retire la mention « Créé avec CarDentRepair » des PDF', true),
  ('bulk_pdf_export',  'boolean', 'Export PDF multiple',           'Exporter plusieurs devis ou factures en PDF depuis les listes', true)
on conflict (key) do nothing;

update public.subscription_plans
   set description = 'Plan Essentiel : découverte avec quotas limités'
 where code = 'ESSENTIAL';

update public.subscription_plans
   set price_cents = 6900,
       description = 'Plan Pro : tout illimité, 3 utilisateurs, toutes les fonctionnalités'
 where code = 'PRO';

insert into public.subscription_plans (id, name, price_cents, description, code)
select 'b6d0c1de-7a52-4f0e-9c3a-5d2f8e1a4b60', 'business', 11900,
       'Plan Business : équipe de 6 utilisateurs, siège supplémentaire en option', 'BUSINESS'
 where not exists (select 1 from public.subscription_plans where code = 'BUSINESS');

delete from public.plan_features where feature_key = 'max_conversions_per_month';
delete from public.features where key = 'max_conversions_per_month';

update public.features set name = 'Utilisateurs' where key = 'max_seats';

insert into public.plan_features (plan_id, feature_key, value)
select p.id, v.feature_key, v.value::jsonb
  from (values
    ('ESSENTIAL','max_seats',                 '1'),
    ('ESSENTIAL','max_garages',               '1'),
    ('ESSENTIAL','max_quotes_per_month',      '3'),
    ('ESSENTIAL','max_invoices_per_month',    '3'),
    ('ESSENTIAL','quote_to_invoice',          'true'),
    ('ESSENTIAL','car_view',                  'true'),
    ('ESSENTIAL','quote_email_sending',       'false'),
    ('ESSENTIAL','invoice_email_sending',     'false'),
    ('ESSENTIAL','hail_monitoring',           'false'),
    ('ESSENTIAL','custom_pdf_logo',           'false'),
    ('ESSENTIAL','hide_pdf_branding',         'false'),
    ('ESSENTIAL','bulk_pdf_export',           'false'),
    ('PRO',      'max_seats',                 '3'),
    ('PRO',      'max_garages',               'null'),
    ('PRO',      'max_quotes_per_month',      'null'),
    ('PRO',      'max_invoices_per_month',    'null'),
    ('PRO',      'quote_to_invoice',          'true'),
    ('PRO',      'car_view',                  'true'),
    ('PRO',      'quote_email_sending',       'true'),
    ('PRO',      'invoice_email_sending',     'true'),
    ('PRO',      'hail_monitoring',           'true'),
    ('PRO',      'custom_pdf_logo',           'true'),
    ('PRO',      'hide_pdf_branding',         'true'),
    ('PRO',      'bulk_pdf_export',           'true'),
    ('BUSINESS', 'max_seats',                 '6'),
    ('BUSINESS', 'max_garages',               'null'),
    ('BUSINESS', 'max_quotes_per_month',      'null'),
    ('BUSINESS', 'max_invoices_per_month',    'null'),
    ('BUSINESS', 'quote_to_invoice',          'true'),
    ('BUSINESS', 'car_view',                  'true'),
    ('BUSINESS', 'quote_email_sending',       'true'),
    ('BUSINESS', 'invoice_email_sending',     'true'),
    ('BUSINESS', 'hail_monitoring',           'true'),
    ('BUSINESS', 'custom_pdf_logo',           'true'),
    ('BUSINESS', 'hide_pdf_branding',         'true'),
    ('BUSINESS', 'bulk_pdf_export',           'true')
  ) as v(plan_code, feature_key, value)
  join public.subscription_plans p on p.code = v.plan_code
on conflict (plan_id, feature_key) do update set value = excluded.value;

-- 3. Hail monitoring is reserved to plans holding the hail_monitoring feature
create or replace function public.can_read_hail_data() returns boolean
  language sql stable security definer
  set search_path to ''
as $$
  select public.is_super_admin()
      or exists (
        select 1
          from public.organization_members m
          join public.organization_effective_features e on e.organization_id = m.organization_id
         where m.user_id = auth.uid()
           and m.status = 'active'
           and e.feature_key = 'hail_monitoring'
           and e.value = 'true'::jsonb
      );
$$;

revoke all on function public.can_read_hail_data() from public;
grant execute on function public.can_read_hail_data() to authenticated, service_role;

drop policy if exists "Hail plan members can read hail alerts" on public.hail_alerts;
drop policy if exists "Authenticated users can read hail alerts" on public.hail_alerts;
create policy "Hail plan members can read hail alerts" on public.hail_alerts
  for select to authenticated using (public.can_read_hail_data());

drop policy if exists "Hail plan members can read hail departments" on public.hail_departments;
drop policy if exists "Authenticated users can read hail departments" on public.hail_departments;
create policy "Hail plan members can read hail departments" on public.hail_departments
  for select to authenticated using (public.can_read_hail_data());

-- 4. grant_premium(org, duration) -> grant_plan(org, plan_code, duration): offer Pro or Business
drop function if exists public.grant_premium(uuid, text);

create or replace function public.grant_plan(p_organization_id uuid, p_plan_code text, p_duration text) returns void
  language plpgsql security definer
  set search_path to ''
as $$
declare
  v_plan_id   uuid;
  v_end_date  timestamptz;
begin
  if not public.is_super_admin() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  if not exists (select 1 from public.organizations o where o.id = p_organization_id) then
    raise exception 'Organization not found' using errcode = 'P0002';
  end if;

  v_end_date := case p_duration
    when 'minute'    then now() + interval '5 minutes'
    when 'week'      then now() + interval '7 days'
    when 'month'     then now() + interval '1 month'
    when 'unlimited' then null
    else null
  end;

  if p_duration not in ('minute', 'week', 'month', 'unlimited') then
    raise exception 'Invalid duration: %', p_duration using errcode = '22023';
  end if;

  select p.id into v_plan_id from public.subscription_plans p where p.code = p_plan_code and p.code <> 'ESSENTIAL';
  if v_plan_id is null then
    raise exception 'Plan not found: %', p_plan_code using errcode = 'P0002';
  end if;

  update public.subscriptions s
     set plan_id    = v_plan_id,
         status     = 'active',
         source     = 'manual',
         start_date = now(),
         end_date   = v_end_date
   where s.organization_id = p_organization_id;

  if not found then
    insert into public.subscriptions (organization_id, plan_id, status, source, start_date, end_date)
    values (p_organization_id, v_plan_id, 'active', 'manual', now(), v_end_date);
  end if;
end;
$$;

revoke all on function public.grant_plan(uuid, text, text) from public;
grant execute on function public.grant_plan(uuid, text, text) to authenticated, service_role;