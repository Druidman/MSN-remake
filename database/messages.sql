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

    is_member_of_conversation(messages.conversation_id)
);


create policy "messages - create if in conversation" on public.messages
as permissive
for insert
to authenticated
with check (
    from_id=auth.uid() and auth.uid() is not null and is_member_of_conversation(messages.conversation_id)
);

-- no delete
-- no update