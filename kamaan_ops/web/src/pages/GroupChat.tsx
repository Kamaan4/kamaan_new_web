import React from "react";
import { useSearchParams } from "react-router-dom";
import { Box, Stack, Typography } from "@mui/material";
import { Image as ImageIcon } from "@mui/icons-material";
import ChatMessageBubble from "../components/chat/ChatMessageBubble";
import ChatPanel from "../components/chat/ChatPanel";
import type { ChatMessageRow } from "../components/chat/chatTypes";
import { groupChatApi, type GroupMessageRow } from "../utils/api";
import { useAuth } from "../context/AuthContext";

function toChatRow(m: GroupMessageRow): ChatMessageRow {
  return {
    id: m.id,
    text: m.text,
    createdAt: m.createdAt,
    senderUserId: m.senderUserId,
    senderName: m.senderName,
    senderDisplayId: m.senderDisplayId,
    senderEmail: m.senderEmail,
    attachment: m.attachment,
  };
}

export default function GroupChat() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [messages, setMessages] = React.useState<GroupMessageRow[]>([]);
  const [text, setText] = React.useState("");
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const loadMessages = React.useCallback(async () => {
    try {
      setLoading(true);
      const data = await groupChatApi.list();
      setMessages(data);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load group messages");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const raw = searchParams.get("compose");
    if (raw === null) return;
    setText((prev) => (prev.trim() ? prev : raw));
    const next = new URLSearchParams(searchParams);
    next.delete("compose");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  React.useEffect(() => {
    loadMessages();
    let es: EventSource | null = null;
    let alive = true;
    // streamUrl() now fetches a short-lived token, so it's async; connect once it resolves.
    groupChatApi.streamUrl().then((url) => {
      if (!alive) return;
      es = new EventSource(url);
      es.addEventListener("message", (ev) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as GroupMessageRow;
          setMessages((prev) => {
            if (prev.some((m) => m.id === parsed.id)) return prev;
            return [...prev, parsed];
          });
        } catch {
          /* ignore */
        }
      });
    });
    return () => {
      alive = false;
      es?.close();
    };
  }, [loadMessages]);

  const sendMessage = async () => {
    const clean = text.trim();
    if (!clean && !pendingFile) return;
    try {
      setSending(true);
      setError(null);
      const sent = await groupChatApi.send(clean, pendingFile);
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      setText("");
      setPendingFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  const emptyState =
    messages.length === 0 ? (
      <Stack alignItems="center" justifyContent="center" sx={{ py: 6, color: "text.secondary" }}>
        <ImageIcon sx={{ fontSize: 40, mb: 1, opacity: 0.4 }} />
        <Typography variant="body2">No messages yet — say hello or share a file.</Typography>
      </Stack>
    ) : null;

  return (
    <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden", width: "100%" }}>
    <ChatPanel
      title="Group Section"
      subtitle="Team group chat · everyone in your company can see messages"
      headerAvatarId="group-section"
      error={error}
      onDismissError={() => setError(null)}
      loading={loading}
      messageCount={messages.length}
      emptyState={emptyState}
      messages={
        messages.length > 0 ? (
          <>
            {messages.map((m) => (
              <ChatMessageBubble
                key={m.id}
                message={toChatRow(m)}
                mine={m.senderUserId === user?.id}
                attachmentHref={groupChatApi.attachmentUrl}
              />
            ))}
          </>
        ) : null
      }
      pendingFile={pendingFile}
      onClearPendingFile={() => {
        setPendingFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }}
      text={text}
      onTextChange={setText}
      onSend={sendMessage}
      sending={sending}
      fileInputRef={fileInputRef}
      onFileSelect={setPendingFile}
    />
    </Box>
  );
}
