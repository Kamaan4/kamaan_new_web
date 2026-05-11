import React from "react";
import { Box, Chip, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import { teamsApi } from "../utils/api";

type Person = {
  id: string;
  name?: string | null;
  email?: string | null;
  displayId?: string;
  role?: string;
  teamNames: string[];
};

export default function AllPeople() {
  const [people, setPeople] = React.useState<Person[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    teamsApi
      .list()
      .then((teams) => {
        const map = new Map<string, Person>();
        teams.forEach((team: any) => {
          (team.members || []).forEach((m: any) => {
            const u = m.user;
            if (!u?.id) return;
            const existing = map.get(u.id);
            if (existing) {
              if (!existing.teamNames.includes(team.name)) existing.teamNames.push(team.name);
              if ((!existing.role || existing.role === "USER") && m.role) existing.role = m.role;
              return;
            }
            map.set(u.id, {
              id: u.id,
              name: u.name || null,
              email: u.email || null,
              displayId: u.displayId,
              role: m.role || u.role,
              teamNames: [team.name],
            });
          });
        });
        setPeople(Array.from(map.values()));
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  const colorPalette = ["#8b5cf6", "#0ea5e9", "#ef4444", "#22c55e", "#f97316", "#a855f7", "#3b82f6", "#14b8a6", "#d946ef", "#06b6d4"];

  return (
    <Box sx={{ bgcolor: "#070b14", minHeight: "100%", borderRadius: 2, p: 2 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="h5" sx={{ color: "#f8fafc", fontWeight: 800 }}>
          All People
        </Typography>
        <Chip label={`${people.length} members`} sx={{ bgcolor: "rgba(255,255,255,0.08)", color: "#e2e8f0" }} />
      </Stack>

      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 1.25 }}>
        {people.map((p, idx) => {
          const initials = `${(p.name || p.email || "U").split(" ").map((x) => x[0]).join("").slice(0, 2)}`.toUpperCase();
          const bg = colorPalette[idx % colorPalette.length];
          const assignedRole = p.role || "USER";
          return (
            <Paper key={p.id} variant="outlined" sx={{ p: 1, bgcolor: "#0b1020", borderColor: "rgba(255,255,255,0.1)" }}>
              <Box sx={{ height: 96, borderRadius: 1.25, bgcolor: bg, display: "flex", alignItems: "center", justifyContent: "center", mb: 1 }}>
                <Typography sx={{ fontSize: "1.8rem", fontWeight: 800, color: "#fff" }}>{initials}</Typography>
              </Box>
              <Typography variant="body2" sx={{ color: "#f8fafc", fontWeight: 700 }} noWrap>
                {p.name || p.email || "User"}
              </Typography>
              <Typography variant="caption" sx={{ color: "rgba(226,232,240,0.7)", display: "block" }} noWrap>
                {p.displayId || p.email || p.id}
              </Typography>
              <Typography variant="caption" sx={{ color: "rgba(226,232,240,0.55)", display: "block" }} noWrap>
                {p.teamNames.join(", ")}
              </Typography>
              <Chip
                size="small"
                label={assignedRole}
                sx={{ mt: 0.75, bgcolor: "rgba(255,255,255,0.08)", color: "#dbeafe", border: "1px solid rgba(255,255,255,0.15)" }}
              />
            </Paper>
          );
        })}
      </Box>
    </Box>
  );
}

