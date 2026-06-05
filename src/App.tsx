import { Sidebar } from './components/Sidebar';
import { ChatWindow } from './components/ChatWindow';
import { useChat } from './hooks/useChat';
import { Bot } from 'lucide-react';

export default function App() {
  const {
    chats,
    activeChat,
    activeChatId,
    isLoading,
    isInitialized,
    streaming,
    streamingText,
    setStreaming,
    setActiveChatId,
    createNewChat,
    deleteChat,
    sendMessage,
    renameChat,
  } = useChat();

  if (!isInitialized) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0f0f0f]">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 animate-pulse">
            <Bot size={24} className="text-white" />
          </div>
          <p className="text-sm text-gray-600">Loading chats…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#0f0f0f] text-white">
      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        onNewChat={createNewChat}
        onSelectChat={setActiveChatId}
        onDeleteChat={deleteChat}
        onRenameChat={renameChat}
      />
      <ChatWindow
        chat={activeChat}
        isLoading={isLoading}
        streaming={streaming}
        streamingText={streamingText}
        onSend={sendMessage}
        onToggleStreaming={() => setStreaming((s) => !s)}
      />
    </div>
  );
}
