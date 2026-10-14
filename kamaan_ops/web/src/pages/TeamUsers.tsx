import React from "react";
import {
  Alert,
  Box,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { teamsApi, usersApi, companyRolesApi } from "../utils/api";
import { useAuth } from "../context/AuthContext";

type TeamOption = { id: string; name: string };

type CustomRoleOpt = { id: string; name: string };

export default function TeamUsers() {
  const { user, refreshSession } = useAuth();
  const isAdminOrOwner = user?.role === "ADMIN" || user?.role === "OWNER";

  const [teams, setTeams] = React.useState<TeamOption[]>([]);
  const [users, setUsers] = React.useState<any[]>([]);
  const [customRoles, setCustomRoles] = React.useState<CustomRoleOpt[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [role, setRole] = React.useState("USER");
  const [teamId, setTeamId] = React.useState("");
  const [teamRole, setTeamRole] = React.useState("USER");
  const [accessRoleId, setAccessRoleId] = React.useState("");

  const loadData = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const teamsData = await teamsApi.list();
      const usersData = await usersApi.list();
      let rolesList: CustomRoleOpt[] = [];
      if (isAdminOrOwner) {
        try {
          const rolesData = await companyRolesApi.list();
          rolesList = (rolesData || []).map((r: any) => ({ id: r.id, name: r.name }));
        } catch (re: unknown) {
          const msg = re instanceof Error ? re.message : "Could not load access roles";
          setError((prev) => (prev ? `${prev} ${msg}` : msg));
        }
      }
      const teamOptions = (teamsData || []).map((t: any) => ({ id: t.id, name: t.name }));
      setTeams(teamOptions);
      setUsers(usersData || []);
      setCustomRoles(rolesList);
      if (!teamId && teamOptions.length > 0) {
        setTeamId(teamOptions[0].id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load user section");
    } finally {
      setLoading(false);
    }
  }, [teamId, isAdminOrOwner]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const onCreate = async () => {
    try {
      if (!email.trim() || !password.trim() || !teamId) return;
      setSaving(true);
      setError(null);
      setSuccess(null);
      await usersApi.create({
        name: name.trim() || undefined,
        email: email.trim(),
        password,
        role,
        teamId,
        teamRole,
        companyCustomRoleId: role === "USER" && accessRoleId ? accessRoleId : undefined,
      });
      setSuccess("User created successfully");
      setName("");
      setEmail("");
      setPassword("");
      setRole("USER");
      setTeamRole("USER");
      setAccessRoleId("");
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create user");
    } finally {
      setSaving(false);
    }
  };

  if (!isAdminOrOwner) {
    return <Alert severity="info">Only Admin/Superadmin can manage users.</Alert>;
  }

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 0.5, color: "text.primary", fontWeight: 700 }}>
        Users
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
        Admin can create user credentials and assign the user directly to a team.{" "}
        <strong>Access role</strong> (your custom roles) can only be set for accounts whose <strong>System role</strong>{" "}
        is <strong>USER</strong> — not for ADMIN/OWNER rows.
      </Typography>

      {error ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      ) : null}
      {success ? (
        <Alert severity="success" sx={{ mb: 2 }}>
          {success}
        </Alert>
      ) : null}

      <Paper variant="outlined" sx={{ p: 2, borderColor: "divider", mb: 2.5 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.25 }}>
          Create New User
        </Typography>
        <Stack spacing={1.25}>
          <TextField size="small" label="Name (optional)" value={name} onChange={(e) => setName(e.target.value)} />
          <TextField size="small" label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextField
            size="small"
            type="password"
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            helperText="Minimum 6 characters"
          />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            <FormControl size="small" fullWidth>
              <InputLabel id="new-user-role-label">User Role</InputLabel>
              <Select labelId="new-user-role-label" label="User Role" value={role} onChange={(e) => setRole(String(e.target.value))}>
                <MenuItem value="USER">USER</MenuItem>
                <MenuItem value="ADMIN">ADMIN</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel id="new-user-team-label">Department</InputLabel>
              <Select labelId="new-user-team-label" label="Department" value={teamId} onChange={(e) => setTeamId(String(e.target.value))}>
                {teams.map((t) => (
                  <MenuItem key={t.id} value={t.id}>
                    {t.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel id="new-user-team-role-label">Team Role</InputLabel>
              <Select labelId="new-user-team-role-label" label="Team Role" value={teamRole} onChange={(e) => setTeamRole(String(e.target.value))}>
                <MenuItem value="USER">USER</MenuItem>
                <MenuItem value="Developer">Developer</MenuItem>
                <MenuItem value="Manager">Manager</MenuItem>
                <MenuItem value="Sales">Sales</MenuItem>
                <MenuItem value="Designer">Designer</MenuItem>
              </Select>
            </FormControl>
          </Stack>
          {role === "USER" ? (
            <FormControl size="small" fullWidth>
              <InputLabel id="new-user-access-role-label">Access role</InputLabel>
              <Select
                labelId="new-user-access-role-label"
                label="Access role"
                value={accessRoleId}
                onChange={(e) => setAccessRoleId(String(e.target.value))}
              >
                <MenuItem value="">Default employee access</MenuItem>
                {customRoles.map((r) => (
                  <MenuItem key={r.id} value={r.id}>
                    {r.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          ) : null}
          <Box>
            <Button variant="contained" onClick={onCreate} disabled={saving || !email.trim() || !password.trim() || !teamId}>
              {saving ? "Creating..." : "Create User"}
            </Button>
          </Box>
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: 1.5, borderColor: "divider" }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
          Users Table
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1 }}>
          Don&apos;t see your roles in the list? Create them under <strong>Roles & access</strong>, then click{" "}
          <strong>Refresh</strong> here. If the menu won&apos;t open, try the refresh button after saving a new role.
        </Typography>
        <Button size="small" variant="outlined" sx={{ mb: 1 }} onClick={() => void loadData()} disabled={loading}>
          Refresh
        </Button>
        {loading ? (
          <Typography variant="body2" color="text.secondary">
            Loading...
          </Typography>
        ) : (
          <Box sx={{ overflowX: "auto" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Display ID</TableCell>
                  <TableCell>System Role</TableCell>
                  <TableCell>Team</TableCell>
                  <TableCell>Access role</TableCell>
                  <TableCell>Created By Admin</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {users.map((u) => {
                  const systemRole = String(u.role ?? "").toUpperCase();
                  const isUserAccount = systemRole === "USER";
                  const roleIds = new Set(customRoles.map((r) => r.id));
                  const rawAssigned = u.companyCustomRoleId as string | null | undefined;
                  const selectValue = rawAssigned || "";
                  return (
                  <TableRow key={u.id} hover>
                    <TableCell>{u.name || "—"}</TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>{u.displayId || "—"}</TableCell>
                    <TableCell>{u.role}</TableCell>
                    <TableCell>{(u.teams || []).map((t: any) => t.name).join(", ") || "—"}</TableCell>
                    <TableCell sx={{ minWidth: 200 }} onClick={(e) => e.stopPropagation()}>
                      {isUserAccount ? (
                        <Select
                          size="small"
                          fullWidth
                          displayEmpty
                          value={selectValue}
                          onClick={(e) => e.stopPropagation()}
                          onMouseDown={(e) => e.stopPropagation()}
                          MenuProps={{
                            disablePortal: false,
                            PaperProps: { sx: { maxHeight: 360, zIndex: (theme) => theme.zIndex.modal } },
                          }}
                          onChange={async (e) => {
                            const v = String(e.target.value);
                            try {
                              setError(null);
                              await usersApi.patch(u.id, { companyCustomRoleId: v === "" ? null : v });
                              await loadData();
                              if (u.id === user?.id) await refreshSession();
                            } catch (err: unknown) {
                              setError(err instanceof Error ? err.message : "Failed to update role");
                            }
                          }}
                        >
                          <MenuItem value="">Default access (legacy permissions)</MenuItem>
                          {rawAssigned && !roleIds.has(rawAssigned) ? (
                            <MenuItem value={rawAssigned} disabled>
                              Unknown role (deleted?) — pick again
                            </MenuItem>
                          ) : null}
                          {customRoles.map((r) => (
                            <MenuItem key={r.id} value={r.id}>
                              {r.name}
                            </MenuItem>
                          ))}
                        </Select>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          Only for USER system role
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{u.createdByAdmin?.name || u.createdByAdmin?.displayId || u.createdByAdmin?.email || "Self/Signup"}</TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Box>
        )}
      </Paper>
    </Box>
  );
}

