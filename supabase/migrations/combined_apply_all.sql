-- Combined migration script: paste this whole file into the Supabase
-- SQL Editor and run it once to set up the entire schema.
-- (Individual migration files in this folder are the source of truth;
-- this file is just a convenience bundle for first-time setup.)

-- ===== 0001_profiles.sql =====
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  email text unique not null,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create index profiles_username_idx on profiles (lower(username));

alter table profiles enable row level security;

create policy "profiles are readable by authenticated users"
  on profiles for select
  to authenticated
  using (true);

create policy "users can update their own profile"
  on profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ===== 0002_friend_requests.sql =====
create type friend_request_status as enum ('pending', 'accepted', 'declined');

create table friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references profiles(id) on delete cascade,
  receiver_id uuid not null references profiles(id) on delete cascade,
  status friend_request_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint no_self_request check (sender_id <> receiver_id)
);

create unique index unique_friend_pair on friend_requests (
  least(sender_id, receiver_id), greatest(sender_id, receiver_id)
);
create index friend_requests_receiver_idx on friend_requests (receiver_id, status);
create index friend_requests_sender_idx on friend_requests (sender_id, status);

alter table friend_requests enable row level security;

alter publication supabase_realtime add table friend_requests;

create policy "users can view their own friend requests"
  on friend_requests for select
  to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());

create policy "users can send friend requests as themselves"
  on friend_requests for insert
  to authenticated
  with check (sender_id = auth.uid());

create policy "receiver can respond to a pending request"
  on friend_requests for update
  to authenticated
  using (receiver_id = auth.uid() and status = 'pending')
  with check (receiver_id = auth.uid() and status in ('accepted', 'declined'));

create policy "sender can cancel their own pending request"
  on friend_requests for update
  to authenticated
  using (sender_id = auth.uid() and status = 'pending')
  with check (sender_id = auth.uid() and status = 'declined');

create or replace function search_users(p_query text)
returns setof profiles
language sql
stable
as $$
  select p.*
  from profiles p
  where p.id <> auth.uid()
    and p_query <> ''
    and (p.username ilike '%' || p_query || '%' or p.email ilike '%' || p_query || '%')
    and not exists (
      select 1 from friend_requests fr
      where (fr.sender_id = auth.uid() and fr.receiver_id = p.id)
         or (fr.sender_id = p.id and fr.receiver_id = auth.uid())
    )
  order by p.username
  limit 20;
$$;

-- ===== 0003_conversations.sql =====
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

alter publication supabase_realtime add table conversation_members;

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

-- ===== 0004_messages.sql =====
create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender_id uuid not null references profiles(id),
  content text not null check (char_length(content) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index messages_conversation_created_idx on messages (conversation_id, created_at desc);

alter publication supabase_realtime add table messages;

-- ===== 0005_rls_policies.sql =====
alter table conversations enable row level security;
alter table conversation_members enable row level security;
alter table messages enable row level security;

create policy "members can view their conversations"
  on conversations for select
  to authenticated
  using (is_conversation_member(id, auth.uid()));

create policy "authenticated users can create a conversation as themselves"
  on conversations for insert
  to authenticated
  with check (created_by = auth.uid());

create policy "members can view conversation membership"
  on conversation_members for select
  to authenticated
  using (is_conversation_member(conversation_id, auth.uid()));

create policy "creator or existing member can add members"
  on conversation_members for insert
  to authenticated
  with check (
    exists (
      select 1 from conversations c
      where c.id = conversation_id and c.created_by = auth.uid()
    )
    or is_conversation_member(conversation_id, auth.uid())
  );

create policy "members can leave a conversation"
  on conversation_members for delete
  to authenticated
  using (user_id = auth.uid());

create policy "members can view messages in their conversations"
  on messages for select
  to authenticated
  using (is_conversation_member(conversation_id, auth.uid()));

create policy "members can send messages as themselves"
  on messages for insert
  to authenticated
  with check (
    sender_id = auth.uid() and is_conversation_member(conversation_id, auth.uid())
  );

-- ===== 0006_triggers.sql =====
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, email, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();
