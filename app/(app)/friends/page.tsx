import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FriendSearch } from "@/components/friends/friend-search";
import { FriendRequestList } from "@/components/friends/friend-request-list";

export default async function FriendsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6 p-6">
      <h1 className="text-xl font-semibold">Friends</h1>
      <FriendSearch />
      <FriendRequestList userId={user.id} />
    </div>
  );
}
