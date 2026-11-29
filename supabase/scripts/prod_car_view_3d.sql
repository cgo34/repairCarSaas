-- 3D car view: reserved to paid plans (PRO, BUSINESS). Idempotent.

insert into public.features (key, type, name, description, is_addon)
values ('car_view_3d', 'boolean', 'Voiture 3D', 'Vue voiture 3D dans l''édition des devis et factures', true)
on conflict (key) do nothing;

insert into public.plan_features (plan_id, feature_key, value)
select p.id, 'car_view_3d', v.value::jsonb
  from (values ('ESSENTIAL', 'false'), ('PRO', 'true'), ('BUSINESS', 'true')) as v(plan_code, value)
  join public.subscription_plans p on p.code = v.plan_code
on conflict (plan_id, feature_key) do update set value = excluded.value;
