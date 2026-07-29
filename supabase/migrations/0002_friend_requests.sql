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

-- required for Supabase Realtime to broadcast changes on this table so the
-- friends UI updates live without a manual refresh
alter publication supabase_realtime add table friend_requests;

create policy "users can view their own friend requests"
  on friend_requests for select
  to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());

create policy "users can send friend requests as themselves"
  on friend_requests for insert
  to authenticated
  with check (sender_id = auth.uid());

-- receiver accepts or declines a pending request
create policy "receiver can respond to a pending request"
  on friend_requests for update
  to authenticated
  using (receiver_id = auth.uid() and status = 'pending')
  with check (receiver_id = auth.uid() and status in ('accepted', 'declined'));

-- sender can cancel (decline) their own pending request
create policy "sender can cancel their own pending request"
  on friend_requests for update
  to authenticated
  using (sender_id = auth.uid() and status = 'pending')
  with check (sender_id = auth.uid() and status = 'declined');

-- server-side search that excludes users already in a pending/accepted
-- relationship with the caller, so results only ever show addable people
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
