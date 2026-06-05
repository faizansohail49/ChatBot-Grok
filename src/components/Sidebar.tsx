import { useState } from 'react';
import {
  MessageSquarePlus,
  Trash2,
  Pencil,
  Check,
  X,
  MessageSquare,
  Bot,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { Chat } from '../types';

interface SidebarProps {
  chats: Chat[];
  activeChatId: string | null;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onRenameChat: (id: string, title: string) => void;
}

function groupChatsByDate(chats: Chat[]) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const lastWeek = new Date(today.getTime() - 7 * 86400000);
  const lastMonth = new Date(today.getTime() - 30 * 86400000);

  const groups: { label: string; chats: Chat[] }[] = [
    { label: 'Today', chats: [] },
    { label: 'Yesterday', chats: [] },
    { label: 'Last 7 Days', chats: [] },
    { label: 'Last 30 Days', chats: [] },
    { label: 'Older', chats: [] },
  ];

  for (const chat of chats) {
    const d = new Date(chat.updatedAt.getFullYear(), chat.updatedAt.getMonth(), chat.updatedAt.getDate());
    if (d >= today) groups[0].chats.push(chat);
    else if (d >= yesterday) groups[1].chats.push(chat);
    else if (d >= lastWeek) groups[2].chats.push(chat);
    else if (d >= lastMonth) groups[3].chats.push(chat);
    else groups[4].chats.push(chat);
  }

  return groups.filter((g) => g.chats.length > 0);
}

export function Sidebar({
  chats,
  activeChatId,
  onNewChat,
  onSelectChat,
  onDeleteChat,
  onRenameChat,
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const grouped = groupChatsByDate(chats);

  const startEdit = (chat: Chat) => {
    setEditingId(chat.id);
    setEditValue(chat.title);
  };

  const confirmEdit = () => {
    if (editingId && editValue.trim()) {
      onRenameChat(editingId, editValue.trim());
    }
    setEditingId(null);
  };

  return (
    <aside
      className={`relative flex flex-col bg-[#0f0f0f] border-r border-white/10 transition-all duration-300 ${
        collapsed ? 'w-14' : 'w-64'
      } shrink-0 h-full`}
    >
      {/* Toggle button */}
      <button
        onClick={() => setCollapsed((p) => !p)}
        className="absolute -right-3 top-5 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-[#1a1a1a] text-gray-400 hover:text-white hover:bg-[#2a2a2a] transition-colors"
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>

      {/* Logo */}
      <div className={`flex items-center gap-2.5 px-4 py-4 border-b border-white/10 ${collapsed ? 'justify-center px-0' : ''}`}>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600">
          <Bot size={16} className="text-white" />
        </div>
        {!collapsed && (
          <span className="text-sm font-semibold text-white tracking-wide">ChatBot AI</span>
        )}
      </div>

      {/* New Chat button */}
      <div className={`px-3 pt-3 pb-2 ${collapsed ? 'px-2' : ''}`}>
        <button
          onClick={onNewChat}
          className={`flex w-full items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-gray-300 hover:bg-white/10 hover:text-white transition-colors ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <MessageSquarePlus size={16} className="shrink-0" />
          {!collapsed && <span>New Chat</span>}
        </button>
      </div>

      {/* Chat list */}
      <div className="flex-1 overflow-y-auto scrollbar-thin py-1">
        {chats.length === 0 ? (
          !collapsed && (
            <p className="px-4 py-6 text-center text-xs text-gray-600">No chats yet. Start a conversation!</p>
          )
        ) : (
          grouped.map((group) => (
            <div key={group.label} className="mb-1">
              {!collapsed && (
                <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-gray-600">
                  {group.label}
                </p>
              )}
              {group.chats.map((chat) => (
                <div
                  key={chat.id}
                  className={`relative mx-2 my-0.5 rounded-lg transition-colors cursor-pointer ${
                    activeChatId === chat.id
                      ? 'bg-white/10 text-white'
                      : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                  }`}
                  onClick={() => onSelectChat(chat.id)}
                  onMouseEnter={() => setHoveredId(chat.id)}
                  onMouseLeave={() => setHoveredId(null)}
                >
                  {editingId === chat.id ? (
                    <div className="flex items-center gap-1 px-2 py-1.5">
                      <input
                        autoFocus
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') confirmEdit();
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="flex-1 min-w-0 rounded bg-white/10 px-1.5 py-0.5 text-xs text-white outline-none focus:ring-1 focus:ring-violet-500"
                        onClick={(e) => e.stopPropagation()}
                      />
                      <button
                        onClick={(e) => { e.stopPropagation(); confirmEdit(); }}
                        className="shrink-0 text-green-400 hover:text-green-300"
                      >
                        <Check size={13} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); setEditingId(null); }}
                        className="shrink-0 text-red-400 hover:text-red-300"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ) : (
                    <div className={`flex items-center gap-2 px-2 py-2 ${collapsed ? 'justify-center' : ''}`}>
                      <MessageSquare size={14} className="shrink-0" />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate text-xs">{chat.title}</span>
                          {hoveredId === chat.id && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={(e) => { e.stopPropagation(); startEdit(chat); }}
                                className="text-gray-500 hover:text-gray-200 transition-colors"
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                onClick={(e) => { e.stopPropagation(); onDeleteChat(chat.id); }}
                                className="text-gray-500 hover:text-red-400 transition-colors"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      {!collapsed && (
        <div className="border-t border-white/10 px-4 py-3">
          <p className="text-[10px] text-gray-700 text-center">Powered by ChatBot AI</p>
        </div>
      )}
    </aside>
  );
}
