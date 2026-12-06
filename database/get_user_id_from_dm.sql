create function get_user_id_from_dm(p_conversation_id uuid) returns uuid
language sql
security invoker
set search_path = 'public'
as $$
SELECT cm.user_id from conversation_members cm where cm.conversation_id=p_conversation_id
and cm.user_id <> auth.uid() LIMIT 1;
$$;