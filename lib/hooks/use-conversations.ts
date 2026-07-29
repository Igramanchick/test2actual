"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Conversation, Profile } from "@/lib/types/domain";

export interface ConversationListItem {
  id: string;
  type: "dm" | "group";
  displayName: string;
}

export function useConversations(userId: string) {
  const [supabase] = useState(() => createClient());
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const { data: memberRows, error } = await supabase
      .from("conversation_members")
      .select("conversation_id, conversations(*)")
      .eq("user_id", userId);

    if (error || !memberRows) {
      setLoading(false);
      return;
    }

    const items: ConversationListItem[] = [];
    for (const row of memberRows as unknown as {
      conversation_id: string;
      conversations: Conversation | null;
    }[]) {
      const conversation = row.conversations;
      if (!conversation) continue;

      if (conversation.type === "group") {
        items.push({
          id: conversation.id,
          type: "group",
          displayName: conversation.name ?? "Group chat",
        });
        continue;
      }

      const { data: others } = await supabase
        .from("conversation_members")
        .select("profiles(*)")
        .eq("conversation_id", conversation.id)
        .neq("user_id", userId)
        .limit(1);

      const other = (others?.[0] as unknown as { profiles: Profile } | undefined)
        ?.profiles;

      items.push({
        id: conversation.id,
        type: "dm",
        displayName: other?.username ?? "Unknown user",
      });
    }

    items.sort((a, b) => a.displayName.localeCompare(b.displayName));
    setConversations(items);
    setLoading(false);
  }, [supabase, userId]);

  useEffect(() => {
    refresh();

    const channel = supabase
      .channel(`conversation_members:${userId}:${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "conversation_members",
          filter: `user_id=eq.${userId}`,
        },
        () => refresh(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, userId, refresh]);

  return { conversations, loading, refresh };
}
