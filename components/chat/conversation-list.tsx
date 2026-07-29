"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useConversations } from "@/lib/hooks/use-conversations";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export function ConversationList({ userId }: { userId: string }) {
  const { conversations, loading } = useConversations(userId);
  const pathname = usePathname();

  if (loading) {
    return <p className="px-3 text-sm text-muted-foreground">Loading…</p>;
  }

  if (conversations.length === 0) {
    return (
      <p className="px-3 text-sm text-muted-foreground">No conversations yet.</p>
    );
  }

  return (
    <ul className="flex flex-col gap-1">
      {conversations.map((c) => {
        const isActive = pathname === `/chat/${c.id}`;
        return (
          <li key={c.id}>
            <Link
              href={`/chat/${c.id}`}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${
                isActive
                  ? "bg-accent text-accent-foreground"
                  : "hover:bg-accent/50"
              }`}
            >
              <Avatar size="sm">
                <AvatarFallback>
                  {c.displayName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="truncate">{c.displayName}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
