"use client";

import { useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { Profile } from "@/lib/types/domain";

export function FriendSearch() {
  const [supabase] = useState(() => createClient());
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [sentTo, setSentTo] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();

  function handleChange(value: string) {
    setQuery(value);
    if (value.trim().length < 2) {
      setResults([]);
      return;
    }
    startTransition(async () => {
      const { data, error } = await supabase.rpc("search_users", {
        p_query: value.trim(),
      });
      if (!error) setResults((data as Profile[]) ?? []);
    });
  }

  async function sendRequest(receiverId: string) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from("friend_requests")
      .insert({ sender_id: user.id, receiver_id: receiverId });

    if (!error) {
      setSentTo((prev) => new Set(prev).add(receiverId));
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Input
        placeholder="Search by username or email"
        value={query}
        onChange={(e) => handleChange(e.target.value)}
      />
      {isPending && <p className="text-sm text-muted-foreground">Searching…</p>}
      {!isPending && query.trim().length >= 2 && results.length === 0 && (
        <p className="text-sm text-muted-foreground">No matching users.</p>
      )}
      <ul className="flex flex-col gap-2">
        {results.map((profile) => (
          <li
            key={profile.id}
            className="flex items-center justify-between rounded-md border border-border p-2"
          >
            <div className="flex items-center gap-2">
              <Avatar>
                <AvatarFallback>
                  {profile.username.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="text-sm">{profile.username}</span>
            </div>
            <Button
              size="sm"
              disabled={sentTo.has(profile.id)}
              onClick={() => sendRequest(profile.id)}
            >
              {sentTo.has(profile.id) ? "Sent" : "Add"}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
