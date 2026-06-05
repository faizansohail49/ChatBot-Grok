import { useEffect, useRef } from 'react';
import { ChatMessage } from './ChatMessage';
import { StreamingMessage } from './StreamingMessage';
import { TypingIndicator } from './TypingIndicator';
import { ChatInput } from './ChatInput';
import { WelcomeScreen } from './WelcomeScreen';
import type { Chat } from '../types';

interface ChatWindowProps {
  chat: Chat | null;
  isLoading: boolean;
  streaming: boolean;
  streamingText: string | null;
  onSend: (message: string) => void;
  onToggleStreaming: () => void;
}

export function ChatWindow({ chat, isLoading, streaming, streamingText, onSend, onToggleStreaming }: ChatWindowProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat?.messages, streamingText, isLoading]);

  const messages = chat?.messages ?? [];
  const isStreaming = streamingText !== null;
  const showTypingIndicator = isLoading && !isStreaming;

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#0f0f0f]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-6 py-3">
        <h2 className="text-sm font-medium text-gray-300 truncate max-w-xs">
          {chat?.title ?? 'New Conversation'}
        </h2>
        {chat && (
          <span className="text-xs text-gray-600">
            {messages.length} {messages.length === 1 ? 'message' : 'messages'}
          </span>
        )}
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {messages.length === 0 && !isStreaming ? (
          <WelcomeScreen onPrompt={onSend} />
        ) : (
          <div className="mx-auto max-w-3xl py-4">
            {messages.map((msg) => (
              <ChatMessage key={msg.id} message={msg} />
            ))}
            {isStreaming && <StreamingMessage content={streamingText} />}
            {showTypingIndicator && <TypingIndicator />}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <ChatInput onSend={onSend} isLoading={isLoading} streaming={streaming} onToggleStreaming={onToggleStreaming} />
    </div>
  );
}
