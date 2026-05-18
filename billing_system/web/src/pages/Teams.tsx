import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  InputAdornment,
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
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import {
  ExpandMore,
  FileDownload,
  PersonAdd,
  Search as SearchIcon,
  ViewList,
  ViewModule,
} from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { teamsApi, usersApi } from "../utils/api";
import { useAuth } from "../context/AuthContext";

type TeamUser = { id: string; displayId?: string; name?: string | null; email: string; role: string };
type Team = {
  id: string;
  name: string;
  description?: string | null;
  members: Array<{ id: string; role?: string; user: TeamUser }>;
};

type PersonRow = {
  id: string;
  displayId: string;
  name: string | null;
  email: string;
  role?: string;
  teams?: Array<{ id: string; name: string; memberRole?: string }>;
  companyCustomRole?: { name: string } | null;
};

const AVATAR_HUES = [
  "#6B4423",
  "#5B4FCF",
  "#C41E3A",
  "#0D9488",
  "#EA580C",
  "#2563EB",
  "#DB2777",
  "#65A30D",
  "#7C3AED",
  "#0E7490",
  "#B45309",
];

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function avatarColorForId(id: string): string {
  return AVATAR_HUES[hashString(id) % AVATAR_HUES.length];
}

function initialsFrom(name: string | null | undefined, email: string): string {
  const n = (name || "").trim();
  if (n.length >= 2) {
    const parts = n.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return n.slice(0, 2).toUpperCase();
  }
  const local = (email || "U").split("@")[0] || "U";
  return local.slice(0, 2).toUpperCase();
}

function downloadCsv(filename: string, rows: Record<string, string | number | undefined>[]) {
  if (rows.length === 0) return;
  const keys = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [keys.join(","), ...rows.map((r) => keys.map((k) => esc(r[k])).join(","))];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Teams() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [people, setPeople] = useState<PersonRow[]>([]);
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

  /** People toolbar */
  const [peopleSearch, setPeopleSearch] = useState("");
  const [filterTeamId, setFilterTeamId] = useState<string>("all");
  const [filterRole, setFilterRole] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"name" | "email" | "role">("name");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const isSuperadmin = user?.role === "OWNER";
  const isAdminOrOwner = user?.role === "OWNER" || user?.role === "ADMIN";

  const loadTeams = async () => {
    try {
      const res = await teamsApi.list();
      setTeams(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load teams");
    }
  };

  const loadPeople = useCallback(async () => {
    try {
      if (isAdminOrOwner) {
        const list = await usersApi.list();
        const rows: PersonRow[] = (list || []).map((u: any) => ({
          id: u.id,
          displayId: u.displayId || "",
          name: u.name,
          email: u.email,
          role: u.role,
          teams: u.teams,
          companyCustomRole: u.companyCustomRole,
        }));
        setPeople(rows);
      } else {
        const colleagues = await usersApi.colleagues();
        setPeople(
          (colleagues || []).map((c) => ({
            id: c.id,
            displayId: c.displayId,
            name: c.name,
            email: c.email,
          }))
        );
      }
    } catch {
      setPeople([]);
    }
  }, [isAdminOrOwner]);

  const loadAll = async () => {
    try {
      setLoading(true);
      setError(null);
      await Promise.all([loadTeams(), loadPeople()]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [loadPeople]);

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

  const roleOptions = useMemo(() => {
    const s = new Set<string>();
    people.forEach((p) => {
      if (p.role) s.add(p.role);
    });
    ["OWNER", "ADMIN", "USER"].forEach((r) => s.add(r));
    return Array.from(s).sort();
  }, [people]);

  const filteredPeople = useMemo(() => {
    let list = [...people];
    const q = peopleSearch.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          (p.name || "").toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          (p.displayId || "").toLowerCase().includes(q)
      );
    }
    if (filterTeamId !== "all") {
      list = list.filter((p) => (p.teams || []).some((t) => t.id === filterTeamId));
    }
    if (filterRole !== "all") {
      list = list.filter((p) => (p.role || "USER") === filterRole);
    }
    if (filterStatus !== "all" && user?.id) {
      if (filterStatus === "active") list = list.filter((p) => p.id === user.id);
      else list = list.filter((p) => p.id !== user.id);
    }
    list.sort((a, b) => {
      if (sortBy === "email") return (a.email || "").localeCompare(b.email || "");
      if (sortBy === "role") return (a.role || "").localeCompare(b.role || "");
      return (a.name || a.email).localeCompare(b.name || b.email);
    });
    return list;
  }, [people, peopleSearch, filterTeamId, filterRole, filterStatus, sortBy, user?.id]);

  const onExport = () => {
    downloadCsv(
      "people-export.csv",
      filteredPeople.map((p) => ({
        name: p.name || "",
        email: p.email,
        userId: p.displayId || p.id,
        systemRole: p.role || "",
        teams: (p.teams || []).map((t) => t.name).join("; "),
        accessRole: p.companyCustomRole?.name || "",
      }))
    );
  };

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
      await loadAll();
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
      await loadPeople();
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
      {error ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      ) : null}

      {/* —— All people (reference-style dark roster) —— */}
      <Box
        sx={{
          bgcolor: "#0c0c0e",
          color: "rgba(255,255,255,0.92)",
          borderRadius: 2,
          border: "1px solid rgba(255,255,255,0.08)",
          overflow: "hidden",
          mb: 3,
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          alignItems={{ md: "center" }}
          justifyContent="space-between"
          spacing={2}
          sx={{ px: { xs: 2, sm: 3 }, py: 2.5 }}
        >
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: "-0.02em" }}>
            All people
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button
              variant="outlined"
              startIcon={<FileDownload />}
              onClick={onExport}
              disabled={filteredPeople.length === 0}
              sx={{
                borderColor: "rgba(255,255,255,0.28)",
                color: "#fff",
                "&:hover": { borderColor: "rgba(255,255,255,0.5)", bgcolor: "rgba(255,255,255,0.04)" },
              }}
            >
              Export
            </Button>
            {isAdminOrOwner ? (
              <Button
                variant="contained"
                component={RouterLink}
                to="/app/team/users"
                startIcon={<PersonAdd />}
                sx={{ bgcolor: "#fff", color: "#0c0c0e", "&:hover": { bgcolor: "#e8e8ea" } }}
              >
                Invite
              </Button>
            ) : null}
          </Stack>
        </Stack>

        <Stack
          direction={{ xs: "column", lg: "row" }}
          spacing={1.5}
          alignItems={{ lg: "center" }}
          sx={{
            px: { xs: 2, sm: 3 },
            pb: 2,
            flexWrap: "wrap",
            gap: 1,
          }}
        >
          {isAdminOrOwner ? (
            <>
              <FormControl size="small" sx={{ minWidth: 120 }}>
                <InputLabel id="flt-status" sx={{ color: "rgba(255,255,255,0.65)" }}>
                  Status
                </InputLabel>
                <Select
                  labelId="flt-status"
                  label="Status"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(String(e.target.value))}
                  sx={{
                    color: "#fff",
                    "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(255,255,255,0.2)" },
                  }}
                >
                  <MenuItem value="all">All</MenuItem>
                  <MenuItem value="active">You (demo)</MenuItem>
                  <MenuItem value="others">Others (demo)</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 140 }}>
                <InputLabel id="flt-team" sx={{ color: "rgba(255,255,255,0.65)" }}>
                  Team
                </InputLabel>
                <Select
                  labelId="flt-team"
                  label="Team"
                  value={filterTeamId}
                  onChange={(e) => setFilterTeamId(String(e.target.value))}
                  sx={{
                    color: "#fff",
                    "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(255,255,255,0.2)" },
                  }}
                >
                  <MenuItem value="all">All teams</MenuItem>
                  {teams.map((t) => (
                    <MenuItem key={t.id} value={t.id}>
                      {t.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel id="flt-account" sx={{ color: "rgba(255,255,255,0.65)" }}>
                  Account type
                </InputLabel>
                <Select
                  labelId="flt-account"
                  label="Account type"
                  value={filterRole}
                  onChange={(e) => setFilterRole(String(e.target.value))}
                  sx={{
                    color: "#fff",
                    "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(255,255,255,0.2)" },
                  }}
                >
                  <MenuItem value="all">All</MenuItem>
                  {roleOptions.map((r) => (
                    <MenuItem key={r} value={r}>
                      {r}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 130 }}>
                <InputLabel id="flt-sort" sx={{ color: "rgba(255,255,255,0.65)" }}>
                  Sort
                </InputLabel>
                <Select
                  labelId="flt-sort"
                  label="Sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "name" | "email" | "role")}
                  sx={{
                    color: "#fff",
                    "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(255,255,255,0.2)" },
                  }}
                >
                  <MenuItem value="name">Name</MenuItem>
                  <MenuItem value="email">Email</MenuItem>
                  <MenuItem value="role">Role</MenuItem>
                </Select>
              </FormControl>
            </>
          ) : (
            <FormControl size="small" sx={{ minWidth: 130 }}>
              <InputLabel id="flt-sort2" sx={{ color: "rgba(255,255,255,0.65)" }}>
                Sort
              </InputLabel>
              <Select
                labelId="flt-sort2"
                label="Sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "name" | "email" | "role")}
                sx={{
                  color: "#fff",
                  "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(255,255,255,0.2)" },
                }}
              >
                <MenuItem value="name">Name</MenuItem>
                <MenuItem value="email">Email</MenuItem>
              </Select>
            </FormControl>
          )}

          <TextField
            size="small"
            placeholder="Search"
            value={peopleSearch}
            onChange={(e) => setPeopleSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: "rgba(255,255,255,0.45)" }} />
                </InputAdornment>
              ),
            }}
            sx={{
              minWidth: { xs: "100%", sm: 220 },
              maxWidth: 320,
              "& .MuiOutlinedInput-root": {
                color: "#fff",
                "& fieldset": { borderColor: "rgba(255,255,255,0.2)" },
              },
            }}
          />

          <Box sx={{ ml: { lg: "auto" } }}>
            <ToggleButtonGroup
              size="small"
              value={viewMode}
              exclusive
              onChange={(_, v) => v && setViewMode(v)}
              sx={{
                "& .MuiToggleButton-root": {
                  color: "rgba(255,255,255,0.6)",
                  borderColor: "rgba(255,255,255,0.2)",
                  "&.Mui-selected": { bgcolor: "rgba(255,255,255,0.12)", color: "#fff" },
                },
              }}
            >
              <ToggleButton value="grid" aria-label="grid">
                <ViewModule fontSize="small" />
              </ToggleButton>
              <ToggleButton value="list" aria-label="list">
                <ViewList fontSize="small" />
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>
        </Stack>

        <Box sx={{ px: { xs: 2, sm: 3 }, pb: 3 }}>
          {viewMode === "grid" ? (
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "repeat(2, minmax(0,1fr))",
                  sm: "repeat(3, minmax(0,1fr))",
                  md: "repeat(4, minmax(0,1fr))",
                  lg: "repeat(5, minmax(0,1fr))",
                  xl: "repeat(6, minmax(0,1fr))",
                },
                gap: 1.5,
              }}
            >
              {filteredPeople.map((p) => {
                const bg = avatarColorForId(p.id);
                const ini = initialsFrom(p.name, p.email);
                const isYou = user?.id === p.id;
                const subtitle = isAdminOrOwner
                  ? [p.role, (p.teams || []).map((t) => t.name).slice(0, 2).join(", ")].filter(Boolean).join(" · ") ||
                    p.email
                  : p.email;
                return (
                  <Paper
                    key={p.id}
                    elevation={0}
                    sx={{
                      bgcolor: "#141416",
                      borderRadius: 2,
                      overflow: "hidden",
                      border: "1px solid rgba(255,255,255,0.06)",
                    }}
                  >
                    <Box
                      sx={{
                        aspectRatio: "1",
                        maxHeight: 140,
                        bgcolor: bg,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 800,
                        fontSize: "clamp(1.5rem, 3vw, 2.25rem)",
                        color: "#fff",
                        letterSpacing: "-0.04em",
                      }}
                    >
                      {ini}
                    </Box>
                    <Box sx={{ p: 1.25 }}>
                      <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mb: 0.25 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: "#fff", flex: 1 }} noWrap>
                          {p.name || p.email.split("@")[0]}
                        </Typography>
                        <Box
                          component="span"
                          sx={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            flexShrink: 0,
                            bgcolor: isYou ? "#22c55e" : "transparent",
                            border: isYou ? "none" : "1px solid rgba(255,255,255,0.35)",
                          }}
                          title={isYou ? "You" : ""}
                        />
                      </Stack>
                      <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.45)", display: "block" }} noWrap>
                        {subtitle}
                      </Typography>
                    </Box>
                  </Paper>
                );
              })}
            </Box>
          ) : (
            <Paper elevation={0} sx={{ bgcolor: "#141416", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 2 }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ color: "rgba(255,255,255,0.5)", borderColor: "rgba(255,255,255,0.08)" }}>Name</TableCell>
                    <TableCell sx={{ color: "rgba(255,255,255,0.5)", borderColor: "rgba(255,255,255,0.08)" }}>Email</TableCell>
                    {isAdminOrOwner ? (
                      <TableCell sx={{ color: "rgba(255,255,255,0.5)", borderColor: "rgba(255,255,255,0.08)" }}>Role</TableCell>
                    ) : null}
                    {isAdminOrOwner ? (
                      <TableCell sx={{ color: "rgba(255,255,255,0.5)", borderColor: "rgba(255,255,255,0.08)" }}>Teams</TableCell>
                    ) : null}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredPeople.map((p) => (
                    <TableRow key={p.id} hover>
                      <TableCell sx={{ color: "#fff", borderColor: "rgba(255,255,255,0.08)" }}>
                        <Stack direction="row" alignItems="center" spacing={1}>
                          <Box
                            sx={{
                              width: 32,
                              height: 32,
                              borderRadius: 1,
                              bgcolor: avatarColorForId(p.id),
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: 12,
                              fontWeight: 800,
                              color: "#fff",
                            }}
                          >
                            {initialsFrom(p.name, p.email)}
                          </Box>
                          <span>{p.name || "—"}</span>
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ color: "rgba(255,255,255,0.75)", borderColor: "rgba(255,255,255,0.08)" }}>{p.email}</TableCell>
                      {isAdminOrOwner ? (
                        <TableCell sx={{ color: "rgba(255,255,255,0.75)", borderColor: "rgba(255,255,255,0.08)" }}>
                          {p.role || "—"}
                        </TableCell>
                      ) : null}
                      {isAdminOrOwner ? (
                        <TableCell sx={{ color: "rgba(255,255,255,0.55)", borderColor: "rgba(255,255,255,0.08)" }}>
                          {(p.teams || []).map((t) => t.name).join(", ") || "—"}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Paper>
          )}

          {filteredPeople.length === 0 ? (
            <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.45)", textAlign: "center", py: 4 }}>
              No people match your filters.
            </Typography>
          ) : null}
        </Box>
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Create teams and add people by search or USER ID. To add <strong>new logins</strong>, use{" "}
        {isAdminOrOwner ? (
          <RouterLink to="/app/team/users">User accounts</RouterLink>
        ) : (
          "User accounts (admin)"
        )}
        .
      </Typography>

      <Accordion defaultExpanded={false} sx={{ "&:before": { display: "none" }, boxShadow: "none", border: "1px solid #e8eaed" }}>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <Typography fontWeight={700}>Team setup</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
            Create teams, roles, add members
          </Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ pt: 0 }}>
          <Paper variant="outlined" sx={{ p: 2, borderColor: "#e8eaed", mb: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
              Create team
            </Typography>
            {!isSuperadmin ? (
              <Alert severity="info">Only Superadmin (Owner) can create a team.</Alert>
            ) : (
              <Stack spacing={1.5}>
                <TextField label="Team name" value={teamName} onChange={(e) => setTeamName(e.target.value)} size="small" />
                <TextField
                  label="Description (optional)"
                  value={teamDescription}
                  onChange={(e) => setTeamDescription(e.target.value)}
                  size="small"
                />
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
                    Selected users:{" "}
                    {selectedUsers.map((u) => `${u.name || u.email}${u.displayId ? ` (${u.displayId})` : ""}`).join(", ")}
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
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0,1fr))" },
                      gap: 1,
                      mb: 1.25,
                    }}
                  >
                    {team.members.map((m) => {
                      const key = `${team.id}:${m.user.id}`;
                      const currentRole = m.role || m.user.role || "USER";
                      return (
                        <Paper
                          key={m.id}
                          variant="outlined"
                          sx={{
                            p: 1.25,
                            borderColor: "#e8eaed",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 1,
                          }}
                        >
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
                                  await loadPeople();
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
                    <Button variant="outlined" onClick={() => addMemberById(team.id)} disabled={addingMemberForTeamId === team.id}>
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
        </AccordionDetails>
      </Accordion>
    </Box>
  );
}
