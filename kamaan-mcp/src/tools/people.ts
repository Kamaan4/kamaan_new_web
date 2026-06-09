/** People & EMS tools: users, teams, employee profiles, shifts, hiring, monitoring. */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, registerKamaanTool } from "../services/tool.js";

const isoDate = z.string().describe("ISO-8601 datetime, e.g. 2026-06-10T09:00:00Z");
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export function registerPeopleTools(server: McpServer): void {
  // ── Directory ──────────────────────────────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_list_colleagues",
    title: "List Colleagues",
    description:
      "List everyone in your company as {id, name, email, displayId}. The lightweight roster — " +
      "use it to resolve a person's name to their userId for shifts, DMs, task assignments, etc. " +
      "Available to any account (not admin-gated).",
    inputSchema: {},
    risk: "read",
    handler: () => apiRequest("GET", "users/colleagues"),
  });

  registerKamaanTool(server, {
    name: "kamaan_list_team",
    title: "List Team Members (detailed)",
    description:
      "List company users with roles, custom roles, team memberships, and who created them. " +
      "Admin/Owner only. Use kamaan_list_colleagues for a lighter, non-admin roster.",
    inputSchema: {},
    risk: "read",
    handler: () => apiRequest("GET", "users"),
  });

  registerKamaanTool(server, {
    name: "kamaan_create_user",
    title: "Create User Account",
    description:
      "Create a new staff user account and add them to a team. Admin/Owner only. " +
      "High-risk: provisions a real login. Args: name (optional), email, password (min 6 chars), " +
      "role ('USER' | 'ADMIN', default USER), teamId (required), teamRole (default 'USER').",
    inputSchema: {
      name: z.string().optional().describe("Full name (optional)"),
      email: z.string().email().describe("Login email"),
      password: z.string().min(6).describe("Initial password (min 6 chars)"),
      role: z.enum(["USER", "ADMIN"]).default("USER").describe("Platform role"),
      teamId: z.string().describe("Team to add the user to (see kamaan_list_teams)"),
      teamRole: z.string().default("USER").describe("Role within the team"),
    },
    risk: "high",
    previewLabel: "create a new staff login",
    handler: (a) =>
      apiRequest("POST", "users", {
        data: {
          name: a.name,
          email: a.email,
          password: a.password,
          role: a.role,
          teamId: a.teamId,
          teamRole: a.teamRole,
        },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_set_user_custom_role",
    title: "Assign Custom Role to User",
    description:
      "Assign (or clear) a company custom role for a USER account, controlling their permissions. " +
      "Admin/Owner only. Pass companyCustomRoleId=null to clear. Custom roles apply only to USER accounts.",
    inputSchema: {
      userId: z.string().describe("Target user id"),
      companyCustomRoleId: z
        .string()
        .nullable()
        .describe("Custom role id, or null to clear the role"),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("PATCH", `users/${a.userId}`, {
        data: { companyCustomRoleId: a.companyCustomRoleId },
      }),
  });

  // ── Teams ──────────────────────────────────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_list_teams",
    title: "List Teams",
    description: "List all teams in the company with their members.",
    inputSchema: {},
    risk: "read",
    handler: () => apiRequest("GET", "teams"),
  });

  registerKamaanTool(server, {
    name: "kamaan_create_team",
    title: "Create Team",
    description:
      "Create a team. Args: name (required), description (optional), memberUserIds (optional list).",
    inputSchema: {
      name: z.string().min(1),
      description: z.string().optional(),
      memberUserIds: z.array(z.string()).optional().describe("User ids to seed as members"),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("POST", "teams", {
        data: { name: a.name, description: a.description, memberUserIds: a.memberUserIds },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_add_team_member",
    title: "Add Team Member",
    description: "Add a user to a team. Args: teamId, userId.",
    inputSchema: {
      teamId: z.string(),
      userId: z.string(),
    },
    risk: "low",
    handler: (a) => apiRequest("POST", `teams/${a.teamId}/members`, { data: { userId: a.userId } }),
  });

  // ── EMS overview + profiles ────────────────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_ems_overview",
    title: "EMS Overview / Team Pulse",
    description:
      "Company-wide team snapshot: headcount, active profiles, shifts this week, shifts active now, " +
      "open requisitions, candidate counts by stage, tracked devices online, and today's activity by hour " +
      "with top apps. The fastest 'how is the team doing right now' read. Optional: date (YYYY-MM-DD).",
    inputSchema: {
      date: ymd.optional().describe("Day for the activity rollup (default today)"),
    },
    risk: "read",
    handler: (a) => apiRequest("GET", "ems/overview", { params: a.date ? { date: a.date } : {} }),
  });

  registerKamaanTool(server, {
    name: "kamaan_list_ems_profiles",
    title: "List Employee Profiles",
    description:
      "List company users each with their EMS profile (job title, department, employment status, " +
      "hire date, manager) when present.",
    inputSchema: {},
    risk: "read",
    handler: () => apiRequest("GET", "ems/profiles"),
  });

  registerKamaanTool(server, {
    name: "kamaan_update_ems_profile",
    title: "Update Employee Profile",
    description:
      "Create/update an employee's EMS profile. Args: userId; optional jobTitle, department, " +
      "employeeNumber, employmentStatus ('ACTIVE'|'ON_LEAVE'|'TERMINATED'), hireDate (ISO), managerUserId " +
      "(null to clear).",
    inputSchema: {
      userId: z.string(),
      jobTitle: z.string().optional(),
      department: z.string().optional(),
      employeeNumber: z.string().optional(),
      employmentStatus: z.enum(["ACTIVE", "ON_LEAVE", "TERMINATED"]).optional(),
      hireDate: isoDate.optional(),
      managerUserId: z.string().nullable().optional(),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("PUT", `ems/profiles/${a.userId}`, {
        data: {
          jobTitle: a.jobTitle,
          department: a.department,
          employeeNumber: a.employeeNumber,
          employmentStatus: a.employmentStatus,
          hireDate: a.hireDate,
          managerUserId: a.managerUserId,
        },
      }),
  });

  // ── Shifts ─────────────────────────────────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_list_shifts",
    title: "List Shifts",
    description:
      "List shift assignments between two dates (each with the assigned user). Args: from, to (ISO datetimes).",
    inputSchema: { from: isoDate, to: isoDate },
    risk: "read",
    handler: (a) => apiRequest("GET", "ems/shifts", { params: { from: a.from, to: a.to } }),
  });

  registerKamaanTool(server, {
    name: "kamaan_create_shift",
    title: "Create Shift",
    description:
      "Schedule a shift for a user. Args: userId, startsAt, endsAt (ISO), optional notes, status (default SCHEDULED).",
    inputSchema: {
      userId: z.string(),
      startsAt: isoDate,
      endsAt: isoDate,
      notes: z.string().optional(),
      status: z.string().optional(),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("POST", "ems/shifts", {
        data: { userId: a.userId, startsAt: a.startsAt, endsAt: a.endsAt, notes: a.notes, status: a.status },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_update_shift",
    title: "Update Shift",
    description: "Update a shift. Args: id; optional startsAt, endsAt (ISO), notes, status.",
    inputSchema: {
      id: z.string(),
      startsAt: isoDate.optional(),
      endsAt: isoDate.optional(),
      notes: z.string().optional(),
      status: z.string().optional(),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("PATCH", `ems/shifts/${a.id}`, {
        data: { startsAt: a.startsAt, endsAt: a.endsAt, notes: a.notes, status: a.status },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_delete_shift",
    title: "Delete Shift",
    description: "Permanently delete a shift assignment. High-risk: irreversible. Args: id.",
    inputSchema: { id: z.string() },
    risk: "high",
    previewLabel: "delete a scheduled shift",
    handler: (a) => apiRequest("DELETE", `ems/shifts/${a.id}`),
  });

  // ── Calendar reminders ─────────────────────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_list_calendar_reminders",
    title: "List Calendar Reminders",
    description:
      "List team calendar reminders/holidays in a date range. Args: from, to (YYYY-MM-DD).",
    inputSchema: { from: ymd, to: ymd },
    risk: "read",
    handler: (a) => apiRequest("GET", "ems/calendar-reminders", { params: { from: a.from, to: a.to } }),
  });

  registerKamaanTool(server, {
    name: "kamaan_create_calendar_reminder",
    title: "Create Calendar Reminder",
    description:
      "Add a calendar reminder. Args: dateYmd (YYYY-MM-DD), title, optional note. " +
      "Prefix the title with '[HOLIDAY]' to mark a company holiday (admin only).",
    inputSchema: {
      dateYmd: ymd,
      title: z.string().min(1),
      note: z.string().optional(),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("POST", "ems/calendar-reminders", {
        data: { dateYmd: a.dateYmd, title: a.title, note: a.note },
      }),
  });

  // ── Hiring: requisitions + candidates ──────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_list_requisitions",
    title: "List Job Requisitions",
    description: "List hiring requisitions with their candidate counts.",
    inputSchema: {},
    risk: "read",
    handler: () => apiRequest("GET", "ems/requisitions"),
  });

  registerKamaanTool(server, {
    name: "kamaan_create_requisition",
    title: "Create Job Requisition",
    description:
      "Open a hiring requisition. Args: title (required); optional department, headcount (default 1), " +
      "status ('OPEN'|'ON_HOLD'|'CLOSED', default OPEN), hiringManagerUserId.",
    inputSchema: {
      title: z.string().min(1),
      department: z.string().optional(),
      headcount: z.number().int().positive().optional(),
      status: z.enum(["OPEN", "ON_HOLD", "CLOSED"]).optional(),
      hiringManagerUserId: z.string().optional(),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("POST", "ems/requisitions", {
        data: {
          title: a.title,
          department: a.department,
          headcount: a.headcount,
          status: a.status,
          hiringManagerUserId: a.hiringManagerUserId,
        },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_update_requisition",
    title: "Update Job Requisition",
    description: "Update a requisition. Args: id; optional title, department, headcount, status.",
    inputSchema: {
      id: z.string(),
      title: z.string().optional(),
      department: z.string().optional(),
      headcount: z.number().int().positive().optional(),
      status: z.enum(["OPEN", "ON_HOLD", "CLOSED"]).optional(),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("PATCH", `ems/requisitions/${a.id}`, {
        data: { title: a.title, department: a.department, headcount: a.headcount, status: a.status },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_list_candidates",
    title: "List Candidates",
    description:
      "List hiring candidates, optionally filtered by requisitionId. Each includes its requisition.",
    inputSchema: {
      requisitionId: z.string().optional().describe("Filter to one requisition"),
    },
    risk: "read",
    handler: (a) =>
      apiRequest("GET", "ems/candidates", {
        params: a.requisitionId ? { requisitionId: a.requisitionId } : {},
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_create_candidate",
    title: "Add Candidate",
    description:
      "Add a candidate to a requisition. Args: requisitionId, firstName, lastName, email; optional phone, " +
      "notes, stage ('APPLIED'|'SCREENING'|'INTERVIEW'|'OFFER'|'HIRED'|'REJECTED', default APPLIED).",
    inputSchema: {
      requisitionId: z.string(),
      firstName: z.string(),
      lastName: z.string(),
      email: z.string().email(),
      phone: z.string().optional(),
      notes: z.string().optional(),
      stage: z.enum(["APPLIED", "SCREENING", "INTERVIEW", "OFFER", "HIRED", "REJECTED"]).optional(),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("POST", "ems/candidates", {
        data: {
          requisitionId: a.requisitionId,
          firstName: a.firstName,
          lastName: a.lastName,
          email: a.email,
          phone: a.phone,
          notes: a.notes,
          stage: a.stage,
        },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_update_candidate",
    title: "Update Candidate / Move Stage",
    description:
      "Update a candidate or move them through the pipeline. Args: id; optional firstName, lastName, " +
      "email, phone, notes, stage ('APPLIED'|'SCREENING'|'INTERVIEW'|'OFFER'|'HIRED'|'REJECTED').",
    inputSchema: {
      id: z.string(),
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      email: z.string().email().optional(),
      phone: z.string().optional(),
      notes: z.string().optional(),
      stage: z.enum(["APPLIED", "SCREENING", "INTERVIEW", "OFFER", "HIRED", "REJECTED"]).optional(),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("PATCH", `ems/candidates/${a.id}`, {
        data: {
          firstName: a.firstName,
          lastName: a.lastName,
          email: a.email,
          phone: a.phone,
          notes: a.notes,
          stage: a.stage,
        },
      }),
  });

  // ── Monitoring (Employee Agent) ────────────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_list_agent_devices",
    title: "List Monitored Devices",
    description:
      "List the Employee Agent devices tracked for a user (machine, platform, app version, last seen). " +
      "Admin/Owner only. Args: userId.",
    inputSchema: { userId: z.string() },
    risk: "read",
    handler: (a) => apiRequest("GET", `ems/users/${a.userId}/agent-devices`),
  });

  registerKamaanTool(server, {
    name: "kamaan_get_agent_activity",
    title: "Get Employee Activity",
    description:
      "Get an employee's monitored activity (focus time per app, keystrokes, mouse, window stats) from " +
      "their Employee Agent. Admin/Owner only. Args: userId; optional from, to (ISO, default last 7 days).",
    inputSchema: {
      userId: z.string(),
      from: isoDate.optional(),
      to: isoDate.optional(),
    },
    risk: "read",
    handler: (a) =>
      apiRequest("GET", `ems/users/${a.userId}/agent-activity`, {
        params: { ...(a.from ? { from: a.from } : {}), ...(a.to ? { to: a.to } : {}) },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_list_agent_screenshots",
    title: "List Activity Screenshots (metadata)",
    description:
      "List screenshot metadata (id, capturedAt, dimensions) from a user's Employee Agent. Admin/Owner only. " +
      "Returns metadata only, not image bytes. Args: userId; optional from, to (ISO, default last 7 days).",
    inputSchema: {
      userId: z.string(),
      from: isoDate.optional(),
      to: isoDate.optional(),
    },
    risk: "read",
    handler: (a) =>
      apiRequest("GET", `ems/users/${a.userId}/agent-screenshots`, {
        params: { ...(a.from ? { from: a.from } : {}), ...(a.to ? { to: a.to } : {}) },
      }),
  });
}
