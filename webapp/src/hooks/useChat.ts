import { useState, useCallback, useEffect, useRef } from "react";
import { v4 as uuidv4 } from "uuid";
import type { Chat, Message } from "../types";
import { Role } from "../types";

// --- API helpers ---

async function apiLoadChats(): Promise<Chat[]> {
  try {
    const res = await fetch("/api/chats");
    if (!res.ok) throw new Error("Failed to load");
    const data = (await res.json()) as Chat[];
    return data.map((c) => ({
      ...c,
      createdAt: new Date(c.createdAt),
      updatedAt: new Date(c.updatedAt),
      messages: c.messages.map((m) => ({
        ...m,
        timestamp: new Date(m.timestamp),
      })),
    }));
  } catch (err) {
    console.error("Could not load chats from server:", err);
    return [];
  }
}

async function apiCreateChat(id: string, title: string): Promise<void> {
  try {
    await fetch("/api/chats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, title }),
    });
  } catch (err) {
    console.error("Could not create chat:", err);
  }
}

async function apiDeleteChat(chatId: string): Promise<void> {
  try {
    await fetch(`/api/chats/${chatId}`, { method: "DELETE" });
  } catch (err) {
    console.error("Could not delete chat:", err);
  }
}

async function apiRenameChat(chatId: string, title: string): Promise<void> {
  try {
    await fetch(`/api/chats/${chatId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
  } catch (err) {
    console.error("Could not rename chat:", err);
  }
}

async function apiAddMessage(
  chatId: string,
  message: { id: string; role: string; content: string },
): Promise<void> {
  try {
    await fetch(`/api/chats/${chatId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
    });
  } catch (err) {
    console.error("Could not save message:", err);
  }
}

async function fetchAIResponseSimple(messages: Message[]): Promise<string> {
  const res = await fetch("/api/chat/simple", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(err.error ?? "Failed to get AI response");
  }

  const { text } = await res.json();
  return text as string;
}

async function fetchAIResponse(
  messages: Message[],
  onChunk: (text: string) => void,
): Promise<string> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(err.error ?? "Failed to get AI response");
  }

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let fullText = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const lines = decoder.decode(value).split("\n");
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6);
      if (data === "[DONE]") break;
      try {
        const { text, error } = JSON.parse(data);
        if (error) throw new Error(error);
        if (text) {
          fullText += text;
          onChunk(fullText);
        }
      } catch {
        // skip malformed chunks
      }
    }
  }

  return fullText;
}

// --- Hook ---

export function useChat() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [streaming, setStreaming] = useState(true);
  const [streamingText, setStreamingText] = useState<string | null>(null);

  const streamingRef = useRef("");
  const rafId = useRef<number | null>(null);

  useEffect(() => {
    apiLoadChats().then((loaded) => {
      setChats(loaded);
      if (loaded.length > 0) setActiveChatId(loaded[0].id);
      setIsInitialized(true);
    });
  }, []);

  const activeChat = chats.find((c) => c.id === activeChatId) ?? null;

  const createNewChat = useCallback(() => {
    const id = uuidv4();
    const title = "New Chat";
    const chat: Chat = {
      id,
      title,
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    setChats((prev) => [chat, ...prev]);
    setActiveChatId(id);
    apiCreateChat(id, title);
    return id;
  }, []);

  const deleteChat = useCallback(
    (chatId: string) => {
      const remaining = chats.filter((c) => c.id !== chatId);
      setChats(remaining);
      if (activeChatId === chatId) {
        setActiveChatId(remaining[0]?.id ?? null);
      }
      apiDeleteChat(chatId);
    },
    [activeChatId, chats],
  );

  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim() || isLoading) return;

      let currentChatId = activeChatId;
      let existingMessages: Message[] = [];

      if (!currentChatId) {
        currentChatId = uuidv4();
        const title = content.slice(0, 40);
        const newChat: Chat = {
          id: currentChatId,
          title,
          messages: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(currentChatId);
        await apiCreateChat(currentChatId, title);
      } else {
        existingMessages =
          chats.find((c) => c.id === currentChatId)?.messages ?? [];
      }

      const userMessage: Message = {
        id: uuidv4(),
        role: Role.User,
        content,
        timestamp: new Date(),
      };

      const messagesForAI = [...existingMessages, userMessage];

      const isFirstMessage =
        chats.find((c) => c.id === currentChatId)?.messages.length === 0;

      setChats((prev) =>
        prev.map((c) => {
          if (c.id !== currentChatId) return c;
          return {
            ...c,
            messages: [...c.messages, userMessage],
            title: c.messages.length === 0 ? content.slice(0, 40) : c.title,
            updatedAt: new Date(),
          };
        }),
      );

      apiAddMessage(currentChatId, {
        id: userMessage.id,
        role: userMessage.role,
        content: userMessage.content,
      });

      if (isFirstMessage) {
        apiRenameChat(currentChatId, content.slice(0, 40));
      }

      setIsLoading(true);

      const aiMessageId = uuidv4();

      try {
        if (streaming) {
          streamingRef.current = "";
          setStreamingText("");

          const scheduleUpdate = () => {
            if (rafId.current === null) {
              rafId.current = requestAnimationFrame(() => {
                rafId.current = null;
                setStreamingText(streamingRef.current);
              });
            }
          };

          const fullText = await fetchAIResponse(
            messagesForAI,
            (streamedText) => {
              streamingRef.current = streamedText;
              scheduleUpdate();
            },
          );

          if (rafId.current !== null) {
            cancelAnimationFrame(rafId.current);
            rafId.current = null;
          }

          setStreamingText(null);
          streamingRef.current = "";

          const aiMessage: Message = {
            id: aiMessageId,
            role: Role.Assistant,
            content: fullText,
            timestamp: new Date(),
          };
          setChats((prev) =>
            prev.map((c) => {
              if (c.id !== currentChatId) return c;
              return {
                ...c,
                messages: [...c.messages, aiMessage],
                updatedAt: new Date(),
              };
            }),
          );
          apiAddMessage(currentChatId, {
            id: aiMessageId,
            role: Role.Assistant,
            content: fullText,
          });
        } else {
          const text = await fetchAIResponseSimple(messagesForAI);
          const aiMessage: Message = {
            id: aiMessageId,
            role: Role.Assistant,
            content: text,
            timestamp: new Date(),
          };
          setChats((prev) =>
            prev.map((c) => {
              if (c.id !== currentChatId) return c;
              return {
                ...c,
                messages: [...c.messages, aiMessage],
                updatedAt: new Date(),
              };
            }),
          );
          apiAddMessage(currentChatId, {
            id: aiMessageId,
            role: Role.Assistant,
            content: text,
          });
        }
      } catch (err) {
        console.error("AI response failed:", err);
        const errorMessage: Message = {
          id: aiMessageId,
          role: Role.Assistant,
          content:
            "⚠️ Failed to get a response. Please check your API key or try again.",
          timestamp: new Date(),
        };
        setChats((prev) =>
          prev.map((c) => {
            if (c.id !== currentChatId) return c;
            const hasMessage = c.messages.some((m) => m.id === aiMessageId);
            return {
              ...c,
              messages: hasMessage
                ? c.messages.map((m) =>
                    m.id === aiMessageId ? errorMessage : m,
                  )
                : [...c.messages, errorMessage],
            };
          }),
        );
      } finally {
        setIsLoading(false);
      }
    },
    [activeChatId, chats, isLoading, streaming],
  );

  const renameChat = useCallback((chatId: string, title: string) => {
    setChats((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, title } : c)),
    );
    apiRenameChat(chatId, title);
  }, []);

  return {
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
  };
}
