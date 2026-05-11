import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box,
  Typography,
  Button,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Alert,
  CircularProgress,
  Stack,
  Card,
  CardContent,
  CardActions,
  Avatar,
  Chip,
  IconButton,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  Add as AddIcon,
  AssignmentIndOutlined,
  StarBorderRounded,
  EventAvailableOutlined,
  EmojiEventsOutlined,
  InboxOutlined,
  WorkOutlineOutlined,
} from "@mui/icons-material";
import { emsApi, type EmsRequisitionRow, type EmsCandidateRow } from "../utils/api";

/** All values accepted by the API / Prisma `EmsCandidateStage`. */
const allStages = ["APPLIED", "SCREENING", "INTERVIEW", "OFFER", "HIRED", "REJECTED"] as const;
const reqStatuses = ["OPEN", "ON_HOLD", "CLOSED"] as const;

const stageDisplay: Record<(typeof allStages)[number], string> = {
  APPLIED: "CV fetched",
  SCREENING: "Shortlisted",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  HIRED: "Hired",
  REJECTED: "Rejected",
};

const pipelineColumns = [
  {
    id: "cv",
    label: "CV fetched",
    stages: ["APPLIED"] as const,
    icon: AssignmentIndOutlined,
    accent: "primary" as const,
    hint: "New applications and résumés land here first.",
  },
  {
    id: "shortlist",
    label: "Shortlisted",
    stages: ["SCREENING"] as const,
    icon: StarBorderRounded,
    accent: "secondary" as const,
    hint: "Profiles you are seriously considering.",
  },
  {
    id: "interview",
    label: "Interview",
    stages: ["INTERVIEW", "OFFER"] as const,
    icon: EventAvailableOutlined,
    accent: "info" as const,
    hint: "Active conversations and offers in progress.",
  },
  {
    id: "hired",
    label: "Hired",
    stages: ["HIRED"] as const,
    icon: EmojiEventsOutlined,
    accent: "success" as const,
    hint: "Successful hires for this role.",
  },
] as const;

function initials(c: EmsCandidateRow): string {
  const a = (c.firstName?.[0] || "").toUpperCase();
  const b = (c.lastName?.[0] || "").toUpperCase();
  return (a + b) || "?";
}

function reqStatusColor(status: string): "success" | "warning" | "default" {
  if (status === "OPEN") return "success";
  if (status === "ON_HOLD") return "warning";
  return "default";
}

export default function EmsHiring() {
  const [reqs, setReqs] = useState<EmsRequisitionRow[]>([]);
  const [candidates, setCandidates] = useState<EmsCandidateRow[]>([]);
  const [selectedReqId, setSelectedReqId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reqDialog, setReqDialog] = useState(false);
  const [candDialog, setCandDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reqForm, setReqForm] = useState({ title: "", department: "", headcount: 1, status: "OPEN" as (typeof reqStatuses)[number] });
  const [candForm, setCandForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    stage: "APPLIED" as (typeof allStages)[number],
    notes: "",
  });

  const loadReqs = useCallback(async () => {
    const list = await emsApi.requisitions();
    setReqs(list);
    setSelectedReqId((prev) => {
      if (prev && list.some((r) => r.id === prev)) return prev;
      return list[0]?.id ?? "";
    });
  }, []);

  const loadCandidates = useCallback(async () => {
    if (!selectedReqId) {
      setCandidates([]);
      return;
    }
    const list = await emsApi.candidates(selectedReqId);
    setCandidates(list);
  }, [selectedReqId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        await loadReqs();
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadReqs]);

  useEffect(() => {
    loadCandidates().catch((e: unknown) => {
      setError(e instanceof Error ? e.message : "Failed to load candidates");
    });
  }, [loadCandidates]);

  const saveReq = async () => {
    const title = reqForm.title.trim();
    if (!title) {
      setError("Title is required");
      return;
    }
    try {
      setSaving(true);
      setError(null);
      const created = await emsApi.createRequisition({
        title,
        department: reqForm.department.trim() || null,
        headcount: reqForm.headcount,
        status: reqForm.status,
      });
      setReqDialog(false);
      setReqForm({ title: "", department: "", headcount: 1, status: "OPEN" });
      setSelectedReqId(created.id);
      await loadReqs();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to create");
    } finally {
      setSaving(false);
    }
  };

  const saveCand = async () => {
    if (!selectedReqId) {
      setError("Select a requisition");
      return;
    }
    const firstName = candForm.firstName.trim();
    const lastName = candForm.lastName.trim();
    const email = candForm.email.trim();
    if (!firstName || !lastName || !email) {
      setError("First name, last name, and email are required");
      return;
    }
    try {
      setSaving(true);
      setError(null);
      await emsApi.createCandidate({
        requisitionId: selectedReqId,
        firstName,
        lastName,
        email,
        phone: candForm.phone.trim() || null,
        stage: candForm.stage,
        notes: candForm.notes.trim() || null,
      });
      setCandDialog(false);
      setCandForm({ firstName: "", lastName: "", email: "", phone: "", stage: "APPLIED", notes: "" });
      await loadCandidates();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to add candidate");
    } finally {
      setSaving(false);
    }
  };

  const updateCandStage = async (id: string, stage: string) => {
    try {
      await emsApi.updateCandidate(id, { stage });
      await loadCandidates();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Update failed");
    }
  };

  const updateReqStatus = async (id: string, status: string) => {
    try {
      await emsApi.updateRequisition(id, { status });
      await loadReqs();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Update failed");
    }
  };

  const boardCandidates = candidates.filter((c) => c.stage !== "REJECTED");
  const rejectedCandidates = candidates.filter((c) => c.stage === "REJECTED");

  const candidatesInColumn = (stages: readonly string[]) =>
    boardCandidates.filter((c) => stages.some((s) => s === c.stage));

  const selectedReq = useMemo(() => reqs.find((r) => r.id === selectedReqId), [reqs, selectedReqId]);

  const pipelineSummary = useMemo(() => {
    if (!selectedReqId) return null;
    const colCounts = pipelineColumns.map((col) => ({
      label: col.label,
      n: boardCandidates.filter((c) => col.stages.some((s) => s === c.stage)).length,
    }));
    return { active: boardCandidates.length, rejected: rejectedCandidates.length, colCounts };
  }, [selectedReqId, boardCandidates, rejectedCandidates]);

  if (loading && reqs.length === 0) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 1680, mx: "auto" }}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2, sm: 2.5 },
          mb: 2.5,
          borderRadius: 3,
          border: 1,
          borderColor: "divider",
          background: (t) =>
            t.palette.mode === "light"
              ? `linear-gradient(135deg, ${alpha(t.palette.primary.main, 0.06)} 0%, ${alpha(t.palette.primary.main, 0.02)} 40%, #fff 100%)`
              : alpha(t.palette.primary.main, 0.08),
        }}
      >
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }} justifyContent="space-between">
          <Box>
            <Typography variant="h4" fontWeight={800} letterSpacing="-0.03em" gutterBottom sx={{ mb: 0.5 }}>
              Hiring pipeline
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 560, lineHeight: 1.55 }}>
              Track each role on the left, then move people across <strong>CV fetched → Shortlisted → Interview → Hired</strong>. Use the
              stage menu on each card when someone advances.
            </Typography>
          </Box>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setReqDialog(true)} sx={{ alignSelf: { xs: "stretch", sm: "center" }, py: 1.25 }}>
            New requisition
          </Button>
        </Stack>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Stack direction={{ xs: "column", lg: "row" }} spacing={2.5} alignItems="stretch">
        <Box sx={{ flex: "0 1 340px", minWidth: 0, maxWidth: { lg: 380 } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <WorkOutlineOutlined color="action" fontSize="small" />
              <Typography variant="subtitle1" fontWeight={800} letterSpacing="-0.02em">
                Open roles
              </Typography>
            </Stack>
            <IconButton size="small" color="primary" onClick={() => setReqDialog(true)} aria-label="New requisition">
              <AddIcon />
            </IconButton>
          </Stack>
          <Stack spacing={1.25}>
            {reqs.length === 0 ? (
              <Paper variant="outlined" sx={{ p: 3, textAlign: "center", borderRadius: 2, borderStyle: "dashed" }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  No requisitions yet.
                </Typography>
                <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={() => setReqDialog(true)}>
                  Create the first role
                </Button>
              </Paper>
            ) : (
              reqs.map((r) => {
                const selected = r.id === selectedReqId;
                return (
                  <Paper
                    key={r.id}
                    elevation={0}
                    onClick={() => setSelectedReqId(r.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedReqId(r.id);
                      }
                    }}
                    sx={{
                      p: 1.75,
                      borderRadius: 2,
                      cursor: "pointer",
                      border: 2,
                      borderColor: selected ? "primary.main" : "divider",
                      bgcolor: (t) => (selected ? alpha(t.palette.primary.main, 0.07) : t.palette.background.paper),
                      boxShadow: selected ? 2 : 0,
                      transition: "border-color 0.2s, box-shadow 0.2s, background-color 0.2s",
                      "&:hover": {
                        borderColor: "primary.light",
                        boxShadow: 1,
                      },
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle1" fontWeight={800} sx={{ lineHeight: 1.25 }} noWrap title={r.title}>
                          {r.title}
                        </Typography>
                        {r.department ? (
                          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
                            {r.department}
                          </Typography>
                        ) : null}
                        <Typography variant="caption" color="text.secondary" sx={{ mt: 0.75, display: "block" }}>
                          Headcount <strong>{r.headcount}</strong>
                          {typeof r._count?.candidates === "number" ? (
                            <>
                              {" "}
                              · <strong>{r._count.candidates}</strong> in pipeline
                            </>
                          ) : null}
                        </Typography>
                      </Box>
                      <Chip size="small" label={r.status.replace("_", " ")} color={reqStatusColor(r.status)} sx={{ fontWeight: 700, flexShrink: 0 }} />
                    </Stack>
                    <TextField
                      select
                      size="small"
                      fullWidth
                      label="Status"
                      value={r.status}
                      sx={{ mt: 1.25 }}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => updateReqStatus(r.id, e.target.value)}
                    >
                      {reqStatuses.map((s) => (
                        <MenuItem key={s} value={s}>
                          {s.replace("_", " ")}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Paper>
                );
              })
            )}
          </Stack>
        </Box>

        <Paper
          component="section"
          elevation={0}
          sx={{
            flex: "1 1 0",
            minWidth: 0,
            p: { xs: 2, sm: 2.25 },
            borderRadius: 3,
            border: 1,
            borderColor: "divider",
            bgcolor: "background.paper",
          }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2} flexWrap="wrap" sx={{ mb: 2 }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle1" fontWeight={800} letterSpacing="-0.02em">
                Candidate board
              </Typography>
              {selectedReq ? (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  Showing pipeline for <strong>{selectedReq.title}</strong>
                </Typography>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  Select a role on the left to load its candidates.
                </Typography>
              )}
            </Box>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCandDialog(true)} disabled={!selectedReqId} sx={{ flexShrink: 0 }}>
              Add candidate
            </Button>
          </Stack>

          {pipelineSummary && (
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
              <Chip variant="outlined" color="primary" label={`${pipelineSummary.active} in funnel`} size="small" />
              {pipelineSummary.rejected > 0 ? (
                <Chip variant="outlined" label={`${pipelineSummary.rejected} not proceeding`} size="small" />
              ) : null}
              {pipelineSummary.colCounts.map((c) => (
                <Chip key={c.label} variant="filled" label={`${c.label}: ${c.n}`} size="small" sx={{ bgcolor: "action.selected", fontWeight: 600 }} />
              ))}
            </Stack>
          )}

          {!selectedReqId ? (
            <Paper variant="outlined" sx={{ p: 5, textAlign: "center", borderRadius: 2, borderStyle: "dashed", bgcolor: "grey.50" }}>
              <InboxOutlined sx={{ fontSize: 48, color: "action.disabled", mb: 1 }} />
              <Typography color="text.secondary">Select an open role to see the Kanban board.</Typography>
            </Paper>
          ) : (
            <>
              <Box
                sx={{
                  display: "flex",
                  gap: 1.5,
                  overflowX: "auto",
                  pb: 1,
                  alignItems: "stretch",
                  minHeight: 360,
                  mx: -0.5,
                  px: 0.5,
                }}
              >
                {pipelineColumns.map((col) => {
                  const list = candidatesInColumn(col.stages);
                  const Icon = col.icon;
                  return (
                    <Paper
                      key={col.id}
                      elevation={0}
                      sx={{
                        flex: "1 1 200px",
                        minWidth: { xs: "82vw", sm: 210, md: 232 },
                        maxWidth: 320,
                        display: "flex",
                        flexDirection: "column",
                        borderRadius: 2,
                        border: 1,
                        borderColor: "divider",
                        overflow: "hidden",
                        bgcolor: (t) => alpha(t.palette.grey[500], t.palette.mode === "light" ? 0.04 : 0.12),
                      }}
                    >
                      <Box
                        sx={{
                          px: 1.5,
                          py: 1.25,
                          borderBottom: 1,
                          borderColor: "divider",
                          bgcolor: (t) => alpha(t.palette[col.accent].main, t.palette.mode === "light" ? 0.1 : 0.2),
                          borderTop: 4,
                          borderTopColor: `${col.accent}.main`,
                        }}
                      >
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Icon color={col.accent} fontSize="small" sx={{ opacity: 0.95 }} />
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Typography variant="subtitle2" fontWeight={800} letterSpacing="-0.02em" lineHeight={1.2}>
                              {col.label}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {list.length} {list.length === 1 ? "person" : "people"}
                            </Typography>
                          </Box>
                          <Chip size="small" label={list.length} sx={{ fontWeight: 800, minWidth: 28 }} color={col.accent} variant="outlined" />
                        </Stack>
                      </Box>
                      <Stack spacing={1.25} sx={{ p: 1.25, flex: 1, overflowY: "auto", maxHeight: { xs: 420, md: 520 } }}>
                        {list.length === 0 ? (
                          <Box
                            sx={{
                              borderRadius: 2,
                              border: "2px dashed",
                              borderColor: "divider",
                              bgcolor: "background.paper",
                              py: 2.5,
                              px: 1.5,
                              textAlign: "center",
                            }}
                          >
                            <InboxOutlined sx={{ fontSize: 28, color: "action.disabled", mb: 0.75 }} />
                            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.5, lineHeight: 1.45 }}>
                              {col.hint}
                            </Typography>
                            {col.id === "cv" && boardCandidates.length === 0 ? (
                              <Button size="small" variant="text" onClick={() => setCandDialog(true)} sx={{ mt: 0.5 }}>
                                Add first candidate
                              </Button>
                            ) : null}
                          </Box>
                        ) : (
                          list.map((c) => (
                            <Card
                              key={c.id}
                              variant="outlined"
                              sx={{
                                borderRadius: 2,
                                bgcolor: "background.paper",
                                borderColor: "divider",
                                transition: "box-shadow 0.2s ease, transform 0.2s ease",
                                "&:hover": {
                                  boxShadow: (t) => `0 8px 24px ${alpha(t.palette.common.black, 0.08)}`,
                                  transform: "translateY(-2px)",
                                },
                              }}
                            >
                              <CardContent sx={{ p: 1.5, "&:last-child": { pb: 1 } }}>
                                <Stack direction="row" spacing={1.25} alignItems="flex-start">
                                  <Avatar
                                    sx={{
                                      width: 42,
                                      height: 42,
                                      fontSize: "0.95rem",
                                      fontWeight: 800,
                                      bgcolor: "primary.main",
                                      color: "primary.contrastText",
                                    }}
                                  >
                                    {initials(c)}
                                  </Avatar>
                                  <Box sx={{ minWidth: 0, flex: 1 }}>
                                    <Typography variant="body2" fontWeight={800} sx={{ lineHeight: 1.3 }}>
                                      {c.firstName} {c.lastName}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", wordBreak: "break-word", mt: 0.25 }}>
                                      {c.email}
                                    </Typography>
                                    {c.phone ? (
                                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
                                        {c.phone}
                                      </Typography>
                                    ) : null}
                                    {c.stage === "OFFER" ? (
                                      <Chip size="small" label="Offer extended" color="secondary" sx={{ mt: 0.75, height: 22, fontSize: "0.68rem" }} />
                                    ) : null}
                                  </Box>
                                </Stack>
                              </CardContent>
                              <CardActions sx={{ px: 1.25, pb: 1.25, pt: 0, display: "block" }}>
                                <TextField
                                  select
                                  size="small"
                                  fullWidth
                                  label="Stage"
                                  value={c.stage}
                                  onChange={(e) => updateCandStage(c.id, e.target.value)}
                                  SelectProps={{ MenuProps: { PaperProps: { sx: { maxHeight: 360 } } } }}
                                >
                                  {allStages.map((s) => (
                                    <MenuItem key={s} value={s}>
                                      {stageDisplay[s]}
                                    </MenuItem>
                                  ))}
                                </TextField>
                              </CardActions>
                            </Card>
                          ))
                        )}
                      </Stack>
                    </Paper>
                  );
                })}
              </Box>

              {rejectedCandidates.length > 0 && (
                <Paper variant="outlined" sx={{ mt: 2.5, p: 2, borderRadius: 2, borderStyle: "dashed", bgcolor: "grey.50" }}>
                  <Typography variant="subtitle2" fontWeight={800} color="text.secondary" gutterBottom>
                    Not proceeding ({rejectedCandidates.length})
                  </Typography>
                  <Stack direction="row" flexWrap="wrap" gap={1.25}>
                    {rejectedCandidates.map((c) => (
                      <Card key={c.id} variant="outlined" sx={{ minWidth: 200, maxWidth: 300, borderRadius: 2 }}>
                        <CardContent sx={{ py: 1.25, px: 1.5, "&:last-child": { pb: 1.25 } }}>
                          <Typography variant="body2" fontWeight={700}>
                            {c.firstName} {c.lastName}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" display="block" noWrap title={c.email}>
                            {c.email}
                          </Typography>
                          <TextField
                            select
                            size="small"
                            fullWidth
                            sx={{ mt: 1 }}
                            label="Move to"
                            value={c.stage}
                            onChange={(e) => updateCandStage(c.id, e.target.value)}
                          >
                            {allStages.map((s) => (
                              <MenuItem key={s} value={s}>
                                {stageDisplay[s]}
                              </MenuItem>
                            ))}
                          </TextField>
                        </CardContent>
                      </Card>
                    ))}
                  </Stack>
                </Paper>
              )}
            </>
          )}
        </Paper>
      </Stack>

      <Dialog open={reqDialog} onClose={() => !saving && setReqDialog(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle fontWeight={800}>New requisition</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Title" value={reqForm.title} onChange={(e) => setReqForm((f) => ({ ...f, title: e.target.value }))} fullWidth required />
            <TextField label="Department" value={reqForm.department} onChange={(e) => setReqForm((f) => ({ ...f, department: e.target.value }))} fullWidth />
            <TextField
              type="number"
              label="Headcount"
              value={reqForm.headcount}
              onChange={(e) => setReqForm((f) => ({ ...f, headcount: Math.max(1, Number(e.target.value) || 1) }))}
              fullWidth
              inputProps={{ min: 1 }}
            />
            <TextField select label="Status" value={reqForm.status} onChange={(e) => setReqForm((f) => ({ ...f, status: e.target.value as (typeof reqStatuses)[number] }))} fullWidth>
              {reqStatuses.map((s) => (
                <MenuItem key={s} value={s}>
                  {s.replace("_", " ")}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setReqDialog(false)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="contained" onClick={saveReq} disabled={saving}>
            Create
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={candDialog} onClose={() => !saving && setCandDialog(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle fontWeight={800}>Add candidate</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="First name" value={candForm.firstName} onChange={(e) => setCandForm((f) => ({ ...f, firstName: e.target.value }))} fullWidth required />
            <TextField label="Last name" value={candForm.lastName} onChange={(e) => setCandForm((f) => ({ ...f, lastName: e.target.value }))} fullWidth required />
            <TextField label="Email" value={candForm.email} onChange={(e) => setCandForm((f) => ({ ...f, email: e.target.value }))} fullWidth required />
            <TextField label="Phone" value={candForm.phone} onChange={(e) => setCandForm((f) => ({ ...f, phone: e.target.value }))} fullWidth />
            <TextField select label="Stage" value={candForm.stage} onChange={(e) => setCandForm((f) => ({ ...f, stage: e.target.value as (typeof allStages)[number] }))} fullWidth>
              {allStages.map((s) => (
                <MenuItem key={s} value={s}>
                  {stageDisplay[s]}
                </MenuItem>
              ))}
            </TextField>
            <TextField label="Notes" value={candForm.notes} onChange={(e) => setCandForm((f) => ({ ...f, notes: e.target.value }))} fullWidth multiline minRows={2} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setCandDialog(false)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="contained" onClick={saveCand} disabled={saving}>
            Add
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
