import Link from "next/link";
import { ConversationList } from "@/components/chat/conversation-list";
import { NewConversationDialog } from "@/components/chat/new-conversation-dialog";
import { UserMenu } from "@/components/user-menu";
import type { Profile } from "@/lib/types/domain";

export function AppSidebar({ profile }: { profile: Profile }) {
  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-border bg-sidebar">
      <div className="flex items-center justify-between p-3">
        <span className="text-sm font-semibold">Chats</span>
        <Link href="/friends" className="text-xs text-primary hover:underline">
          Friends
        </Link>
      </div>
      <div className="px-3 pb-3">
        <NewConversationDialog userId={profile.id} />
      </div>
      <div className="flex-1 overflow-y-auto px-2">
        <ConversationList userId={profile.id} />
      </div>
      <UserMenu profile={profile} />
    </aside>
  );
}
