import React from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Collapse,
  Dialog,
  DialogContent,
  FormControl,
  IconButton,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Close,
  Link as LinkIcon,
  InfoOutlined,
  PersonOutline,
  Public,
  ChevronRight,
  ExpandMore,
} from "@mui/icons-material";
import { useAuth } from "../context/AuthContext";
import { usersApi } from "../utils/api";
import { buildSpaceDeepLink } from "../utils/homeSpaceItems";
import {
  avatarColorForId,
  defaultSpaceSharingConfig,
  fetchSpaceSharing,
  initialsForUser,
  persistSpaceSharing,
  SPACE_SHARE_PERMISSION_LABELS,
  type SpaceSharePermission,
  type SpaceSharingConfig,
} from "../utils/homeSpaceSharing";

export type ShareSpaceDialogTarget = {
  spaceId: string;
  spaceName: string;
};

type CompanyUserRow = {
  id: string;
  name?: string | null;
  email: string;
  role: string;
  companyCustomRole?: { id: string; name: string } | null;
  createdByAdmin?: { id: string; name?: string | null; email: string } | null;
};

type Props = {
  open: boolean;
  target: ShareSpaceDialogTarget | null;
  onClose: () => void;
  allTasksPath?: string;
  /** Full space document to store on the server when sharing (required for custom spaces). */
  getSpacePayload?: (spaceKey: string) => unknown;
};

function PermissionSelect({
  value,
  onChange,
  size = "small",
}: {
  value: SpaceSharePermission;
  onChange: (v: SpaceSharePermission) => void;
  size?: "small" | "medium";
}) {
  return (
    <Select
      size={size}
      value={value}
      onChange={(e) => onChange(e.target.value as SpaceSharePermission)}
      sx={{ minWidth: 118, fontSize: "0.8125rem", "& .MuiSelect-select": { py: 0.75 } }}
    >
      {(Object.keys(SPACE_SHARE_PERMISSION_LABELS) as SpaceSharePermission[]).map((k) => (
        <MenuItem key={k} value={k} sx={{ fontSize: "0.875rem" }}>
          {SPACE_SHARE_PERMISSION_LABELS[k]}
        </MenuItem>
      ))}
    </Select>
  );
}

export default function ShareSpaceDialog({
  open,
  target,
  onClose,
  allTasksPath = "/app/tasks/all-tasks",
  getSpacePayload,
}: Props) {
  const { user, company } = useAuth();
  const isAdminOrOwner = user?.role === "ADMIN" || user?.role === "OWNER";

  const [config, setConfig] = React.useState<SpaceSharingConfig>(defaultSpaceSharingConfig);
  const [workspaceOpen, setWorkspaceOpen] = React.useState(true);
  const [peopleOpen, setPeopleOpen] = React.useState(true);
  const [inviteDraft, setInviteDraft] = React.useState("");
  const [companyUsers, setCompanyUsers] = React.useState<CompanyUserRow[]>([]);
  const [loadingUsers, setLoadingUsers] = React.useState(false);
  const [userLoadError, setUserLoadError] = React.useState<string | null>(null);
  const [copyHint, setCopyHint] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  const spaceId = target?.spaceId ?? "";

  React.useEffect(() => {
    if (!open || !spaceId) return;
    setInviteDraft("");
    setCopyHint(null);
    setSaveError(null);
    setWorkspaceOpen(true);
    setPeopleOpen(true);
    let cancelled = false;
    fetchSpaceSharing(spaceId).then((cfg) => {
      if (!cancelled) setConfig(cfg);
    });
    return () => {
      cancelled = true;
    };
  }, [open, spaceId]);

  React.useEffect(() => {
    if (!open || !isAdminOrOwner) {
      setCompanyUsers([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        setLoadingUsers(true);
        setUserLoadError(null);
        const rows = (await usersApi.list()) as CompanyUserRow[];
        if (cancelled) return;
        setCompanyUsers(rows || []);
      } catch (e: unknown) {
        if (!cancelled) setUserLoadError(e instanceof Error ? e.message : "Could not load users");
      } finally {
        if (!cancelled) setLoadingUsers(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, isAdminOrOwner]);

  const persist = (next: SpaceSharingConfig) => {
    setConfig(next);
    if (!spaceId || !target) return;
    const payload = getSpacePayload?.(spaceId);
    void persistSpaceSharing(spaceId, next, {
      name: target.spaceName,
      payload: spaceId === "builtin:all-tasks" ? {} : payload ?? { id: spaceId, name: target.spaceName },
    }).catch((e: unknown) => {
      setSaveError(e instanceof Error ? e.message : "Could not save sharing");
    });
  };

  const shareableUsers = React.useMemo(() => {
    if (!user) return [];
    const others = companyUsers.filter((u) => u.id !== user.id && u.role === "USER");
    if (user.role === "OWNER") return others;
    return others.filter((u) => u.createdByAdmin?.id === user.id);
  }, [companyUsers, user]);

  const enabledPeople = React.useMemo(
    () => shareableUsers.filter((u) => config.users[u.id]?.enabled),
    [shareableUsers, config.users]
  );

  const deepLink = spaceId ? `${window.location.origin}${buildSpaceDeepLink(spaceId, allTasksPath)}` : "";

  const onInvite = () => {
    const q = inviteDraft.trim().toLowerCase();
    if (!q) return;
    const match = shareableUsers.find((u) => u.email.toLowerCase() === q || (u.name || "").toLowerCase().includes(q));
    if (match) {
      persist({
        ...config,
        users: {
          ...config.users,
          [match.id]: { enabled: true, permission: config.defaultPermission },
        },
      });
      setInviteDraft("");
      return;
    }
    if (!config.pendingInvites.includes(q)) {
      persist({ ...config, pendingInvites: [...config.pendingInvites, q] });
    }
    setInviteDraft("");
  };

  const setUserAccess = (userId: string, patch: Partial<{ enabled: boolean; permission: SpaceSharePermission }>) => {
    const cur = config.users[userId] || { enabled: false, permission: config.defaultPermission };
    persist({
      ...config,
      users: { ...config.users, [userId]: { ...cur, ...patch } },
    });
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(deepLink);
      setCopyHint("Copied");
      setTimeout(() => setCopyHint(null), 2000);
    } catch {
      setCopyHint("Copy failed");
    }
  };

  if (!target) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      PaperProps={{ sx: { borderRadius: 2.5, overflow: "visible" } }}
    >
      <DialogContent sx={{ p: 0 }}>
        <Box sx={{ px: 3, pt: 2.5, pb: 1 }}>
          <Stack direction="row" alignItems="flex-start" justifyContent="space-between">
            <Typography variant="h6" sx={{ fontWeight: 700, fontSize: "1.125rem" }}>
              Share this Space
            </Typography>
            <IconButton size="small" onClick={onClose} aria-label="Close" sx={{ mt: -0.5, mr: -0.5 }}>
              <Close fontSize="small" />
            </IconButton>
          </Stack>
          <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mt: 0.5, flexWrap: "wrap" }}>
            <Typography variant="body2" color="text.secondary">
              Sharing Space with all views
            </Typography>
            <Public sx={{ fontSize: 14, color: "text.disabled" }} />
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
              {company?.name || "Workspace"}
            </Typography>
          </Stack>
        </Box>

        <Box sx={{ px: 3, pb: 2 }}>
          {saveError ? (
            <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setSaveError(null)}>
              {saveError}
            </Alert>
          ) : null}
          <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Invite by name or email"
              value={inviteDraft}
              onChange={(e) => setInviteDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onInvite();
                }
              }}
              disabled={!isAdminOrOwner}
            />
            <Button
              variant="contained"
              onClick={onInvite}
              disabled={!isAdminOrOwner || !inviteDraft.trim()}
              sx={{
                textTransform: "none",
                fontWeight: 600,
                px: 2.5,
                whiteSpace: "nowrap",
                background: "linear-gradient(135deg, #7c3aed 0%, #6366f1 100%)",
              }}
            >
              Invite
            </Button>
          </Stack>

          <Stack spacing={1.25} sx={{ mb: 2.5 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Stack direction="row" alignItems="center" spacing={1}>
                <LinkIcon sx={{ fontSize: 18, color: "text.secondary" }} />
                <Typography variant="body2" fontWeight={500}>
                  Private link
                </Typography>
                <Tooltip title="Anyone with this link can open the space if they have workspace access.">
                  <InfoOutlined sx={{ fontSize: 16, color: "text.disabled" }} />
                </Tooltip>
              </Stack>
              <Button size="small" variant="outlined" onClick={copyLink} sx={{ textTransform: "none", fontWeight: 600 }}>
                {copyHint || "Copy link"}
              </Button>
            </Stack>

            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Stack direction="row" alignItems="center" spacing={1}>
                <PersonOutline sx={{ fontSize: 18, color: "text.secondary" }} />
                <Typography variant="body2" fontWeight={500}>
                  Default permission
                </Typography>
                <Tooltip title="Applied when you invite someone or enable workspace sharing.">
                  <InfoOutlined sx={{ fontSize: 16, color: "text.disabled" }} />
                </Tooltip>
              </Stack>
              <PermissionSelect
                value={config.defaultPermission}
                onChange={(v) => persist({ ...config, defaultPermission: v })}
              />
            </Stack>
          </Stack>

          <Typography
            variant="caption"
            sx={{ textTransform: "uppercase", letterSpacing: "0.06em", color: "text.secondary", fontWeight: 700, mb: 1, display: "block" }}
          >
            Share with
          </Typography>

          {/* Workspace */}
          <Box sx={{ border: "1px solid", borderColor: "divider", borderRadius: 1.5, mb: 1 }}>
            <Stack
              direction="row"
              alignItems="center"
              sx={{ px: 1.5, py: 1, cursor: "pointer" }}
              onClick={() => setWorkspaceOpen((o) => !o)}
            >
              <IconButton size="small" sx={{ mr: 0.5 }}>
                {workspaceOpen ? <ExpandMore fontSize="small" /> : <ChevronRight fontSize="small" />}
              </IconButton>
              <Avatar sx={{ width: 28, height: 28, fontSize: "0.7rem", bgcolor: "#3b82f6", mr: 1 }}>
                {(company?.name || "W").slice(0, 1).toUpperCase()}
              </Avatar>
              <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>
                {company?.name || "Workspace"}
              </Typography>
              <Chip label="Workspace" size="small" sx={{ height: 22, fontSize: "0.7rem", mr: 1 }} />
              <Stack direction="row" spacing={-0.75} sx={{ mr: 1 }}>
                {enabledPeople.slice(0, 2).map((u) => (
                  <Avatar
                    key={u.id}
                    sx={{
                      width: 24,
                      height: 24,
                      fontSize: "0.65rem",
                      border: "2px solid",
                      borderColor: "background.paper",
                      bgcolor: avatarColorForId(u.id),
                    }}
                  >
                    {initialsForUser(u.name, u.email)}
                  </Avatar>
                ))}
              </Stack>
              <Switch
                checked={config.workspaceEnabled}
                onClick={(e) => e.stopPropagation()}
                onChange={(_, checked) => persist({ ...config, workspaceEnabled: checked })}
                disabled={!isAdminOrOwner}
              />
            </Stack>
            <Collapse in={workspaceOpen}>
              <Box sx={{ px: 2, pb: 1.5, pt: 0 }}>
                <Typography variant="caption" color="text.secondary">
                  When on, everyone in your company can open this space using their workspace role. Turn off to limit access to people listed below.
                </Typography>
              </Box>
            </Collapse>
          </Box>

          {/* People */}
          <Box sx={{ border: "1px solid", borderColor: "divider", borderRadius: 1.5 }}>
            <Stack
              direction="row"
              alignItems="center"
              sx={{ px: 1.5, py: 1, cursor: "pointer" }}
              onClick={() => setPeopleOpen((o) => !o)}
            >
              <IconButton size="small" sx={{ mr: 0.5 }}>
                {peopleOpen ? <ExpandMore fontSize="small" /> : <ChevronRight fontSize="small" />}
              </IconButton>
              <PersonOutline sx={{ fontSize: 20, color: "text.secondary", mr: 1 }} />
              <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>
                People
              </Typography>
              <Stack direction="row" spacing={-0.75}>
                {enabledPeople.slice(0, 3).map((u) => (
                  <Avatar
                    key={u.id}
                    sx={{
                      width: 24,
                      height: 24,
                      fontSize: "0.65rem",
                      border: "2px solid",
                      borderColor: "background.paper",
                      bgcolor: avatarColorForId(u.id),
                    }}
                  >
                    {initialsForUser(u.name, u.email)}
                  </Avatar>
                ))}
              </Stack>
            </Stack>
            <Collapse in={peopleOpen}>
              <Box sx={{ px: 1.5, pb: 1.5 }}>
                {!isAdminOrOwner ? (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
                    Only Admin or Owner can manage who can access this space.
                  </Typography>
                ) : loadingUsers ? (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
                    Loading accounts…
                  </Typography>
                ) : userLoadError ? (
                  <Typography variant="body2" color="error" sx={{ py: 1 }}>
                    {userLoadError}
                  </Typography>
                ) : shareableUsers.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
                    No user accounts to share with yet. Create users under Team → Users, then return here to grant space access.
                  </Typography>
                ) : (
                  <Stack spacing={0.5}>
                    <Typography variant="caption" color="text.secondary" sx={{ px: 0.5, pb: 0.5 }}>
                      {user?.role === "OWNER"
                        ? "All user accounts in your company"
                        : "Accounts you created (Team → Users)"}
                    </Typography>
                    {shareableUsers.map((u) => {
                      const access = config.users[u.id] || { enabled: false, permission: config.defaultPermission };
                      return (
                        <Stack
                          key={u.id}
                          direction="row"
                          alignItems="center"
                          spacing={1}
                          sx={{
                            py: 0.75,
                            px: 0.5,
                            borderRadius: 1,
                            "&:hover": { bgcolor: "action.hover" },
                          }}
                        >
                          <Avatar sx={{ width: 32, height: 32, fontSize: "0.75rem", bgcolor: avatarColorForId(u.id) }}>
                            {initialsForUser(u.name, u.email)}
                          </Avatar>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="body2" fontWeight={600} noWrap>
                              {u.name || u.email}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" noWrap display="block">
                              {u.email}
                              {u.companyCustomRole?.name ? ` · ${u.companyCustomRole.name}` : ""}
                            </Typography>
                          </Box>
                          {access.enabled ? (
                            <PermissionSelect
                              value={access.permission}
                              onChange={(perm) => setUserAccess(u.id, { permission: perm })}
                            />
                          ) : null}
                          <Switch
                            checked={access.enabled}
                            onChange={(_, checked) =>
                              setUserAccess(u.id, {
                                enabled: checked,
                                permission: access.permission || config.defaultPermission,
                              })
                            }
                          />
                        </Stack>
                      );
                    })}
                  </Stack>
                )}
                {config.pendingInvites.length > 0 ? (
                  <Box sx={{ mt: 1.5, pt: 1, borderTop: "1px dashed", borderColor: "divider" }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={600}>
                      Pending invites
                    </Typography>
                    {config.pendingInvites.map((email) => (
                      <Typography key={email} variant="body2" sx={{ py: 0.25 }}>
                        {email}
                      </Typography>
                    ))}
                  </Box>
                ) : null}
              </Box>
            </Collapse>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
