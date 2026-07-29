"use client";

import { useEffect, useRef, useState } from "react";
import { useMessages, type MessageWithSender } from "@/lib/hooks/use-messages";
import { MessageBubble } from "./message-bubble";
import type { Profile } from "@/lib/types/domain";

export function MessageList({
  conversationId,
  initialMessages,
  members,
  currentUserId,
}: {
  conversationId: string;
  initialMessages: MessageWithSender[];
  members: Profile[];
  currentUserId: string;
}) {
  const { messages, loadOlder } = useMessages(conversationId, initialMessages, members);
  const containerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const prevScrollHeight = useRef(0);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [conversationId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceFromBottom < 150) {
      bottomRef.current?.scrollIntoView({ block: "end" });
    }
  }, [messages.length]);

  async function handleScroll() {
    const container = containerRef.current;
    if (!container || loadingOlder) return;
    if (container.scrollTop < 80) {
      setLoadingOlder(true);
      prevScrollHeight.current = container.scrollHeight;
      await loadOlder();
      requestAnimationFrame(() => {
        if (container) {
          container.scrollTop = container.scrollHeight - prevScrollHeight.current;
        }
      });
      setLoadingOlder(false);
    }
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-4"
    >
      {messages.length === 0 && (
        <p className="m-auto text-sm text-muted-foreground">
          No messages yet — say hi!
        </p>
      )}
      {messages.map((message, index) => {
        const prev = messages[index - 1];
        const showSender = !prev || prev.sender_id !== message.sender_id;
        return (
          <MessageBubble
            key={message.id}
            message={message}
            isOwn={message.sender_id === currentUserId}
            showSender={showSender}
          />
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}
