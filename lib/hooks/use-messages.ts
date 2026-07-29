"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Message, Profile } from "@/lib/types/domain";

export interface MessageWithSender extends Message {
  sender?: Profile;
}

export function useMessages(
  conversationId: string,
  initialMessages: MessageWithSender[],
  members: Profile[],
) {
  const [supabase] = useState(() => createClient());
  const [messages, setMessages] = useState<MessageWithSender[]>(initialMessages);

  useEffect(() => {
    setMessages(initialMessages);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  useEffect(() => {
    const channel = supabase
      .channel(`messages:${conversationId}:${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as Message;
          setMessages((prev) => {
            if (prev.some((m) => m.id === row.id)) return prev;
            const sender = members.find((m) => m.id === row.sender_id);
            return [...prev, { ...row, sender }];
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, conversationId, members]);

  async function loadOlder() {
    if (messages.length === 0) return 0;
    const oldest = messages[0].created_at;
    const { data } = await supabase
      .from("messages")
      .select("*, sender:profiles!messages_sender_id_fkey(*)")
      .eq("conversation_id", conversationId)
      .lt("created_at", oldest)
      .order("created_at", { ascending: false })
      .limit(50);

    if (data && data.length > 0) {
      const older = (data as MessageWithSender[]).slice().reverse();
      setMessages((prev) => [...older, ...prev]);
    }
    return data?.length ?? 0;
  }

  return { messages, loadOlder };
}
