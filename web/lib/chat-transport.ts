import type { Message } from "@/lib/types";

export type ChatConnection = "connecting" | "live" | "polling" | "offline";

export interface ChatTransport {
  stop: () => void;
}

interface StartOptions {
  conversationId: string;
  viewerId: string;
  onMessages: (messages: Message[]) => void;
  onConnection: (connection: ChatConnection) => void;
}

interface RawMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  body?: string;
  hidden: boolean;
  created_at: string;
}

export function mapRawMessage(item: RawMessage, viewerId: string): Message {
  return {
    id: item.id,
    conversation_id: item.conversation_id,
    sender_id: item.sender_id,
    body: item.hidden ? "این پیام توسط مدیر پنهان شده است." : (item.body ?? ""),
    hidden: item.hidden,
    created_at: item.created_at,
    mine: item.sender_id === viewerId,
  };
}

const POLL_INTERVAL_MS = 4000;
const REFRESH_DEBOUNCE_MS = 300;

/**
 * Prefers the documented WebSocket channel when a gateway URL is configured;
 * otherwise (and on any socket failure) falls back to periodic REST polling.
 * The UI must present polling as periodic refresh, never as real-time.
 */
export function startChatTransport({
  conversationId,
  viewerId,
  onMessages,
  onConnection,
}: StartOptions): ChatTransport {
  let stopped = false;
  let socket: WebSocket | null = null;
  let pollTimer: number | undefined;
  let refreshTimer: number | undefined;
  let retryTimer: number | undefined;
  let retryDelay = 1000;
  let pollAbort: AbortController | null = null;

  async function fetchMessages(): Promise<Message[] | null> {
    pollAbort?.abort();
    const controller = new AbortController();
    pollAbort = controller;
    try {
      const response = await fetch(
        `/api/v1/conversations/${conversationId}/messages?limit=80`,
        { signal: controller.signal, cache: "no-store", credentials: "same-origin" },
      );
      if (!response.ok) return null;
      const payload = (await response.json()) as { data?: RawMessage[] };
      return (payload.data ?? []).map((item) => mapRawMessage(item, viewerId));
    } catch {
      return null;
    }
  }

  async function refresh() {
    if (stopped) return;
    const messages = await fetchMessages();
    if (stopped) return;
    if (messages) {
      onMessages(messages);
      onConnection(socket?.readyState === WebSocket.OPEN ? "live" : "polling");
    } else {
      onConnection("offline");
    }
  }

  function startPolling() {
    onConnection("polling");
    void refresh();
    if (pollTimer) window.clearInterval(pollTimer);
    pollTimer = window.setInterval(() => void refresh(), POLL_INTERVAL_MS);
  }

  function scheduleReconnect() {
    if (stopped) return;
    startPolling();
    if (retryDelay > 30_000) return;
    retryTimer = window.setTimeout(() => {
      connect();
      retryDelay = Math.min(retryDelay * 2, 30_000);
    }, retryDelay);
  }

  function connect() {
    if (stopped) return;
    const base = process.env.NEXT_PUBLIC_CHAT_WS_URL;
    if (!base) {
      startPolling();
      return;
    }
    onConnection("connecting");
    try {
      const url = new URL(`/api/v1/ws/conversations/${conversationId}`, base);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      socket = new WebSocket(url.toString());
    } catch {
      startPolling();
      return;
    }
    socket.onopen = () => {
      retryDelay = 1000;
      onConnection("live");
      if (pollTimer) {
        window.clearInterval(pollTimer);
        pollTimer = undefined;
      }
      void refresh();
    };
    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(String(event.data)) as {
          type?: string;
          error?: { message?: string };
        };
        if (payload.type === "message.created") {
          if (refreshTimer) window.clearTimeout(refreshTimer);
          refreshTimer = window.setTimeout(() => void refresh(), REFRESH_DEBOUNCE_MS);
        }
      } catch {
        // Ignore malformed frames; REST refresh remains the source of truth.
      }
    };
    socket.onerror = () => {
      socket?.close();
    };
    socket.onclose = () => {
      socket = null;
      if (stopped) return;
      scheduleReconnect();
    };
  }

  connect();

  return {
    stop() {
      stopped = true;
      if (pollTimer) window.clearInterval(pollTimer);
      if (refreshTimer) window.clearTimeout(refreshTimer);
      if (retryTimer) window.clearTimeout(retryTimer);
      pollAbort?.abort();
      socket?.close();
      socket = null;
    },
  };
}
