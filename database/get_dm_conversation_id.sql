create or replace function get_dm_conversation_id(with_user_id uuid) returns uuid
language sql
security invoker
as $$
SELECT c.id from public.conversations c where is_member_of_conversation(c.id) and is_member_of_conversation(c.id, with_user_id) limit 1;
$$;