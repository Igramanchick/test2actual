"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useFriendRequests } from "@/lib/hooks/use-friend-requests";

export function FriendRequestList({ userId }: { userId: string }) {
  const { loading, incoming, outgoing, friends, respond, cancel } =
    useFriendRequests(userId);

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h3 className="mb-2 text-sm font-medium text-muted-foreground">
          Incoming requests
        </h3>
        {incoming.length === 0 && (
          <p className="text-sm text-muted-foreground">No pending requests.</p>
        )}
        <ul className="flex flex-col gap-2">
          {incoming.map((r) => (
            <li
              key={r.id}
              className="flex items-center justify-between rounded-md border border-border p-2"
            >
              <div className="flex items-center gap-2">
                <Avatar>
                  <AvatarFallback>
                    {r.sender.username.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm">{r.sender.username}</span>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => respond(r.id, "accepted")}>
                  Accept
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => respond(r.id, "declined")}
                >
                  Decline
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-medium text-muted-foreground">
          Sent requests
        </h3>
        {outgoing.length === 0 && (
          <p className="text-sm text-muted-foreground">No outgoing requests.</p>
        )}
        <ul className="flex flex-col gap-2">
          {outgoing.map((r) => (
            <li
              key={r.id}
              className="flex items-center justify-between rounded-md border border-border p-2"
            >
              <div className="flex items-center gap-2">
                <Avatar>
                  <AvatarFallback>
                    {r.receiver.username.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm">{r.receiver.username}</span>
              </div>
              <Button size="sm" variant="ghost" onClick={() => cancel(r.id)}>
                Cancel
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-medium text-muted-foreground">Friends</h3>
        {friends.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No friends yet — search above to add some.
          </p>
        )}
        <ul className="flex flex-col gap-2">
          {friends.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-2 rounded-md border border-border p-2"
            >
              <Avatar>
                <AvatarFallback>{f.username.slice(0, 2).toUpperCase()}</AvatarFallback>
              </Avatar>
              <span className="text-sm">{f.username}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
