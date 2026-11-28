-- =============================================================================
-- Demo organizations + demo profiles (manual seed, idempotent).
--
-- Prerequisites:
--   * the demo accounts have signed up AND logged in once (so that
--     provision_organization created their organization):
--       therealhiphop34+demoessential@gmail.com      -> "Demo Essential"
--       therealhiphop34+demopro@gmail.com   -> "Demo Pro"
--       therealhiphop34+demobusiness@gmail.com  -> "Demo Business" (skipped if the account does not exist yet)
--
-- Result: three demo organizations (ESSENTIAL / PRO / BUSINESS plans), each with
-- demo profiles (admin only on Essential, which has a single seat; admin, manager and technician otherwise)
-- selectable by a super_admin.
-- =============================================================================
do $$
declare
  v_demo record;
  v_org  uuid;
  v_plan uuid;
begin
  for v_demo in
    select * from (values
      ('therealhiphop34+demoessential@gmail.com',     'Demo Essential', 'ESSENTIAL', false),
      ('therealhiphop34+demopro@gmail.com',  'Demo Pro',       'PRO',       true),
      ('therealhiphop34+demobusiness@gmail.com', 'Demo Business',  'BUSINESS',  true)
    ) as d(email, org_name, plan_code, with_team)
  loop
    select o.id into v_org
    from public.organizations o
    join public.users u on u.id = o.owner_user_id
    where u.email = v_demo.email
    order by o.created_at limit 1;

    if v_org is null then
      raise notice '% not found: log in once with % then re-run', v_demo.org_name, v_demo.email;
      continue;
    end if;

    select id into v_plan from public.subscription_plans where code = v_demo.plan_code limit 1;
    if v_plan is null then
      raise exception '% plan not found', v_demo.plan_code;
    end if;

    update public.organizations set name = v_demo.org_name, is_demo = true, updated_at = now() where id = v_org;

    update public.subscriptions
       set plan_id = v_plan, source = 'manual', status = 'active', end_date = null
     where organization_id = v_org;

    if not found then
      insert into public.subscriptions (organization_id, plan_id, status, source, start_date, end_date)
      values (v_org, v_plan, 'active', 'manual', now(), null);
    end if;

    insert into public.demo_profiles (organization_id, role, label)
    select v_org, r.role, v_demo.org_name || ' - ' || r.role_label
    from (values ('admin', 'Admin'), ('manager', 'Manager'), ('technician', 'Technician')) as r(role, role_label)
    where r.role = 'admin' or v_demo.with_team
    on conflict (organization_id, role) do update set label = excluded.label;

    -- Essential has a single seat: keep only the admin profile
    if not v_demo.with_team then
      delete from public.demo_profiles where organization_id = v_org and role <> 'admin';
    end if;
  end loop;
end $$;

-- Check (read-only)
select p.label, p.role, o.name, sp.code as plan
from public.demo_profiles p
join public.organizations o on o.id = p.organization_id
left join public.subscriptions s on s.organization_id = o.id
left join public.subscription_plans sp on sp.id = s.plan_id
order by o.name, p.role;
