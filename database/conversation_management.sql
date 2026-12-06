create or replace function create_dm_conversation(u2 uuid) returns uuid
security definer
language plpgsql
set search_path='public'
as $$
DECLARE
    v_conversation_id uuid;
BEGIN
    IF exists(
        select 1 from conversations c where c.type='DM' 
        and exists(
            SELECT 1 from conversation_members cm where cm.conversation_id=c.id and cm.user_id=auth.uid()
        )
        and exists(
            SELECT 1 from conversation_members cm where cm.conversation_id=c.id and cm.user_id=u2
        )
    ) then
        raise exception 'Cannot create dm as it already exists';
    end if;
     insert into public.conversations(type) VALUES ('DM') RETURNING id into v_conversation_id;

     -- insert members

     insert into public.conversation_members(conversation_id, user_id) values (v_conversation_id, auth.uid());
     insert into public.conversation_members(conversation_id, user_id) values (v_conversation_id, u2);

     return v_conversation_id;
end
$$;
REVOKE EXECUTE ON function public.create_dm_conversation(uuid) from public, anon;

create or replace function send_dm(content text, to_id uuid) returns void
security invoker
language plpgsql
set search_path='public'
as $$
DECLARE
v_conversation_id uuid = null;
BEGIN
select c.id into v_conversation_id from conversations c where c.type='DM' 
and exists(
    SELECT 1 from conversation_members cm where cm.conversation_id=c.id and cm.user_id=to_id
)
and exists(
    SELECT 1 from conversation_members cm where cm.conversation_id=c.id and cm.user_id=auth.uid()
);

-- CHECK IF CONVERSATION ALREADY EXISTS
IF v_conversation_id is null then
    -- CREATE THE CONVERSATION
    v_conversation_id := create_dm_conversation(to_id);
end if;

-- SEND THE DM
INSERT into messages(content, conversation_id) values(content, v_conversation_id);

return;

end;
$$;


create or replace function create_gc_conversation(p_group_name text) returns uuid
language plpgsql
security definer
set search_path = public
as $$
DECLARE
v_conversation_id uuid;
BEGIN
-- make new gc
-- if auth.uid() is null it will fail due to constrain
INSERT INTO public.conversations(type, owner_id, name) VALUES('GC', auth.uid(), p_group_name) returning id into v_conversation_id;

-- now add owner as a members
INSERT INTO public.conversation_members(conversation_id, user_id) VALUES(v_conversation_id, auth.uid());

return v_conversation_id;
end;
$$;