import React from "react";

export function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function avatarColor(id: string): string {
  const palette = ["#6366f1", "#0ea5e9", "#8b5cf6", "#14b8a6", "#f59e0b"];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return palette[h % palette.length]!;
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  return sameDay
    ? d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function isImageMime(mime: string): boolean {
  return mime.startsWith("image/");
}

export const CHAT_ACCEPT_FILES =
  "image/png,image/jpeg,image/gif,image/webp,application/pdf,.pdf,.doc,.docx,.txt,.zip,application/zip";

const NEAR_BOTTOM_PX = 160;

/** Keeps the message list pinned to the latest message after paint / layout changes. */
export function useChatAutoScroll(messageCount: number, loading: boolean, pendingFile: File | null) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const wasLoadingRef = React.useRef(loading);

  const scrollToBottom = React.useCallback((behavior: ScrollBehavior = "auto") => {
    const bottom = bottomRef.current;
    const el = scrollRef.current;
    if (bottom) {
      bottom.scrollIntoView({ behavior, block: "end" });
    } else if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  const isNearBottom = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight <= NEAR_BOTTOM_PX;
  }, []);

  React.useLayoutEffect(() => {
    const justFinishedLoading = wasLoadingRef.current && !loading;
    wasLoadingRef.current = loading;
    if (loading) return;

    if (justFinishedLoading || isNearBottom()) {
      scrollToBottom("auto");
      const raf = requestAnimationFrame(() => scrollToBottom("auto"));
      return () => cancelAnimationFrame(raf);
    }
  }, [messageCount, loading, pendingFile, scrollToBottom, isNearBottom]);

  React.useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content || loading) return;
    const ro = new ResizeObserver(() => {
      if (isNearBottom()) scrollToBottom("auto");
    });
    ro.observe(content);
    return () => ro.disconnect();
  }, [loading, isNearBottom, scrollToBottom]);

  return { scrollRef, bottomRef, contentRef, scrollToBottom };
}
