import React from "react";
import { useParams } from "react-router-dom";
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from "@mui/material";
import { directMessagesApi, usersApi, type ColleagueRow } from "../utils/api";
import { useAuth } from "../context/AuthContext";

function colleagueLabel(c: ColleagueRow): string {
  return c.name?.trim() || c.email;
}

export default function DirectChat() {
  const { user } = useAuth();
  const { peerUserId = "" } = useParams<{ peerUserId: string }>();
  const [messages, setMessages] = React.useState<any[]>([]);
  const [text, setText] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  const [peerLabel, setPeerLabel] = React.useState<string>("");

  const loadMessages = React.useCallback(async () => {
    if (!peerUserId.trim()) return;
    try {
      const data = await directMessagesApi.list(peerUserId);
      setMessages(data);
      setError(null);
    } catch (err: any) {
      setError(err?.message || "Failed to load messages");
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
    loadMessages();
    const es = new EventSource(directMessagesApi.streamUrl(peerUserId));
    es.addEventListener("message", (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data);
        setMessages((prev) => {
          if (prev.some((m) => m.id === parsed.id)) return prev;
          return [...prev, parsed];
        });
      } catch {
        /* ignore */
      }
    });
    es.onerror = () => {
      /* browser retries */
    };
    return () => es.close();
  }, [peerUserId, loadMessages]);

  const sendMessage = async () => {
    const clean = text.trim();
    if (!clean || !peerUserId.trim()) return;
    try {
      setSending(true);
      setError(null);
      await directMessagesApi.send(peerUserId, clean);
      setText("");
    } catch (err: any) {
      setError(err?.message || "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  if (!peerUserId.trim()) {
    return (
      <Box>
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

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 0.5, color: "#0f172a", fontWeight: 700 }}>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Private chat — only you and this person can see these messages.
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
              No messages yet — say hello.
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
          placeholder="Type a direct message..."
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
