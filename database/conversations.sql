create table conversations (
    id uuid not null primary default gen_random_uuid(),
    owner_id uuid default null,

    type varchar(20) not null default 'DM',

    constraint certain_type check (
        type = 'DM' OR type = 'GC'
    ),
    constraint required_owner_for_gc check(
        (type='GC' and owner_id is not null) or
        (type='DM' and owner_id is null) 
    )
    -- direct msg
    -- group chat
);

-- creating only through create_dm, create_group functions
-- no update obviously


create policy "conversations - view own ones" on public.conversations
as permissive
for SELECT
to authenticated
using (
    exists (
        select 1 from public.conversation_members cm where 
        cm.user_id=auth.uid() and cm.conversation_id=id
    )
);

create policy "conversations - delete owned groups" on public.conversations
as permissive
for DELETE
to authenticated
using (
    owner_id is not null and auth.uid() is not null and owner_id=auth.uid()
);
