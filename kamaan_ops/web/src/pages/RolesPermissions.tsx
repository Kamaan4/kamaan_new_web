import React from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  FormGroup,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { Security, ShareOutlined } from "@mui/icons-material";
import { companyRolesApi } from "../utils/api";
import { useAuth } from "../context/AuthContext";
import ShareSpaceDialog, { type ShareSpaceDialogTarget } from "../components/ShareSpaceDialog";
import { loadSpaceSharing, loadSpacesForPermissionsUi } from "../utils/homeSpaceSharing";

type CatalogEntry = { key: string; label: string; group: string };
type RoleRow = {
  id: string;
  name: string;
  description: string | null;
  permissionKeys: string[];
  userCount: number;
};

export default function RolesPermissions() {
  const { user, hasPermission, refreshSession } = useAuth();
  const isAdminOrOwner = user?.role === "ADMIN" || user?.role === "OWNER";
  const canManage = isAdminOrOwner && hasPermission("admin.roles");

  const [catalog, setCatalog] = React.useState<CatalogEntry[]>([]);
  const [roles, setRoles] = React.useState<RoleRow[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<RoleRow | null>(null);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [selectedKeys, setSelectedKeys] = React.useState<Record<string, boolean>>({});
  const [saving, setSaving] = React.useState(false);
  const [shareTarget, setShareTarget] = React.useState<ShareSpaceDialogTarget | null>(null);
  const [spaceRows, setSpaceRows] = React.useState(() => loadSpacesForPermissionsUi());

  React.useEffect(() => {
    if (!canManage) return;
    const refresh = () => setSpaceRows(loadSpacesForPermissionsUi());
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [canManage]);

  const load = React.useCallback(async () => {
    if (!canManage) return;
    try {
      setLoading(true);
      setError(null);
      const [c, r] = await Promise.all([companyRolesApi.catalog(), companyRolesApi.list()]);
      setCatalog(c);
      setRoles(r as RoleRow[]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load roles");
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  React.useEffect(() => {
    load();
  }, [load]);

  const groupedCatalog = React.useMemo(() => {
    const m = new Map<string, CatalogEntry[]>();
    for (const row of catalog) {
      const g = row.group || "Other";
      if (!m.has(g)) m.set(g, []);
      m.get(g)!.push(row);
    }
    return Array.from(m.entries());
  }, [catalog]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    const init: Record<string, boolean> = {};
    catalog.forEach((c) => {
      init[c.key] = false;
    });
    setSelectedKeys(init);
    setDialogOpen(true);
  };

  const openEdit = (row: RoleRow) => {
    setEditing(row);
    setName(row.name);
    setDescription(row.description ?? "");
    const init: Record<string, boolean> = {};
    catalog.forEach((c) => {
      init[c.key] = row.permissionKeys.includes(c.key);
    });
    setSelectedKeys(init);
    setDialogOpen(true);
  };

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const saveRole = async () => {
    if (!name.trim()) return;
    try {
      setSaving(true);
      setError(null);
      const permissionKeys = Object.entries(selectedKeys)
        .filter(([, v]) => v)
        .map(([k]) => k);
      if (editing) {
        await companyRolesApi.update(editing.id, { name: name.trim(), description: description.trim() || null, permissionKeys });
      } else {
        await companyRolesApi.create({ name: name.trim(), description: description.trim() || undefined, permissionKeys });
      }
      setDialogOpen(false);
      await load();
      await refreshSession();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const removeRole = async (row: RoleRow) => {
    if (!window.confirm(`Delete role “${row.name}”?`)) return;
    try {
      setError(null);
      await companyRolesApi.delete(row.id);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Delete failed");
    }
  };

  const BASE_EMPLOYEE = ["tasks.view", "tasks.kanban", "tasks.chat", "projects.view", "ems.view"];
  const PRESET_ROLES: { name: string; description: string; keys: string[] }[] = [
    { name: "Designer", description: "Design — own tasks, projects, chat, schedule.", keys: BASE_EMPLOYEE },
    { name: "Developer", description: "Development — own tasks, projects, chat, schedule.", keys: BASE_EMPLOYEE },
    { name: "Marketer", description: "Marketing — employee base plus the Marketing section.", keys: [...BASE_EMPLOYEE, "marketing.view", "marketing.manage"] },
    { name: "Manager", description: "Team oversight — Departments, allocation, requests, marketing, team scheduling. No clients or billing.", keys: [...BASE_EMPLOYEE, "projects.manage", "departments.view", "tasks.assign", "requests.triage", "ems.manage", "marketing.view", "marketing.manage"] },
  ];
  const [seeding, setSeeding] = React.useState(false);
  const seedPresets = async () => {
    setSeeding(true);
    setError(null);
    try {
      const existing = new Set(roles.map((r) => r.name.toLowerCase()));
      for (const p of PRESET_ROLES) {
        if (existing.has(p.name.toLowerCase())) continue;
        await companyRolesApi.create({ name: p.name, description: p.description, permissionKeys: p.keys });
      }
      await load();
      await refreshSession();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to add preset roles");
    } finally {
      setSeeding(false);
    }
  };

  if (!isAdminOrOwner) {
    return <Alert severity="info">Only company Admin or Owner can open this page.</Alert>;
  }

  if (!hasPermission("admin.roles")) {
    return <Alert severity="warning">You do not have permission to manage roles. Ask an administrator to grant “Manage roles & permissions”.</Alert>;
  }

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
        <Security color="primary" />
        <Typography variant="h4" sx={{ fontWeight: 800, color: "text.primary" }}>
          Roles & access
        </Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Create roles, tick what each role may do, then assign a role to USER accounts on the Users page. Owner and Admin accounts always have full access.
      </Typography>

      {error ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      ) : null}

      <Box sx={{ mb: 2, display: "flex", gap: 1 }}>
        <Button variant="contained" onClick={openCreate}>
          New role
        </Button>
        <Button variant="outlined" onClick={seedPresets} disabled={seeding}>
          {seeding ? "Adding…" : "Add preset roles (Designer / Developer / Marketer / Manager)"}
        </Button>
      </Box>

      <Paper variant="outlined" sx={{ borderColor: "divider" }}>
        {loading ? (
          <Box sx={{ p: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Loading…
            </Typography>
          </Box>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Permissions</TableCell>
                <TableCell align="right">Users</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {roles.map((r) => (
                <TableRow key={r.id} hover>
                  <TableCell sx={{ fontWeight: 600 }}>{r.name}</TableCell>
                  <TableCell sx={{ maxWidth: 480 }}>
                    <Typography variant="caption" color="text.secondary">
                      {r.permissionKeys.length ? r.permissionKeys.join(" · ") : "—"}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">{r.userCount}</TableCell>
                  <TableCell align="right">
                    <Button size="small" onClick={() => openEdit(r)}>
                      Edit
                    </Button>
                    <Button size="small" color="error" onClick={() => removeRole(r)} disabled={r.userCount > 0}>
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Paper>

      <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 4, mb: 1 }}>
        <ShareOutlined color="primary" />
        <Typography variant="h5" sx={{ fontWeight: 800, color: "text.primary" }}>
          Space sharing
        </Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Control which user accounts can access each Home space. Admins see accounts they created under Team → Users; owners see all user accounts.
        Workspace-wide roles above still apply when workspace sharing is on.
      </Typography>

      <Paper variant="outlined" sx={{ borderColor: "divider", mb: 3 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Space</TableCell>
              <TableCell>Workspace</TableCell>
              <TableCell align="right">People with access</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {spaceRows.map((sp) => {
              const cfg = loadSpaceSharing(sp.id);
              const peopleCount = Object.values(cfg.users).filter((u) => u.enabled).length;
              return (
                <TableRow key={sp.id} hover>
                  <TableCell sx={{ fontWeight: 600 }}>{sp.name}</TableCell>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {cfg.workspaceEnabled ? "On" : "Off"}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">{peopleCount}</TableCell>
                  <TableCell align="right">
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => setShareTarget({ spaceId: sp.id, spaceName: sp.name })}
                      sx={{ textTransform: "none", fontWeight: 600 }}
                    >
                      Sharing &amp; permissions
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Paper>

      <ShareSpaceDialog open={Boolean(shareTarget)} target={shareTarget} onClose={() => setShareTarget(null)} />

      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? "Edit role" : "New role"}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <TextField label="Role name" value={name} onChange={(e) => setName(e.target.value)} fullWidth size="small" />
            <TextField
              label="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              fullWidth
              size="small"
              multiline
              minRows={2}
            />
            <Typography variant="subtitle2" fontWeight={700}>
              Permissions
            </Typography>
            {groupedCatalog.map(([group, rows]) => (
              <Box key={group}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, letterSpacing: "0.06em" }}>
                  {group.toUpperCase()}
                </Typography>
                <FormGroup sx={{ pl: 0.5 }}>
                  {rows.map((row: CatalogEntry) => (
                    <FormControlLabel
                      key={row.key}
                      control={<Checkbox checked={Boolean(selectedKeys[row.key])} onChange={() => toggleKey(row.key)} size="small" />}
                      label={<Typography variant="body2">{row.label}</Typography>}
                    />
                  ))}
                </FormGroup>
                <Divider sx={{ my: 1 }} />
              </Box>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="contained" onClick={saveRole} disabled={saving || !name.trim()}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
