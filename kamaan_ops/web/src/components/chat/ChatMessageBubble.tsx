import React from "react";
import { Avatar, Box, Stack, Typography, useTheme } from "@mui/material";
import { Description, InsertDriveFile } from "@mui/icons-material";
import type { ChatMessageRow } from "./chatTypes";
import { avatarColor, formatBytes, formatTime, initials, isImageMime } from "./chatUtils";

type Props = {
  message: ChatMessageRow;
  mine: boolean;
  showSenderName?: boolean;
  attachmentHref: (messageId: string) => Promise<string>;
};

function AttachmentBlock({
  message,
  mine,
  attachmentHref,
}: {
  message: ChatMessageRow;
  mine: boolean;
  attachmentHref: (messageId: string) => Promise<string>;
}) {
  const att = message.attachment;
  // attachmentHref now fetches a short-lived download token, so resolve it async.
  const [href, setHref] = React.useState<string | undefined>(undefined);
  React.useEffect(() => {
    let alive = true;
    if (att) {
      attachmentHref(message.id)
        .then((u) => alive && setHref(u))
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, [att, message.id, attachmentHref]);
  if (!att) return null;
  const fileBg = mine ? "rgba(0,0,0,0.15)" : "rgba(255,255,255,0.05)";
  const fileBorder = mine ? "rgba(0,0,0,0.2)" : "rgba(255,255,255,0.12)";
  const fileText = mine ? "#1a0802" : "#f4f1ea";
  const fileMuted = mine ? "rgba(26,8,2,0.75)" : "#8e8a82";

  if (isImageMime(att.mimeType)) {
    return (
      <Box
        component="a"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        sx={{ display: "block", mt: message.text ? 0.75 : 0, borderRadius: 1.5, overflow: "hidden" }}
      >
        <Box
          component="img"
          src={href}
          alt={att.name}
          sx={{ maxWidth: "100%", maxHeight: 220, display: "block", borderRadius: 1.5 }}
        />
      </Box>
    );
  }

  const Icon = att.mimeType === "application/pdf" ? Description : InsertDriveFile;
  return (
    <Box
      component="a"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        mt: message.text ? 0.75 : 0,
        px: 1.25,
        py: 1,
        borderRadius: 1.5,
        bgcolor: fileBg,
        border: `1px solid ${fileBorder}`,
        textDecoration: "none",
        color: fileText,
        "&:hover": { bgcolor: mine ? "rgba(255,255,255,0.22)" : "rgba(99,102,241,0.08)" },
      }}
    >
      <Icon sx={{ fontSize: 28, color: mine ? "#1a0802" : "#ff8a66" }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" fontWeight={600} noWrap sx={{ color: fileText }}>
          {att.name}
        </Typography>
        <Typography variant="caption" sx={{ color: fileMuted }}>
          {formatBytes(att.sizeBytes)} · Click to open
        </Typography>
      </Box>
    </Box>
  );
}

export default function ChatMessageBubble({ message, mine, showSenderName = true, attachmentHref }: Props) {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const bubbleBg = mine ? "linear-gradient(180deg, #ff7a47 0%, #ff4d1c 100%)" : isDark ? "rgba(255,255,255,0.06)" : "#ffffff";
  const bubbleText = mine ? "#1a0802" : isDark ? "#f4f1ea" : "#0f172a";
  const bubbleBorder = mine ? "none" : isDark ? "1px solid rgba(255,255,255,0.08)" : "1px solid #e2e8f0";
  const muted = isDark ? "#8e8a82" : "#64748b";

  return (
    <Stack
      direction="row"
      spacing={1}
      justifyContent={mine ? "flex-end" : "flex-start"}
      alignItems="flex-end"
      sx={{ mb: 1.25 }}
    >
      {!mine ? (
        <Avatar sx={{ width: 32, height: 32, fontSize: "0.75rem", bgcolor: avatarColor(message.senderUserId) }}>
          {initials(message.senderName)}
        </Avatar>
      ) : null}
      <Box sx={{ maxWidth: { xs: "88%", sm: "72%" }, minWidth: 0 }}>
        {!mine && showSenderName ? (
          <Typography variant="caption" sx={{ display: "block", color: muted, mb: 0.35, ml: 0.5 }}>
            {message.senderName}
          </Typography>
        ) : null}
        <Box
          sx={{
            px: 1.5,
            py: 1,
            borderRadius: mine ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
            background: bubbleBg,
            backgroundImage: mine ? "linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)" : "none",
            border: bubbleBorder,
            boxShadow: mine ? "0 4px 14px rgba(99,102,241,0.25)" : "0 1px 3px rgba(15,23,42,0.06)",
          }}
        >
          {message.text ? (
            <Typography
              variant="body2"
              component="div"
              sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word", color: bubbleText, fontWeight: 400 }}
            >
              {message.text}
            </Typography>
          ) : null}
          <AttachmentBlock message={message} mine={mine} attachmentHref={attachmentHref} />
        </Box>
        <Typography
          variant="caption"
          sx={{ display: "block", mt: 0.35, color: muted, textAlign: mine ? "right" : "left", px: 0.5 }}
        >
          {formatTime(message.createdAt)}
        </Typography>
      </Box>
      {mine ? (
        <Avatar sx={{ width: 32, height: 32, fontSize: "0.75rem", bgcolor: avatarColor(message.senderUserId) }}>
          {initials(message.senderName)}
        </Avatar>
      ) : null}
    </Stack>
  );
}
