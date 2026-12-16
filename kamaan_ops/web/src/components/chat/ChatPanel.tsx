import React from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { AttachFile, Close, InsertDriveFile, Send } from "@mui/icons-material";
import { avatarColor, CHAT_ACCEPT_FILES, formatBytes, initials, useChatAutoScroll } from "./chatUtils";

type Props = {
  title: string;
  subtitle: string;
  headerAvatarId: string;
  messageCount: number;
  error: string | null;
  onDismissError: () => void;
  loading: boolean;
  emptyState: React.ReactNode;
  messages: React.ReactNode;
  pendingFile: File | null;
  onClearPendingFile: () => void;
  text: string;
  onTextChange: (value: string) => void;
  onSend: () => void;
  sending: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileSelect: (file: File) => void;
};

export default function ChatPanel({
  title,
  subtitle,
  headerAvatarId,
  messageCount,
  error,
  onDismissError,
  loading,
  emptyState,
  messages,
  pendingFile,
  onClearPendingFile,
  text,
  onTextChange,
  onSend,
  sending,
  fileInputRef,
  onFileSelect,
}: Props) {
  const { scrollRef, bottomRef, contentRef, scrollToBottom } = useChatAutoScroll(messageCount, loading, pendingFile);

  const handleSend = () => {
    onSend();
    requestAnimationFrame(() => scrollToBottom("smooth"));
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        flex: "1 1 0",
        minHeight: 0,
        maxHeight: "100%",
        overflow: "hidden",
        borderRadius: 3,
        border: "1px solid",
        borderColor: "divider",
        bgcolor: (t) => (t.palette.mode === "dark" ? "rgba(21,21,23,0.8)" : "#f8fafc"),
        boxShadow: (t) =>
          t.palette.mode === "dark" ? "none" : "0 4px 24px rgba(15,23,42,0.06)",
      }}
    >
      <Box
        sx={{
          flexShrink: 0,
          px: 2,
          py: 1.5,
          borderBottom: "1px solid",
          borderColor: "divider",
          bgcolor: "background.paper",
          display: "flex",
          alignItems: "center",
          gap: 1.5,
        }}
      >
        <Avatar sx={{ width: 40, height: 40, bgcolor: avatarColor(headerAvatarId) }}>
          {initials(title)}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle1" fontWeight={700} noWrap>
            {title}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {subtitle}
          </Typography>
        </Box>
      </Box>

      {error ? (
        <Alert severity="error" sx={{ mx: 2, mt: 1.5, borderRadius: 2 }} onClose={onDismissError}>
          {error}
        </Alert>
      ) : null}

      <Box
        ref={scrollRef}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          overflowX: "hidden",
          bgcolor: (t) => (t.palette.mode === "dark" ? "rgba(0,0,0,0.25)" : "#f1f5f9"),
          backgroundImage: (t) =>
            t.palette.mode === "dark"
              ? "radial-gradient(circle at 1px 1px, rgba(148,163,184,0.08) 1px, transparent 0)"
              : "radial-gradient(circle at 1px 1px, rgba(148,163,184,0.15) 1px, transparent 0)",
          backgroundSize: "20px 20px",
        }}
      >
        {loading ? (
          <Stack alignItems="center" py={4}>
            <CircularProgress size={28} />
          </Stack>
        ) : (
          <Box
            ref={contentRef}
            sx={{
              display: "flex",
              flexDirection: "column",
              mt: "auto",
              px: { xs: 1.5, sm: 2 },
              py: 2,
              boxSizing: "border-box",
            }}
          >
            {messages}
            {emptyState}
            <Box ref={bottomRef} sx={{ height: 1, flexShrink: 0 }} aria-hidden />
          </Box>
        )}
      </Box>

      {pendingFile ? (
        <Box sx={{ px: 2, py: 1, bgcolor: "background.paper", borderTop: "1px solid", borderColor: "divider" }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <InsertDriveFile color="primary" fontSize="small" />
            <Typography variant="body2" sx={{ flex: 1 }} noWrap>
              {pendingFile.name} ({formatBytes(pendingFile.size)})
            </Typography>
            <IconButton
              size="small"
              onClick={onClearPendingFile}
              aria-label="Remove attachment"
            >
              <Close fontSize="small" />
            </IconButton>
          </Stack>
        </Box>
      ) : null}

      <Box
        sx={{
          flexShrink: 0,
          px: 2,
          py: 1.5,
          borderTop: "1px solid",
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        <Stack direction="row" spacing={1} alignItems="flex-end">
          <Tooltip title="Attach image, PDF, or document (max 10 MB)">
            <IconButton
              onClick={() => fileInputRef.current?.click()}
              disabled={sending}
              sx={{ color: "text.secondary" }}
              aria-label="Attach file"
            >
              <AttachFile />
            </IconButton>
          </Tooltip>
          <input
            ref={fileInputRef}
            type="file"
            hidden
            accept={CHAT_ACCEPT_FILES}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFileSelect(f);
            }}
          />
          <TextField
            fullWidth
            multiline
            maxRows={4}
            size="small"
            placeholder="Write a message…"
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 2.5,
                bgcolor: (t) => (t.palette.mode === "dark" ? "rgba(255,255,255,0.03)" : "#f8fafc"),
              },
            }}
          />
          <Button
            variant="contained"
            onClick={handleSend}
            disabled={sending || (!text.trim() && !pendingFile)}
            endIcon={sending ? <CircularProgress size={16} color="inherit" /> : <Send />}
            sx={{
              minWidth: 96,
              borderRadius: 2.5,
              textTransform: "none",
              fontWeight: 600,
              boxShadow: "0 4px 12px rgba(99,102,241,0.35)",
            }}
          >
            Send
          </Button>
        </Stack>
      </Box>
    </Box>
  );
}
