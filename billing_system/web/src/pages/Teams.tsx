import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { teamsApi } from "../utils/api";
import { useAuth } from "../context/AuthContext";

type TeamUser = { id: string; displayId?: string; name?: string | null; email: string; role: string };
type Team = {
  id: string;
  name: string;
  description?: string | null;
  members: Array<{ id: string; role?: string; user: TeamUser }>;
};

export default function Teams() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [teamName, setTeamName] = useState("");
  const [teamDescription, setTeamDescription] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<TeamUser[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  const [addByIdInputs, setAddByIdInputs] = useState<Record<string, string>>({});
  const [addingMemberForTeamId, setAddingMemberForTeamId] = useState<string | null>(null);
  const [newRoleName, setNewRoleName] = useState("");
  const [customRoles, setCustomRoles] = useState<string[]>(() => {
    const raw = localStorage.getItem("team:customRoles");
    if (!raw) return ["Manager", "Developer", "Sales", "Designer"];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : ["Manager", "Developer", "Sales", "Designer"];
    } catch {
      return ["Manager", "Developer", "Sales", "Designer"];
    }
  });
  const [updatingRoleKey, setUpdatingRoleKey] = useState<string | null>(null);

  const isSuperadmin = user?.role === "OWNER";
  const isAdminOrOwner = user?.role === "OWNER" || user?.role === "ADMIN";

  const loadTeams = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await teamsApi.list();
      setTeams(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load teams");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeams();
  }, []);

  useEffect(() => {
    const run = async () => {
      const q = searchTerm.trim();
      if (!q) {
        setSearchResults([]);
        return;
      }
      try {
        const users = await teamsApi.searchUsers(q);
        setSearchResults(users);
      } catch {
        setSearchResults([]);
      }
    };
    const t = setTimeout(run, 250);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const selectedUsers = useMemo(
    () => searchResults.filter((u) => selectedUserIds.includes(u.id)),
    [searchResults, selectedUserIds]
  );
  useEffect(() => {
    localStorage.setItem("team:customRoles", JSON.stringify(customRoles));
  }, [customRoles]);
  const createTeam = async () => {
    try {
      if (!teamName.trim()) return;
      setCreating(true);
      await teamsApi.create({
        name: teamName.trim(),
        description: teamDescription.trim() || undefined,
        memberUserIds: selectedUserIds,
      });
      setTeamName("");
      setTeamDescription("");
      setSearchTerm("");
      setSearchResults([]);
      setSelectedUserIds([]);
      await loadTeams();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create team");
    } finally {
      setCreating(false);
    }
  };

  const addMemberById = async (teamId: string) => {
    const userId = (addByIdInputs[teamId] || "").trim();
    if (!userId) return;
    try {
      setAddingMemberForTeamId(teamId);
      const updated = await teamsApi.addMember(teamId, userId);
      setTeams((prev) => prev.map((t) => (t.id === teamId ? updated : t)));
      setAddByIdInputs((prev) => ({ ...prev, [teamId]: "" }));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to add member");
    } finally {
      setAddingMemberForTeamId(null);
    }
  };

  const addCustomRole = () => {
    const clean = newRoleName.trim();
    if (!clean) return;
    setCustomRoles((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setNewRoleName("");
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 0.5, color: "#0f172a", fontWeight: 700 }}>
        Team
      </Typography>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }} sx={{ mb: 2.5 }}>
        <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
          Create teams and add people by search or USER ID. To add <strong>new logins</strong> (email/password for the
          desktop agent), use User accounts.
        </Typography>
        {isAdminOrOwner && (
          <Button variant="contained" component={RouterLink} to="/app/team/users" sx={{ flexShrink: 0 }}>
            User accounts
          </Button>
        )}
      </Stack>

      {error ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      ) : null}

      <Paper variant="outlined" sx={{ p: 2, borderColor: "#e8eaed", mb: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
          Create team
        </Typography>
        {!isSuperadmin ? (
          <Alert severity="info">Only Superadmin (Owner) can create a team.</Alert>
        ) : (
          <Stack spacing={1.5}>
            <TextField label="Team name" value={teamName} onChange={(e) => setTeamName(e.target.value)} size="small" />
            <TextField label="Description (optional)" value={teamDescription} onChange={(e) => setTeamDescription(e.target.value)} size="small" />
            <TextField
              label="Search people (name, email, or USER ID)"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              size="small"
            />
            {searchResults.length > 0 ? (
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                {searchResults.map((u) => {
                  const selected = selectedUserIds.includes(u.id);
                  return (
                    <Chip
                      key={u.id}
                      label={`${u.name || "User"} (${u.email})${u.displayId ? ` • ${u.displayId}` : ""}`}
                      onClick={() =>
                        setSelectedUserIds((prev) =>
                          selected ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                        )
                      }
                      color={selected ? "primary" : "default"}
                      variant={selected ? "filled" : "outlined"}
                    />
                  );
                })}
              </Box>
            ) : null}
            {selectedUsers.length > 0 ? (
              <Typography variant="caption" color="text.secondary">
                Selected users: {selectedUsers.map((u) => `${u.name || u.email}${u.displayId ? ` (${u.displayId})` : ""}`).join(", ")}
              </Typography>
            ) : null}
            <Box>
              <Button variant="contained" onClick={createTeam} disabled={creating || !teamName.trim()}>
                {creating ? "Creating..." : "Create team"}
              </Button>
            </Box>
          </Stack>
        )}
      </Paper>

      <Stack spacing={2}>
        {teams.map((team) => (
          <Paper key={team.id} variant="outlined" sx={{ p: 2, borderColor: "#e8eaed" }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {team.name}
            </Typography>
            {team.description ? (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
                {team.description}
              </Typography>
            ) : null}

            <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
              Members
            </Typography>
            {team.members.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
                No members yet
              </Typography>
            ) : (
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0,1fr))" }, gap: 1, mb: 1.25 }}>
                {team.members.map((m) => {
                  const key = `${team.id}:${m.user.id}`;
                  const currentRole = m.role || m.user.role || "USER";
                  return (
                    <Paper key={m.id} variant="outlined" sx={{ p: 1.25, borderColor: "#e8eaed", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                          {m.user.name || "User"}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                          {m.user.email}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                          {m.user.displayId || m.user.id}
                        </Typography>
                      </Box>
                      <FormControl size="small" sx={{ minWidth: 140 }}>
                        <InputLabel id={`member-role-${m.id}`}>Role</InputLabel>
                        <Select
                          labelId={`member-role-${m.id}`}
                          value={currentRole}
                          label="Role"
                          disabled={!isSuperadmin || updatingRoleKey === key}
                          onChange={async (e) => {
                            const nextRole = String(e.target.value || "").trim();
                            if (!nextRole) return;
                            try {
                              setUpdatingRoleKey(key);
                              const updated = await teamsApi.updateMemberRole(team.id, m.user.id, nextRole);
                              setTeams((prev) => prev.map((t) => (t.id === team.id ? updated : t)));
                            } catch (err: unknown) {
                              setError(err instanceof Error ? err.message : "Failed to update member role");
                            } finally {
                              setUpdatingRoleKey(null);
                            }
                          }}
                        >
                          {customRoles.map((r) => (
                            <MenuItem key={r} value={r}>
                              {r}
                            </MenuItem>
                          ))}
                          {!customRoles.includes("OWNER") ? <MenuItem value="OWNER">OWNER</MenuItem> : null}
                          {!customRoles.includes("ADMIN") ? <MenuItem value="ADMIN">ADMIN</MenuItem> : null}
                          {!customRoles.includes("USER") ? <MenuItem value="USER">USER</MenuItem> : null}
                        </Select>
                      </FormControl>
                    </Paper>
                  );
                })}
              </Box>
            )}

            {isSuperadmin ? (
              <Box sx={{ display: "flex", gap: 1 }}>
                <TextField
                  size="small"
                  label="Add by USER ID"
                  value={addByIdInputs[team.id] || ""}
                  onChange={(e) => setAddByIdInputs((prev) => ({ ...prev, [team.id]: e.target.value }))}
                />
                <Button
                  variant="outlined"
                  onClick={() => addMemberById(team.id)}
                  disabled={addingMemberForTeamId === team.id}
                >
                  Add member
                </Button>
              </Box>
            ) : null}
          </Paper>
        ))}
        {teams.length === 0 ? (
          <Paper variant="outlined" sx={{ p: 2, borderColor: "#e8eaed" }}>
            <Typography variant="body2" color="text.secondary">
              No teams created yet.
            </Typography>
          </Paper>
        ) : null}
      </Stack>

      <Paper variant="outlined" sx={{ mt: 2, p: 2, borderColor: "#e8eaed" }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
          Create Role
        </Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <TextField
            fullWidth
            size="small"
            label="Role name"
            value={newRoleName}
            onChange={(e) => setNewRoleName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomRole();
              }
            }}
          />
          <Button variant="contained" onClick={addCustomRole} disabled={!newRoleName.trim()}>
            Add role
          </Button>
        </Stack>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 1.25 }}>
          {customRoles.map((r) => (
            <Chip key={r} label={r} onDelete={() => setCustomRoles((prev) => prev.filter((x) => x !== r))} />
          ))}
        </Box>
      </Paper>
    </Box>
  );
}

