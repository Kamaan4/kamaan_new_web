import React from "react";
import { useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from "@mui/material";
import { groupChatApi } from "../utils/api";
import { useAuth } from "../context/AuthContext";

export default function GroupChat() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [messages, setMessages] = React.useState<any[]>([]);
  const [text, setText] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);

  const loadMessages = React.useCallback(async () => {
    try {
      const data = await groupChatApi.list();
      setMessages(data);
    } catch (err: any) {
      setError(err?.message || "Failed to load group messages");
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
    const es = new EventSource(groupChatApi.streamUrl());
    es.addEventListener("message", (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data);
        setMessages((prev) => {
          if (prev.some((m) => m.id === parsed.id)) return prev;
          return [...prev, parsed];
        });
      } catch {
        // ignore malformed event payloads
      }
    });
    es.onerror = () => {
      // Keep existing data; browser auto-retries SSE.
    };
    return () => es.close();
  }, [loadMessages]);

  const sendMessage = async () => {
    const clean = text.trim();
    if (!clean) return;
    try {
      setSending(true);
      setError(null);
      await groupChatApi.send(clean);
      setText("");
    } catch (err: any) {
      setError(err?.message || "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 0.5, color: "#0f172a", fontWeight: 700 }}>
        Group Section
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Team group chat: everyone in your company can text and everyone can see messages.
      </Typography>

      {error ? (
        <Alert severity="error" sx={{ mb: 1.5 }}>
          {error}
        </Alert>
      ) : null}

      <Paper variant="outlined" sx={{ p: 1.5, borderColor: "#e8eaed", mb: 1.5, maxHeight: 460, overflowY: "auto" }}>
        <Stack spacing={1}>
          {messages.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No messages yet
            </Typography>
          ) : (
            messages.map((m) => {
              const mine = m.senderUserId === user?.id;
              const senderLabel = m.senderName || "User";
              const senderMeta = m.senderDisplayId
                ? `(${m.senderDisplayId})`
                : m.senderEmail
                ? `(${m.senderEmail})`
                : "";
              return (
                <Box
                  key={m.id}
                  sx={{
                    alignSelf: mine ? "flex-end" : "flex-start",
                    maxWidth: "75%",
                    bgcolor: mine ? "rgba(99,102,241,0.12)" : "#f8fafc",
                    border: "1px solid rgba(148,163,184,0.28)",
                    borderRadius: 1.5,
                    px: 1.25,
                    py: 0.8,
                  }}
                >
                  <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>
                    {senderLabel} {senderMeta}
                  </Typography>
                  <Typography variant="body2">{m.text}</Typography>
                  <Typography variant="caption" sx={{ display: "block", color: "text.secondary", mt: 0.25 }}>
                    {new Date(m.createdAt).toLocaleString()}
                  </Typography>
                </Box>
              );
            })
          )}
        </Stack>
      </Paper>

      <Stack direction="row" spacing={1}>
        <TextField
          fullWidth
          size="small"
          placeholder="Type your message..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              sendMessage();
            }
          }}
        />
        <Button variant="contained" onClick={sendMessage} disabled={sending || !text.trim()}>
          Send
        </Button>
      </Stack>
    </Box>
  );
}

