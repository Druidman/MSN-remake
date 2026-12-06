create or replace function get_dm_conversation_id(p_user_id uuid) returns uuid
security invoker
set search_path = 'public'
language sql
stable
as $$
  select c.id
  from public.conversations c
  where c.type = 'DM'
    and is_member_of_conversation(c.id)
    and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = c.id and cm.user_id = p_user_id
    )
  limit 1;
$$;