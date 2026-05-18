import React from "react";
import { Box, Chip, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import { teamsApi } from "../utils/api";
import { useFlowPage } from "../hooks/useFlowTheme";

type Person = {
  id: string;
  name?: string | null;
  email?: string | null;
  displayId?: string;
  role?: string;
  teamNames: string[];
};

export default function AllPeople() {
  const flowPage = useFlowPage();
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
    <Box
      sx={{
        minHeight: "100%",
        borderRadius: 3,
        p: 2,
        bgcolor: flowPage.panel,
        border: `1px solid ${flowPage.border}`,
        boxShadow: flowPage.shadow,
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="h5" sx={{ color: flowPage.text, fontWeight: 800 }}>
          All People
        </Typography>
        <Chip label={`${people.length} members`} sx={{ bgcolor: flowPage.accentSoft, color: flowPage.accent, fontWeight: 600 }} />
      </Stack>

      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 1.5 }}>
        {people.map((p, idx) => {
          const initials = `${(p.name || p.email || "U").split(" ").map((x) => x[0]).join("").slice(0, 2)}`.toUpperCase();
          const bg = colorPalette[idx % colorPalette.length];
          const assignedRole = p.role || "USER";
          return (
            <Paper
              key={p.id}
              variant="outlined"
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                p: 1.5,
                bgcolor: flowPage.panel,
                borderColor: flowPage.border,
              }}
            >
              <Box
                sx={{
                  width: 52,
                  height: 52,
                  flexShrink: 0,
                  borderRadius: 1.5,
                  bgcolor: bg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Typography sx={{ fontSize: "1rem", fontWeight: 800, color: "#fff" }}>{initials}</Typography>
              </Box>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="body2" sx={{ color: flowPage.text, fontWeight: 700 }} noWrap>
                  {p.name || p.email || "User"}
                </Typography>
                <Typography variant="caption" sx={{ color: flowPage.textMuted, display: "block" }} noWrap>
                  {p.displayId || p.email || p.id}
                </Typography>
                <Typography variant="caption" sx={{ color: flowPage.textSoft, display: "block" }} noWrap>
                  {p.teamNames.join(", ")}
                </Typography>
                <Chip
                  size="small"
                  label={assignedRole}
                  sx={{ mt: 0.75, bgcolor: flowPage.accentSoft, color: flowPage.accent, fontWeight: 600 }}
                />
              </Box>
            </Paper>
          );
        })}
      </Box>
    </Box>
  );
}
