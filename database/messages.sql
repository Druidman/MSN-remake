create table messages (
    id uuid not null default uuid_generate_v4(),

    from_id uuid not null references auth.users(id) on delete cascade on update cascade default auth.uid(),
    to_id uuid not null references auth.users(id) on delete cascade on update cascade,
    -- can be the same

    content text not null,

    created_at timestamptz not null default now(),

    primary key(id)
);


create policy "messages - view sent own" on public.messages
as permissive
for select
to authenticated
using (
    auth.uid() is not null and auth.uid()=from_id
);

create policy "messages - view received own" on public.messages
as permissive
for select
to authenticated
using (
    auth.uid() is not null and auth.uid()=to_id
);


create policy "messages - create own" on public.messages
as permissive
for insert
to authenticated
with check (
    auth.uid() is not null and from_id=auth.uid()
);

-- no delete

-- no update