-- One-shot, idempotent: rename the demo auth accounts after the plan rename.
--   demofree@    -> demoessential@  ("ESSENTIAL TheRealHipHop")
--   demopremium@ -> demopro@        ("PRO TheRealHipHop")
-- Run on DEV and PROD, then run supabase/seed/20260701_demo_profiles_seed.sql.
do $$
declare
  v_map record;
begin
  for v_map in
    select * from (values
      ('therealhiphop34+demofree@gmail.com',    'therealhiphop34+demoessential@gmail.com', 'ESSENTIAL', 'TheRealHipHop'),
      ('therealhiphop34+demopremium@gmail.com', 'therealhiphop34+demopro@gmail.com',       'PRO',       'TheRealHipHop')
    ) as m(old_email, new_email, first_name, last_name)
  loop
    update auth.users
       set email = v_map.new_email,
           raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
             || jsonb_build_object('email', v_map.new_email,
                                   'first_name', v_map.first_name,
                                   'last_name', v_map.last_name,
                                   'full_name', v_map.first_name || ' ' || v_map.last_name,
                                   'name', v_map.first_name || ' ' || v_map.last_name,
                                   'display_name', v_map.first_name || ' ' || v_map.last_name),
           updated_at = now()
     where email in (v_map.old_email, v_map.new_email);

    update auth.identities
       set identity_data = identity_data || jsonb_build_object('email', v_map.new_email,
                                   'display_name', v_map.first_name || ' ' || v_map.last_name),
           updated_at = now()
     where provider = 'email'
       and identity_data ->> 'email' in (v_map.old_email, v_map.new_email);

    update public.users
       set email = v_map.new_email,
           first_name = v_map.first_name,
           last_name = v_map.last_name,
           full_name = v_map.first_name || ' ' || v_map.last_name
     where email in (v_map.old_email, v_map.new_email);
  end loop;
end $$;

select u.email, pu.first_name, pu.last_name, pu.full_name
from auth.users u
left join public.users pu on pu.id = u.id
where u.email like 'therealhiphop34+demo%';
