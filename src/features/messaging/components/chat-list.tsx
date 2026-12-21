import type { ReactNode } from "react";
import { useState } from "react";
import { SearchField } from "@/components/dashboard/search-field";
import type { Conversation, Side } from "@/features/messaging/api/messaging";
import { ChatRow } from "@/features/messaging/components/chat-row";
import { FacilityFilter } from "@/features/patient/components/facility-filter";
import { chatGroups, filterChats } from "@/features/messaging/lib/messages";

/** The inbox's left panel: its title (and an action), a search, facility chips and the chats. */
export function ChatList({
  chats,
  side,
  selectedId,
  onSelect,
  action,
}: {
  chats: Conversation[];
  side: Side;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Beside the title: the patient's "New chat". */
  action?: ReactNode;
}) {
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  const groups = chatGroups(chats);
  const shown = filterChats(chats, side, { search, group });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="type-title-sm text-fg-heading">Chats</h2>
        {action}
      </div>
      <SearchField
        size="lg"
        label={side === "staff" ? "Search chats by patient or HIN" : "Search chats by name"}
        placeholder={side === "staff" ? "Search patient or HIN…" : "Search name…"}
        value={search}
        onChange={setSearch}
      />
      {groups.length > 1 && (
        <FacilityFilter facilities={groups} value={group} onChange={setGroup} />
      )}
      {shown.length === 0 ? (
        <p className="px-3 type-body-sm-regular text-fg-caption">No chats match.</p>
      ) : (
        <ul aria-label="Chats" className="-mx-1 flex min-h-0 flex-col gap-1 overflow-y-auto px-1">
          {shown.map((chat) => (
            <ChatRow
              key={chat.id}
              chat={chat}
              side={side}
              selected={chat.id === selectedId}
              onSelect={() => onSelect(chat.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
