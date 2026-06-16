import React from "react";
import {
  Box,
  Button,
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Typography,
} from "@mui/material";
import {
  DriveFileRenameOutline,
  Link as LinkIcon,
  Add,
  Palette,
  Bolt,
  Apps,
  Checklist,
  Circle,
  MoreHoriz,
  FileUpload,
  AutoAwesome,
  VisibilityOff,
  ContentCopy,
  Inventory2,
  DeleteOutline,
  ChevronRight,
  FormatListBulleted,
  Article,
  DynamicForm,
  Dashboard,
  Gesture,
  CreateNewFolder,
  Settings,
  Badge,
  AttachMoney,
  SortByAlpha,
  UploadFile,
  CloudUpload,
  Description,
  Security,
} from "@mui/icons-material";
import { useTheme } from "@mui/material/styles";

export type SpaceContextTarget = {
  spaceId: string;
  spaceName: string;
  isBuiltin?: boolean;
  hidden?: boolean;
  archived?: boolean;
};

export type CreateNewItem =
  | "list"
  | "doc"
  | "form"
  | "dashboard"
  | "whiteboard"
  | "folder"
  | "from-template"
  | "import";

export type ImportItem = "csv" | "clickup" | "notion" | "asana";

export type TemplateItem = "browse" | "save-current";

export type MoreMenuItem = "space-settings" | "task-ids" | "billable-tracking" | "billable-settings" | "sort-a-z";

export type SpaceMenuAction =
  | { type: "rename" }
  | { type: "copy-link" }
  | { type: "create-new"; item: CreateNewItem }
  | { type: "import"; item: ImportItem }
  | { type: "template"; item: TemplateItem }
  | { type: "color-icon" }
  | { type: "automations" }
  | { type: "custom-fields" }
  | { type: "task-statuses" }
  | { type: "more"; item: MoreMenuItem }
  | { type: "hide-space" }
  | { type: "duplicate" }
  | { type: "archive" }
  | { type: "delete" }
  | { type: "sharing" };

type Props = {
  anchorPosition: { top: number; left: number } | null;
  target: SpaceContextTarget | null;
  onClose: () => void;
  onAction: (action: SpaceMenuAction, target: SpaceContextTarget) => void;
};

const submenuPaperSx = (mode: "light" | "dark") => ({
  minWidth: 220,
  borderRadius: 2,
  boxShadow: mode === "dark" ? "0 12px 40px rgba(0,0,0,0.5)" : "0 8px 32px rgba(15,23,42,0.14)",
  py: 0.5,
});

function MenuRow({
  icon,
  label,
  onClick,
  onMouseEnter,
  disabled,
  hasSubmenu,
  secondary,
}: {
  icon: React.ReactNode;
  label: string;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  onMouseEnter?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  hasSubmenu?: boolean;
  secondary?: string;
}) {
  return (
    <MenuItem
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      disabled={disabled}
      sx={{ py: 0.85, minHeight: 36 }}
    >
      <ListItemIcon sx={{ minWidth: 32, color: "text.secondary" }}>{icon}</ListItemIcon>
      <ListItemText
        primary={label}
        secondary={secondary}
        primaryTypographyProps={{ fontSize: "0.875rem", fontWeight: 500 }}
        secondaryTypographyProps={{ fontSize: "0.7rem", sx: { mt: 0.25 } }}
      />
      {hasSubmenu ? <ChevronRight sx={{ fontSize: 18, color: "text.disabled", ml: 0.5 }} /> : null}
    </MenuItem>
  );
}

function SubMenuItem({
  icon,
  label,
  onClick,
  onMouseEnter,
  disabled,
  hasSubmenu,
}: {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  onMouseEnter?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  hasSubmenu?: boolean;
}) {
  return (
    <MenuItem onClick={onClick} onMouseEnter={onMouseEnter} disabled={disabled} sx={{ py: 0.75, minHeight: 34 }}>
      <ListItemIcon sx={{ minWidth: 32, color: "text.secondary" }}>{icon}</ListItemIcon>
      <ListItemText primary={label} primaryTypographyProps={{ fontSize: "0.875rem" }} />
      {hasSubmenu ? <ChevronRight sx={{ fontSize: 18, color: "text.disabled" }} /> : null}
    </MenuItem>
  );
}

export default function SpaceContextMenu({ anchorPosition, target, onClose, onAction }: Props) {
  const theme = useTheme();
  const open = Boolean(anchorPosition && target);
  const builtin = !!target?.isBuiltin;

  const [createAnchor, setCreateAnchor] = React.useState<HTMLElement | null>(null);
  const [moreAnchor, setMoreAnchor] = React.useState<HTMLElement | null>(null);
  const [importsAnchor, setImportsAnchor] = React.useState<HTMLElement | null>(null);
  const [templatesAnchor, setTemplatesAnchor] = React.useState<HTMLElement | null>(null);
  const [importSubAnchor, setImportSubAnchor] = React.useState<HTMLElement | null>(null);
  const [billableAnchor, setBillableAnchor] = React.useState<HTMLElement | null>(null);

  const clearSubAnchors = () => {
    setCreateAnchor(null);
    setMoreAnchor(null);
    setImportsAnchor(null);
    setTemplatesAnchor(null);
    setImportSubAnchor(null);
    setBillableAnchor(null);
  };

  const closeAll = () => {
    clearSubAnchors();
    onClose();
  };

  const run = (action: SpaceMenuAction) => {
    if (!target) return;
    clearSubAnchors();
    onAction(action, target);
    onClose();
  };

  const openSub = (
    key: "create" | "more" | "imports" | "templates" | "importSub" | "billable",
    el: HTMLElement
  ) => {
    setCreateAnchor(key === "create" ? el : null);
    setMoreAnchor(key === "more" ? el : null);
    setImportsAnchor(key === "imports" ? el : null);
    setTemplatesAnchor(key === "templates" ? el : null);
    setImportSubAnchor(key === "importSub" ? el : null);
    setBillableAnchor(key === "billable" ? el : null);
  };

  const subPaper = submenuPaperSx(theme.palette.mode);

  return (
    <>
      <Menu
        open={open}
        onClose={closeAll}
        anchorReference="anchorPosition"
        anchorPosition={anchorPosition ?? undefined}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{
          paper: {
            sx: {
              width: 280,
              borderRadius: 2,
              boxShadow: theme.palette.mode === "dark" ? "0 12px 40px rgba(0,0,0,0.5)" : "0 8px 32px rgba(15,23,42,0.14)",
              py: 0.5,
            },
          },
        }}
      >
        <MenuRow icon={<DriveFileRenameOutline sx={{ fontSize: 20 }} />} label="Rename" onClick={() => run({ type: "rename" })} disabled={builtin} />
        <MenuRow icon={<LinkIcon sx={{ fontSize: 20 }} />} label="Copy link" onClick={() => run({ type: "copy-link" })} />

        <Divider sx={{ my: 0.5 }} />

        <MenuRow
          icon={<Add sx={{ fontSize: 20 }} />}
          label="Create new"
          hasSubmenu
          disabled={builtin}
          onMouseEnter={(e) => openSub("create", e.currentTarget)}
        />
        <MenuRow
          icon={<Palette sx={{ fontSize: 20 }} />}
          label="Color & Icon"
          onClick={() => run({ type: "color-icon" })}
          disabled={builtin}
        />
        <MenuRow icon={<Bolt sx={{ fontSize: 20 }} />} label="Automations" onClick={() => run({ type: "automations" })} disabled={builtin} />
        <MenuRow icon={<Apps sx={{ fontSize: 20 }} />} label="ClickApps" disabled />
        <MenuRow icon={<Checklist sx={{ fontSize: 20 }} />} label="Custom Fields" onClick={() => run({ type: "custom-fields" })} />
        <MenuRow icon={<Circle sx={{ fontSize: 20 }} />} label="Task statuses" onClick={() => run({ type: "task-statuses" })} />
        <MenuRow icon={<MoreHoriz sx={{ fontSize: 20 }} />} label="More" hasSubmenu onMouseEnter={(e) => openSub("more", e.currentTarget)} />

        <Divider sx={{ my: 0.5 }} />

        <MenuRow
          icon={<FileUpload sx={{ fontSize: 20 }} />}
          label="Imports"
          hasSubmenu
          disabled={builtin}
          onMouseEnter={(e) => openSub("imports", e.currentTarget)}
        />
        <MenuRow
          icon={<AutoAwesome sx={{ fontSize: 20 }} />}
          label="Templates"
          hasSubmenu
          disabled={builtin}
          onMouseEnter={(e) => openSub("templates", e.currentTarget)}
        />

        <Divider sx={{ my: 0.5 }} />

        <MenuItem onClick={() => run({ type: "hide-space" })} disabled={builtin} sx={{ py: 0.85, alignItems: "flex-start", flexDirection: "column" }}>
          <Box sx={{ display: "flex", width: "100%", alignItems: "center" }}>
            <ListItemIcon sx={{ minWidth: 32, color: "text.secondary" }}>
              <VisibilityOff sx={{ fontSize: 20 }} />
            </ListItemIcon>
            <ListItemText primary="Hide Space" primaryTypographyProps={{ fontSize: "0.875rem", fontWeight: 500 }} />
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ pl: 4.5, pr: 1, lineHeight: 1.35, display: "block" }}>
            You&apos;ll retain access to this Space, but it won&apos;t show in your sidebar
          </Typography>
        </MenuItem>

        <MenuRow icon={<ContentCopy sx={{ fontSize: 20 }} />} label="Duplicate" onClick={() => run({ type: "duplicate" })} disabled={builtin} />
        <MenuRow
          icon={<Inventory2 sx={{ fontSize: 20 }} />}
          label={target?.archived ? "Unarchive" : "Archive"}
          onClick={() => run({ type: "archive" })}
          disabled={builtin}
        />
        <MenuRow icon={<DeleteOutline sx={{ fontSize: 20 }} />} label="Delete" onClick={() => run({ type: "delete" })} disabled={builtin} />

        <Divider sx={{ my: 0.75 }} />

        <Box sx={{ px: 1.25, pb: 1 }}>
          <Button
            fullWidth
            variant="contained"
            startIcon={<Security />}
            onClick={() => run({ type: "sharing" })}
            sx={{
              textTransform: "none",
              fontWeight: 700,
              borderRadius: 1.5,
              py: 1,
              background: "linear-gradient(135deg, #7c3aed 0%, #6366f1 100%)",
              "&:hover": { background: "linear-gradient(135deg, #6d28d9 0%, #4f46e5 100%)" },
            }}
          >
            Sharing & Permissions
          </Button>
        </Box>
      </Menu>

      {/* Create new */}
      <Menu
        anchorEl={createAnchor}
        open={Boolean(createAnchor)}
        onClose={() => setCreateAnchor(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: subPaper } }}
        MenuListProps={{ onMouseLeave: () => setCreateAnchor(null) }}
      >
        <SubMenuItem icon={<FormatListBulleted fontSize="small" />} label="List" onClick={() => run({ type: "create-new", item: "list" })} />
        <SubMenuItem icon={<Article fontSize="small" />} label="Doc" onClick={() => run({ type: "create-new", item: "doc" })} />
        <SubMenuItem icon={<DynamicForm fontSize="small" />} label="Form" onClick={() => run({ type: "create-new", item: "form" })} />
        <SubMenuItem icon={<Dashboard fontSize="small" />} label="Dashboard" onClick={() => run({ type: "create-new", item: "dashboard" })} />
        <SubMenuItem icon={<Gesture fontSize="small" />} label="Whiteboard" onClick={() => run({ type: "create-new", item: "whiteboard" })} />
        <Divider />
        <SubMenuItem icon={<CreateNewFolder fontSize="small" />} label="Folder" onClick={() => run({ type: "create-new", item: "folder" })} />
        <Divider />
        <SubMenuItem icon={<AutoAwesome fontSize="small" />} label="From template" onClick={() => run({ type: "create-new", item: "from-template" })} />
        <SubMenuItem
          icon={<FileUpload fontSize="small" />}
          label="Import"
          hasSubmenu
          onMouseEnter={(e) => openSub("importSub", e.currentTarget)}
        />
      </Menu>

      {/* Import (under Create new) */}
      <Menu
        anchorEl={importSubAnchor}
        open={Boolean(importSubAnchor)}
        onClose={() => setImportSubAnchor(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: subPaper } }}
        MenuListProps={{ onMouseLeave: () => setImportSubAnchor(null) }}
      >
        <SubMenuItem icon={<UploadFile fontSize="small" />} label="CSV" onClick={() => run({ type: "import", item: "csv" })} />
        <SubMenuItem icon={<CloudUpload fontSize="small" />} label="ClickUp" onClick={() => run({ type: "import", item: "clickup" })} />
        <SubMenuItem icon={<CloudUpload fontSize="small" />} label="Notion" onClick={() => run({ type: "import", item: "notion" })} />
        <SubMenuItem icon={<CloudUpload fontSize="small" />} label="Asana" onClick={() => run({ type: "import", item: "asana" })} />
      </Menu>

      {/* More */}
      <Menu
        anchorEl={moreAnchor}
        open={Boolean(moreAnchor)}
        onClose={() => setMoreAnchor(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: subPaper } }}
        MenuListProps={{ onMouseLeave: () => setMoreAnchor(null) }}
      >
        <SubMenuItem icon={<Settings fontSize="small" />} label="All Space settings" onClick={() => run({ type: "more", item: "space-settings" })} disabled={builtin} />
        <Divider />
        <SubMenuItem icon={<Badge fontSize="small" />} label="Customize Task IDs" onClick={() => run({ type: "more", item: "task-ids" })} disabled={builtin} />
        <SubMenuItem
          icon={<AttachMoney fontSize="small" />}
          label="Billable Time Tracking"
          hasSubmenu
          disabled={builtin}
          onMouseEnter={(e) => openSub("billable", e.currentTarget)}
        />
        <SubMenuItem icon={<SortByAlpha fontSize="small" />} label="Sort items A to Z" onClick={() => run({ type: "more", item: "sort-a-z" })} disabled={builtin} />
      </Menu>

      {/* Billable Time Tracking */}
      <Menu
        anchorEl={billableAnchor}
        open={Boolean(billableAnchor)}
        onClose={() => setBillableAnchor(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: subPaper } }}
        MenuListProps={{ onMouseLeave: () => setBillableAnchor(null) }}
      >
        <SubMenuItem icon={<AttachMoney fontSize="small" />} label="Enable tracking" onClick={() => run({ type: "more", item: "billable-tracking" })} />
        <SubMenuItem icon={<Settings fontSize="small" />} label="Tracking settings" onClick={() => run({ type: "more", item: "billable-settings" })} />
      </Menu>

      {/* Imports (top-level) */}
      <Menu
        anchorEl={importsAnchor}
        open={Boolean(importsAnchor)}
        onClose={() => setImportsAnchor(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: subPaper } }}
        MenuListProps={{ onMouseLeave: () => setImportsAnchor(null) }}
      >
        <SubMenuItem icon={<UploadFile fontSize="small" />} label="CSV" onClick={() => run({ type: "import", item: "csv" })} />
        <SubMenuItem icon={<CloudUpload fontSize="small" />} label="ClickUp" onClick={() => run({ type: "import", item: "clickup" })} />
        <SubMenuItem icon={<CloudUpload fontSize="small" />} label="Notion" onClick={() => run({ type: "import", item: "notion" })} />
        <SubMenuItem icon={<CloudUpload fontSize="small" />} label="Asana" onClick={() => run({ type: "import", item: "asana" })} />
      </Menu>

      {/* Templates */}
      <Menu
        anchorEl={templatesAnchor}
        open={Boolean(templatesAnchor)}
        onClose={() => setTemplatesAnchor(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: subPaper } }}
        MenuListProps={{ onMouseLeave: () => setTemplatesAnchor(null) }}
      >
        <SubMenuItem icon={<AutoAwesome fontSize="small" />} label="Browse templates" onClick={() => run({ type: "template", item: "browse" })} />
        <SubMenuItem icon={<Description fontSize="small" />} label="Save as template" onClick={() => run({ type: "template", item: "save-current" })} />
      </Menu>
    </>
  );
}
