-- Pricing plans: Essentiel (code ESSENTIAL), Pro (code SOLO), Business (code BUSINESS).
-- Internal codes/names are renamed (FREE -> ESSENTIAL, PREMIUM -> SOLO); the displayed
-- labels (Essentiel / Pro / Business) live in the front-end locales.
-- Idempotent: safe to replay on a database that already holds the plans.

-- 1. Rename the plan codes/names and every place that hard-codes them
update public.subscription_plans set code = 'ESSENTIAL', name = 'essential' where code = 'FREE';
update public.subscription_plans set code = 'SOLO',      name = 'solo'      where code = 'PREMIUM';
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
    v_def := replace(v_def, 'code = ''PREMIUM''', 'code = ''SOLO''');
    -- "premium" organizations in the platform stats = every paid plan
    v_def := replace(v_def, 'from org_plan where code = ''SOLO''', 'from org_plan where code <> ''ESSENTIAL''');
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
 where code = 'SOLO';

insert into public.subscription_plans (id, name, price_cents, description, code)
select 'b6d0c1de-7a52-4f0e-9c3a-5d2f8e1a4b60', 'business', 11900,
       'Plan Business : équipe de 6 utilisateurs, siège supplémentaire en option', 'BUSINESS'
 where not exists (select 1 from public.subscription_plans where code = 'BUSINESS');

insert into public.plan_features (plan_id, feature_key, value)
select p.id, v.feature_key, v.value::jsonb
  from (values
    ('ESSENTIAL','max_seats',                 '1'),
    ('ESSENTIAL','max_garages',               '1'),
    ('ESSENTIAL','max_quotes_per_month',      '3'),
    ('ESSENTIAL','max_invoices_per_month',    '3'),
    ('ESSENTIAL','max_conversions_per_month', '3'),
    ('ESSENTIAL','quote_to_invoice',          'true'),
    ('ESSENTIAL','car_view',                  'false'),
    ('ESSENTIAL','quote_email_sending',       'false'),
    ('ESSENTIAL','invoice_email_sending',     'false'),
    ('ESSENTIAL','hail_monitoring',           'false'),
    ('ESSENTIAL','custom_pdf_logo',           'false'),
    ('ESSENTIAL','hide_pdf_branding',         'false'),
    ('ESSENTIAL','bulk_pdf_export',           'false'),
    ('SOLO',     'max_seats',                 '3'),
    ('SOLO',     'max_garages',               'null'),
    ('SOLO',     'max_quotes_per_month',      'null'),
    ('SOLO',     'max_invoices_per_month',    'null'),
    ('SOLO',     'max_conversions_per_month', 'null'),
    ('SOLO',     'quote_to_invoice',          'true'),
    ('SOLO',     'car_view',                  'true'),
    ('SOLO',     'quote_email_sending',       'true'),
    ('SOLO',     'invoice_email_sending',     'true'),
    ('SOLO',     'hail_monitoring',           'true'),
    ('SOLO',     'custom_pdf_logo',           'true'),
    ('SOLO',     'hide_pdf_branding',         'true'),
    ('SOLO',     'bulk_pdf_export',           'true'),
    ('BUSINESS', 'max_seats',                 '6'),
    ('BUSINESS', 'max_garages',               'null'),
    ('BUSINESS', 'max_quotes_per_month',      'null'),
    ('BUSINESS', 'max_invoices_per_month',    'null'),
    ('BUSINESS', 'max_conversions_per_month', 'null'),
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

drop policy if exists "Authenticated users can read hail alerts" on public.hail_alerts;
create policy "Hail plan members can read hail alerts" on public.hail_alerts
  for select to authenticated using (public.can_read_hail_data());

drop policy if exists "Authenticated users can read hail departments" on public.hail_departments;
create policy "Hail plan members can read hail departments" on public.hail_departments
  for select to authenticated using (public.can_read_hail_data());