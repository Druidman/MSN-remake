create table messages (
    id uuid not null default uuid_generate_v4(),

    conversation_id uuid not null,
    from_id uuid not null default auth.uid(),

    foreign key (conversation_id, from_id) references public.conversation_members(conversation_id, user_id)
    on delete cascade on update cascade,

    content text not null,

    created_at timestamptz not null default now(),

    primary key(id)
);



create policy "messages - view if in conversation" on public.messages
as permissive
for select
to authenticated
using (
    auth.uid() is not null and 
    exists (
        select 1 from public.conversation_members cm where 
        cm.user_id=auth.uid() and cm.conversation_id=conversation_id
    )
);


create policy "messages - create if in conversation" on public.messages
as permissive
for insert
to authenticated
with check (
    auth.uid() is not null and exists (
        select 1 from public.conversation_members cm where 
        cm.user_id=auth.uid() and cm.conversation_id=conversation_id
    )
);

-- no delete
-- no update