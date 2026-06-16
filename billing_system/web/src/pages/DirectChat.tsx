import React from "react";
import { useParams } from "react-router-dom";
import { Box, Stack, Typography } from "@mui/material";
import { Image as ImageIcon } from "@mui/icons-material";
import ChatMessageBubble from "../components/chat/ChatMessageBubble";
import ChatPanel from "../components/chat/ChatPanel";
import type { ChatMessageRow } from "../components/chat/chatTypes";
import { directMessagesApi, usersApi, workspaceNotificationsApi, type ColleagueRow, type DirectMessageRow } from "../utils/api";
import { useAuth } from "../context/AuthContext";

function colleagueLabel(c: ColleagueRow): string {
  return c.name?.trim() || c.email;
}

function toChatRow(m: DirectMessageRow): ChatMessageRow {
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

export default function DirectChat() {
  const { user } = useAuth();
  const { peerUserId = "" } = useParams<{ peerUserId: string }>();
  const [messages, setMessages] = React.useState<DirectMessageRow[]>([]);
  const [text, setText] = React.useState("");
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [peerLabel, setPeerLabel] = React.useState("");
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const loadMessages = React.useCallback(async () => {
    if (!peerUserId.trim()) return;
    try {
      setLoading(true);
      const data = await directMessagesApi.list(peerUserId);
      setMessages(data);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load messages");
    } finally {
      setLoading(false);
    }
  }, [peerUserId]);

  React.useEffect(() => {
    if (!peerUserId.trim()) return;
    let cancelled = false;
    usersApi
      .colleagues()
      .then((rows) => {
        if (cancelled) return;
        const hit = rows.find((r) => r.id === peerUserId);
        setPeerLabel(hit ? colleagueLabel(hit) : peerUserId);
      })
      .catch(() => {
        if (!cancelled) setPeerLabel(peerUserId);
      });
    return () => {
      cancelled = true;
    };
  }, [peerUserId]);

  React.useEffect(() => {
    if (!peerUserId.trim()) return;
    void workspaceNotificationsApi.markDmRead(peerUserId).then(() => {
      window.dispatchEvent(new Event("workspace-notifications-changed"));
    }).catch(() => {});
    loadMessages();
    let es: EventSource | null = null;
    let alive = true;
    // streamUrl() now fetches a short-lived token, so it's async; connect once it resolves.
    directMessagesApi.streamUrl(peerUserId).then((url) => {
      if (!alive) return;
      es = new EventSource(url);
      es.addEventListener("message", (ev) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as DirectMessageRow;
          setMessages((prev) => {
            if (prev.some((m) => m.id === parsed.id)) return prev;
            return [...prev, parsed];
          });
          if (parsed.senderUserId !== user?.id) {
            void workspaceNotificationsApi.markDmRead(peerUserId).then(() => {
              window.dispatchEvent(new Event("workspace-notifications-changed"));
            });
          }
        } catch {
          /* ignore */
        }
      });
    });
    return () => {
      alive = false;
      es?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peerUserId, loadMessages]);

  const sendMessage = async () => {
    const clean = text.trim();
    if ((!clean && !pendingFile) || !peerUserId.trim()) return;
    try {
      setSending(true);
      setError(null);
      const sent = await directMessagesApi.send(peerUserId, clean, pendingFile);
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

  if (!peerUserId.trim()) {
    return (
      <Box sx={{ p: 2 }}>
        <Typography variant="body2" color="text.secondary">
          Pick someone from Direct Messages in the sidebar.
        </Typography>
      </Box>
    );
  }

  const title =
    peerUserId === user?.id
      ? `${user?.name?.trim() || user?.email || "You"} (you)`
      : peerLabel || "Direct message";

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
      title={title}
      subtitle="Private · end-to-end within your company"
      headerAvatarId={peerUserId}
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
                attachmentHref={directMessagesApi.attachmentUrl}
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
