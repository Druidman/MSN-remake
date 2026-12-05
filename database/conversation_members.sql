create table conversation_members (
    conversation_id uuid not null references public.conversations(id) on delete cascade on update cascade,

    user_id uuid not null references auth.users(id) on delete cascade on update cascade,

    created_at timestamptz not null default now(),

    primary key(conversation_id, user_id)
);

-- no insert and no update and no delete

-- DELETE AND INSERT THROUGH 

create policy "conversation_members - view your conversation members" on public.conversation_members
as permissive
for select
to authenticated
using (
    is_member_of_conversation(conversation_id)
);

create policy "conversation_members - insert new gc members" on public.conversation_members
as permissive
for insert
to authenticated
with check (
    exists(
        select 1 from public.conversations c where c.id=conversation_id and c.owner_id is not null and c.owner_id=auth.uid() and c.type='GC'
    )
);

create policy "conversation_members - delete gc members" on public.conversation_members
as permissive
for delete
to authenticated
using (
    exists(
        select 1 from public.conversations c where 
            c.id=conversation_id and 
            c.owner_id is not null and c.owner_id=auth.uid() 
            and c.type='GC'
    )
);

create function is_member_of_conversation(conv_id uuid) returns boolean
language sql
security definer
set search_path = 'public'
as $$
    SELECT exists(select 1 from public.conversation_members cm where cm.conversation_id=conv_id and cm.user_id=auth.uid())
$$;

