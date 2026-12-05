create table profiles (
    user_id uuid not null references auth.users(id) on delete cascade on update cascade, 
    nickname text not null unique,
    description text default ''
);


create policy "profiles - view all" on public.profiles
as permissive
for select
to authenticated
using (
    true
);

create policy "profiles - edit own" on public.profiles
as permissive
for update
to authenticated
using (
    auth.uid() is not null and user_id=auth.uid()
) with check (
    auth.uid() is not null and user_id=auth.uid()
)

-- no delete
-- no insert