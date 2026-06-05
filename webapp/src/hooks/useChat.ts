import { useState, useCallback, useEffect, useRef } from "react";
import { v4 as uuidv4 } from "uuid";
import type { Chat, Message } from "../types";
import { Role } from "../types";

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

async function apiSaveChats(chats: Chat[]): Promise<void> {
  try {
    await fetch("/api/chats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(chats),
    });
  } catch (err) {
    console.error("Could not save chats to server:", err);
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

export function useChat() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [streaming, setStreaming] = useState(true);
  const [streamingText, setStreamingText] = useState<string | null>(null);

  const streamingRef = useRef("");
  const rafId = useRef<number | null>(null);

  // Load chats from server on mount
  useEffect(() => {
    apiLoadChats().then((loaded) => {
      setChats(loaded);
      if (loaded.length > 0) setActiveChatId(loaded[0].id);
      setIsInitialized(true);
    });
  }, []);

  // Debounced save — fires 400ms after the last change, not inside updaters
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!isInitialized) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      apiSaveChats(chats);
    }, 400);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [chats, isInitialized]);

  const activeChat = chats.find((c) => c.id === activeChatId) ?? null;

  const createNewChat = useCallback(() => {
    const chat: Chat = {
      id: uuidv4(),
      title: "New Chat",
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    setChats((prev) => [chat, ...prev]);
    setActiveChatId(chat.id);
    return chat.id;
  }, []);

  const deleteChat = useCallback(
    (chatId: string) => {
      const remaining = chats.filter((c) => c.id !== chatId);
      setChats(remaining);
      if (activeChatId === chatId) {
        setActiveChatId(remaining[0]?.id ?? null);
      }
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
        const newChat: Chat = {
          id: currentChatId,
          title: content.slice(0, 40),
          messages: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(currentChatId);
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

      // Capture the full message list for the AI call before any state update
      const messagesForAI = [...existingMessages, userMessage];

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
