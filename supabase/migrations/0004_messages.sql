create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender_id uuid not null references profiles(id),
  content text not null check (char_length(content) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index messages_conversation_created_idx on messages (conversation_id, created_at desc);

-- required for Supabase Realtime to broadcast inserts on this table;
-- if this publication doesn't exist yet, enable Realtime for the
-- `messages` table from the dashboard instead (Database > Replication)
alter publication supabase_realtime add table messages;
