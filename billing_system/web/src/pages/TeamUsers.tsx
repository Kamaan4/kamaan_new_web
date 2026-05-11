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
import { teamsApi, usersApi } from "../utils/api";
import { useAuth } from "../context/AuthContext";

type TeamOption = { id: string; name: string };

export default function TeamUsers() {
  const { user } = useAuth();
  const isAdminOrOwner = user?.role === "ADMIN" || user?.role === "OWNER";

  const [teams, setTeams] = React.useState<TeamOption[]>([]);
  const [users, setUsers] = React.useState<any[]>([]);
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

  const loadData = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [teamsData, usersData] = await Promise.all([teamsApi.list(), usersApi.list()]);
      const teamOptions = (teamsData || []).map((t: any) => ({ id: t.id, name: t.name }));
      setTeams(teamOptions);
      setUsers(usersData || []);
      if (!teamId && teamOptions.length > 0) {
        setTeamId(teamOptions[0].id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load user section");
    } finally {
      setLoading(false);
    }
  }, [teamId]);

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
      });
      setSuccess("User created successfully");
      setName("");
      setEmail("");
      setPassword("");
      setRole("USER");
      setTeamRole("USER");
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
      <Typography variant="h4" sx={{ mb: 0.5, color: "#0f172a", fontWeight: 700 }}>
        Users
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
        Admin can create user credentials and assign the user directly to a team.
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

      <Paper variant="outlined" sx={{ p: 2, borderColor: "#e8eaed", mb: 2.5 }}>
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
              <InputLabel id="new-user-team-label">Team</InputLabel>
              <Select labelId="new-user-team-label" label="Team" value={teamId} onChange={(e) => setTeamId(String(e.target.value))}>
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
          <Box>
            <Button variant="contained" onClick={onCreate} disabled={saving || !email.trim() || !password.trim() || !teamId}>
              {saving ? "Creating..." : "Create User"}
            </Button>
          </Box>
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: 1.5, borderColor: "#e8eaed" }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
          Users Table
        </Typography>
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
                  <TableCell>Created By Admin</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id} hover>
                    <TableCell>{u.name || "—"}</TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>{u.displayId || "—"}</TableCell>
                    <TableCell>{u.role}</TableCell>
                    <TableCell>{(u.teams || []).map((t: any) => t.name).join(", ") || "—"}</TableCell>
                    <TableCell>{u.createdByAdmin?.name || u.createdByAdmin?.displayId || u.createdByAdmin?.email || "Self/Signup"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Paper>
    </Box>
  );
}

