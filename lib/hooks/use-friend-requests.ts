"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { FriendRequestRow, FriendRequestStatus } from "@/lib/types/domain";

export function useFriendRequests(userId: string) {
  const [supabase] = useState(() => createClient());
  const [requests, setRequests] = useState<FriendRequestRow[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const { data, error } = await supabase
      .from("friend_requests")
      .select(
        "*, sender:profiles!friend_requests_sender_id_fkey(*), receiver:profiles!friend_requests_receiver_id_fkey(*)",
      )
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .order("created_at", { ascending: false });

    if (!error) {
      setRequests((data as unknown as FriendRequestRow[]) ?? []);
    }
    setLoading(false);
  }, [supabase, userId]);

  useEffect(() => {
    refresh();

    const channel = supabase
      .channel(`friend_requests:${userId}:${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "friend_requests",
          filter: `receiver_id=eq.${userId}`,
        },
        () => refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "friend_requests",
          filter: `sender_id=eq.${userId}`,
        },
        () => refresh(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, userId, refresh]);

  const incoming = requests.filter(
    (r) => r.receiver_id === userId && r.status === "pending",
  );
  const outgoing = requests.filter(
    (r) => r.sender_id === userId && r.status === "pending",
  );
  const friends = requests
    .filter((r) => r.status === "accepted")
    .map((r) => (r.sender_id === userId ? r.receiver : r.sender));

  async function respond(requestId: string, status: FriendRequestStatus) {
    await supabase
      .from("friend_requests")
      .update({ status, responded_at: new Date().toISOString() })
      .eq("id", requestId);
    refresh();
  }

  async function cancel(requestId: string) {
    await supabase
      .from("friend_requests")
      .update({ status: "declined", responded_at: new Date().toISOString() })
      .eq("id", requestId);
    refresh();
  }

  return { loading, incoming, outgoing, friends, respond, cancel, refresh };
}
