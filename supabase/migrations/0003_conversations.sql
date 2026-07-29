create type conversation_type as enum ('dm', 'group');

create table conversations (
  id uuid primary key default gen_random_uuid(),
  type conversation_type not null,
  name text,
  created_by uuid not null references profiles(id),
  created_at timestamptz not null default now()
);

create table conversation_members (
  conversation_id uuid not null references conversations(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create index conversation_members_user_idx on conversation_members (user_id);

-- required for Supabase Realtime to broadcast changes on this table so the
-- sidebar conversation list updates live when a user is added to a new one
alter publication supabase_realtime add table conversation_members;

-- security definer avoids the RLS policy on conversation_members recursively
-- invoking itself when other policies check membership through this helper
create or replace function is_conversation_member(p_conversation_id uuid, p_user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from conversation_members
    where conversation_id = p_conversation_id and user_id = p_user_id
  );
$$;

-- atomically creates a conversation and its member rows, validating that
-- every member being added (other than the caller) is an accepted friend.
-- called via supabase.rpc('create_conversation', ...) instead of raw
-- multi-table inserts so this authorization check can't be bypassed.
create or replace function create_conversation(
  p_type conversation_type,
  p_name text,
  p_member_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conversation_id uuid;
  v_member uuid;
begin
  if p_type = 'dm' and coalesce(array_length(p_member_ids, 1), 0) <> 1 then
    raise exception 'a dm requires exactly one other member';
  end if;

  foreach v_member in array p_member_ids loop
    if v_member = auth.uid() then
      continue;
    end if;
    if not exists (
      select 1 from friend_requests
      where status = 'accepted'
        and ((sender_id = auth.uid() and receiver_id = v_member)
          or (sender_id = v_member and receiver_id = auth.uid()))
    ) then
      raise exception 'user % is not a friend', v_member;
    end if;
  end loop;

  insert into conversations (type, name, created_by)
  values (p_type, p_name, auth.uid())
  returning id into v_conversation_id;

  insert into conversation_members (conversation_id, user_id)
  select distinct v_conversation_id, member_id
  from unnest(array_append(p_member_ids, auth.uid())) as member_id;

  return v_conversation_id;
end;
$$;
