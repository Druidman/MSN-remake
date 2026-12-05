create or replace function auto_create_new_user() returns TRIGGER
security definer -- required to create a account
language plpgsql
set search_path = 'public, auth'
as $$
BEGIN
    INSERT INTO public.profiles(user_id, nickname, description) VALUES (NEW.id, NEW.email, '');
    return NEW;
end;
$$;

create or replace function auto_create_new_user() returns TRIGGER
security definer -- required to create a accountcreate or replace function auto_create_new_user() returns TRIGGER
security definer -- required to create a account
language plpgsql
set search_path = 'public, auth'
as $$
BEGIN
    INSERT INTO public.profiles(user_id, nickname, description) VALUES (NEW.id, NEW.email, '');
    return NEW;
end;
$$;


create or replace trigger trg_auto_create_profile after insert on auth.users for each row
execute function auto_create_new_user();
language plpgsql
set search_path = 'public, auth'
as $$
BEGIN
    INSERT INTO public.profiles(user_id, nickname, description) VALUES (NEW.id, NEW.email, '');
    return NEW;
end;
$$;


create or replace trigger trg_auto_create_profile after insert on auth.users for each row
execute function auto_create_new_user();
create or replace trigger trg_auto_create_profile after insert on auth.users for each row
execute function auto_create_new_user();