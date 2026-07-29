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
