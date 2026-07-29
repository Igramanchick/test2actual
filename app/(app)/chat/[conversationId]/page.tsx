import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MessageList } from "@/components/chat/message-list";
import { MessageInput } from "@/components/chat/message-input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { MessageWithSender } from "@/lib/hooks/use-messages";
import type { Profile } from "@/lib/types/domain";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: conversation } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", conversationId)
    .maybeSingle();

  if (!conversation) redirect("/chat");

  const { data: memberRows } = await supabase
    .from("conversation_members")
    .select("profiles(*)")
    .eq("conversation_id", conversationId);

  const members = ((memberRows ?? []) as unknown as { profiles: Profile }[])
    .map((r) => r.profiles)
    .filter(Boolean);

  const displayName =
    conversation.type === "group"
      ? conversation.name ?? "Group chat"
      : members.find((m) => m.id !== user.id)?.username ?? "Conversation";

  const { data: messageRows } = await supabase
    .from("messages")
    .select("*, sender:profiles!messages_sender_id_fkey(*)")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(50);

  const initialMessages = ((messageRows ?? []) as MessageWithSender[])
    .slice()
    .reverse();

  return (
    <div className="flex h-full flex-1 flex-col">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Avatar>
          <AvatarFallback>{displayName.slice(0, 2).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div>
          <p className="text-sm font-medium">{displayName}</p>
          {conversation.type === "group" && (
            <p className="text-xs text-muted-foreground">
              {members.length} members
            </p>
          )}
        </div>
      </div>
      <MessageList
        conversationId={conversationId}
        initialMessages={initialMessages}
        members={members}
        currentUserId={user.id}
      />
      <MessageInput conversationId={conversationId} currentUserId={user.id} />
    </div>
  );
}
