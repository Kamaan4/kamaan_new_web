/** Messaging tools: group chat, direct messages, workspace notifications. */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, registerKamaanTool } from "../services/tool.js";

export function registerMessagingTools(server: McpServer): void {
  // ── Group (company-wide) chat ──────────────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_list_group_messages",
    title: "Read Group Chat",
    description:
      "Read the company-wide group chat, oldest first. Each message has sender name/email, text, " +
      "timestamp, and any attachment metadata.",
    inputSchema: {},
    risk: "read",
    handler: () => apiRequest("GET", "group-messages"),
  });

  registerKamaanTool(server, {
    name: "kamaan_send_group_message",
    title: "Post to Group Chat",
    description:
      "Post a message to the company-wide group chat — every team member sees it. High-risk: outward " +
      "broadcast to the whole company. Args: text.",
    inputSchema: { text: z.string().min(1).describe("Message body") },
    risk: "high",
    previewLabel: "broadcast a message to the entire company group chat",
    handler: (a) => apiRequest("POST", "group-messages", { data: { text: a.text } }),
  });

  // ── Direct messages ────────────────────────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_list_direct_messages",
    title: "Read Direct Messages",
    description:
      "Read the DM thread between the Claude service account and one colleague, oldest first. " +
      "Args: peerUserId (the other person's userId; see kamaan_list_colleagues).",
    inputSchema: { peerUserId: z.string() },
    risk: "read",
    handler: (a) => apiRequest("GET", "direct-messages", { params: { peerUserId: a.peerUserId } }),
  });

  registerKamaanTool(server, {
    name: "kamaan_send_direct_message",
    title: "Send Direct Message",
    description:
      "Send a direct message to a colleague. High-risk: outward message to a person. " +
      "Args: peerUserId, text.",
    inputSchema: {
      peerUserId: z.string(),
      text: z.string().min(1),
    },
    risk: "high",
    previewLabel: "send a direct message to a colleague",
    handler: (a) =>
      apiRequest("POST", "direct-messages", { data: { peerUserId: a.peerUserId, text: a.text } }),
  });

  // ── Notifications ──────────────────────────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_list_notifications",
    title: "List Notifications",
    description:
      "List the Claude service account's workspace notifications (task assignments, DMs, alerts).",
    inputSchema: {},
    risk: "read",
    handler: () => apiRequest("GET", "workspace-notifications"),
  });

  registerKamaanTool(server, {
    name: "kamaan_notify_task_assigned",
    title: "Notify: Task Assigned",
    description:
      "Send a 'task assigned' notification to a colleague. High-risk: pings a real person. " +
      "Args: recipientUserId, taskTitle; optional taskLocalRef (a reference string the app uses to deep-link).",
    inputSchema: {
      recipientUserId: z.string(),
      taskTitle: z.string().min(1),
      taskLocalRef: z.string().optional(),
    },
    risk: "high",
    previewLabel: "notify a colleague that they've been assigned a task",
    handler: (a) =>
      apiRequest("POST", "workspace-notifications/task-assigned", {
        data: { recipientUserId: a.recipientUserId, taskTitle: a.taskTitle, taskLocalRef: a.taskLocalRef },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_mark_notification_read",
    title: "Mark Notification Read",
    description: "Mark one notification as read. Args: id.",
    inputSchema: { id: z.string() },
    risk: "low",
    handler: (a) => apiRequest("PATCH", `workspace-notifications/${a.id}/read`),
  });
}
