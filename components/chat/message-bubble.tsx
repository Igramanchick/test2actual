import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { MessageWithSender } from "@/lib/hooks/use-messages";

export function MessageBubble({
  message,
  isOwn,
  showSender,
}: {
  message: MessageWithSender;
  isOwn: boolean;
  showSender: boolean;
}) {
  const time = new Date(message.created_at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className={`flex items-end gap-2 ${isOwn ? "flex-row-reverse" : ""}`}>
      {showSender && !isOwn ? (
        <Avatar size="sm">
          <AvatarFallback>
            {(message.sender?.username ?? "?").slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      ) : (
        <div className="w-6 shrink-0" />
      )}
      <div
        className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
          isOwn ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
        }`}
      >
        {showSender && !isOwn && (
          <p className="mb-0.5 text-xs font-medium opacity-70">
            {message.sender?.username}
          </p>
        )}
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
        <p className="mt-1 text-[10px] opacity-60">{time}</p>
      </div>
    </div>
  );
}
