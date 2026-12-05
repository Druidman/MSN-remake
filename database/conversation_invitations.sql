create table conversation_invitation (
    id uuid not null primary default gen_random_uuid(),

    from_id uuid not null default auth.uid(),
    to_id uuid not null references auth.users(id) on delete cascade on update cascade,
    conversation_id uuid not null,

    invitation_message text,

    foreign key()
)