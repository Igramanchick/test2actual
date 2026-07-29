"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useFriendRequests } from "@/lib/hooks/use-friend-requests";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function NewConversationDialog({ userId }: { userId: string }) {
  const [supabase] = useState(() => createClient());
  const { friends } = useFriendRequests(userId);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [groupName, setGroupName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function findExistingDm(friendId: string) {
    const { data: myConvos } = await supabase
      .from("conversation_members")
      .select("conversation_id, conversations!inner(type)")
      .eq("user_id", userId)
      .eq("conversations.type", "dm");

    for (const row of (myConvos ?? []) as unknown as { conversation_id: string }[]) {
      const { data: members } = await supabase
        .from("conversation_members")
        .select("user_id")
        .eq("conversation_id", row.conversation_id);
      const ids = (members ?? []).map((m) => (m as { user_id: string }).user_id);
      if (ids.length === 2 && ids.includes(friendId)) {
        return row.conversation_id;
      }
    }
    return null;
  }

  async function handleCreate() {
    setError(null);
    const memberIds = Array.from(selected);
    if (memberIds.length === 0) {
      setError("Pick at least one friend.");
      return;
    }

    setCreating(true);
    const isGroup = memberIds.length > 1 || groupName.trim().length > 0;

    if (!isGroup) {
      const existing = await findExistingDm(memberIds[0]);
      if (existing) {
        setOpen(false);
        setCreating(false);
        router.push(`/chat/${existing}`);
        return;
      }
    }

    if (isGroup && !groupName.trim()) {
      setError("Group chats need a name.");
      setCreating(false);
      return;
    }

    const { data, error: rpcError } = await supabase.rpc("create_conversation", {
      p_type: isGroup ? "group" : "dm",
      p_name: isGroup ? groupName.trim() : null,
      p_member_ids: memberIds,
    });

    if (rpcError) {
      setError(rpcError.message);
      setCreating(false);
      return;
    }

    setOpen(false);
    setSelected(new Set());
    setGroupName("");
    setCreating(false);
    router.push(`/chat/${data}`);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="w-full" size="sm" />}>
        New chat
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Start a conversation</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          {friends.length === 0 && (
            <p className="text-sm text-muted-foreground">
              You don&apos;t have any friends yet. Add some from the Friends page
              first.
            </p>
          )}
          <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto">
            {friends.map((f) => (
              <li key={f.id}>
                <label className="flex items-center gap-2 rounded-md p-2 hover:bg-accent">
                  <input
                    type="checkbox"
                    checked={selected.has(f.id)}
                    onChange={() => toggle(f.id)}
                  />
                  <span className="text-sm">{f.username}</span>
                </label>
              </li>
            ))}
          </ul>
          {(selected.size > 1 || groupName) && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="group-name">Group name</Label>
              <Input
                id="group-name"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g. Weekend crew"
              />
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button onClick={handleCreate} disabled={creating || friends.length === 0}>
            {creating ? "Creating…" : "Start chat"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
