import React from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { AddCircleOutline, CheckCircleOutline, DeleteOutline } from "@mui/icons-material";
import { useParams } from "react-router-dom";
import { clientsApi, teamsApi } from "../utils/api";
import { CURRENCY_DETAILS } from "../utils/invoiceCurrency";

const STAGES = [
  "Lead",
  "Qualified",
  "Proposal Sent",
  "Negotiation",
  "Won",
  "Lost",
] as const;
const STAGE_COLORS: Record<Stage, { header: string; soft: string; border: string }> = {
  Lead: { header: "#6366F1", soft: "rgba(99,102,241,0.12)", border: "rgba(99,102,241,0.32)" },
  Qualified: { header: "#F59E0B", soft: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.32)" },
  "Proposal Sent": { header: "#8B5CF6", soft: "rgba(139,92,246,0.12)", border: "rgba(139,92,246,0.32)" },
  Negotiation: { header: "#14B8A6", soft: "rgba(20,184,166,0.12)", border: "rgba(20,184,166,0.32)" },
  Won: { header: "#10B981", soft: "rgba(16,185,129,0.12)", border: "rgba(16,185,129,0.32)" },
  Lost: { header: "#EF4444", soft: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.32)" },
};

type Stage = (typeof STAGES)[number];

type DealCard = {
  id: string;
  clientName: string;
  clientId?: string;
  dealValue: number;
  contactName: string;
  daysInStage: number;
  assignedUser: string;
  tag: string;
  createdAt: string;
  stage: Stage;
};

const initialDeals: DealCard[] = [
  { id: "d1", clientName: "Acme Corp", dealValue: 18000, contactName: "Sarah Lee", daysInStage: 3, assignedUser: "Badar F.", tag: "SaaS", createdAt: "2026-04-01", stage: "Lead" },
  { id: "d2", clientName: "Nova Media", dealValue: 9500, contactName: "Ali Khan", daysInStage: 5, assignedUser: "Badar F.", tag: "Marketing", createdAt: "2026-04-03", stage: "Qualified" },
  { id: "d3", clientName: "Vertex Labs", dealValue: 22000, contactName: "Hina Tariq", daysInStage: 2, assignedUser: "AZ", tag: "Enterprise", createdAt: "2026-04-06", stage: "Proposal Sent" },
  { id: "d4", clientName: "Dentia", dealValue: 14000, contactName: "Tahir", daysInStage: 7, assignedUser: "AZ", tag: "Healthcare", createdAt: "2026-04-02", stage: "Negotiation" },
];

type ContactForm = {
  key: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  mobile: string;
  jobTitle: string;
  isPrimaryContact: boolean;
  isBillingContact: boolean;
};

const PAYMENT_TERMS = [
  { value: "NET_7", label: "Net 7" },
  { value: "NET_15", label: "Net 15" },
  { value: "NET_30", label: "Net 30" },
  { value: "NET_60", label: "Net 60" },
  { value: "DUE_ON_RECEIPT", label: "Due on receipt" },
];

const CURRENCY_CODES = Object.keys(CURRENCY_DETAILS);

const emptyContact = (primary: boolean): ContactForm => ({
  key: `k-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  mobile: "",
  jobTitle: "",
  isPrimaryContact: primary,
  isBillingContact: primary,
});

function storageKey(spaceName: string, fileName: string) {
  return `kanban:${spaceName}:${fileName}`;
}

export default function KanbanBoard() {
  const params = useParams<{ spaceName: string; fileName: string }>();
  const spaceName = decodeURIComponent(params.spaceName || "Sales");
  const fileName = decodeURIComponent(params.fileName || "Kanban Board");
  const key = storageKey(spaceName, fileName);

  const [deals, setDeals] = React.useState<DealCard[]>(() => {
    const raw = localStorage.getItem(key);
    if (!raw) return initialDeals;
    try {
      return JSON.parse(raw) as DealCard[];
    } catch {
      return initialDeals;
    }
  });

  React.useEffect(() => {
    localStorage.setItem(key, JSON.stringify(deals));
  }, [deals, key]);

  const [assigneeFilter, setAssigneeFilter] = React.useState("ALL");
  const [tagFilter, setTagFilter] = React.useState("ALL");
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [clients, setClients] = React.useState<any[]>([]);
  const [editingDeal, setEditingDeal] = React.useState<DealCard | null>(null);
  const [editClientId, setEditClientId] = React.useState("");
  const [editError, setEditError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [openAddCardDialog, setOpenAddCardDialog] = React.useState(false);
  const [teamMembers, setTeamMembers] = React.useState<Array<{ id: string; name?: string | null; email?: string | null }>>([]);
  const [cardMeta, setCardMeta] = React.useState({
    stage: "Lead" as Stage,
    dealValue: "0",
    daysInStage: "0",
    assignedUser: "",
    tag: "",
    createdAt: new Date().toISOString().slice(0, 10),
  });
  const [formData, setFormData] = React.useState({
    displayName: "",
    clientType: "COMPANY" as "COMPANY" | "INDIVIDUAL",
    status: "PROSPECT" as "PROSPECT" | "ACTIVE" | "INACTIVE",
    billingStreet: "",
    billingCity: "",
    billingCountry: "",
    billingPostalCode: "",
    defaultCurrency: "USD",
    paymentTerms: "NET_30",
    chargeTax: true,
    taxNumber: "",
    defaultTaxRate: "",
    website: "",
    industry: "",
    internalNotes: "",
    clientSince: "",
    tags: [] as string[],
    contacts: [emptyContact(true)] as ContactForm[],
  });
  const [tagInput, setTagInput] = React.useState("");

  const assignees = React.useMemo(
    () => Array.from(new Set(deals.map((d) => d.assignedUser))).sort(),
    [deals]
  );
  const tags = React.useMemo(
    () => Array.from(new Set(deals.map((d) => d.tag))).sort(),
    [deals]
  );

  const filteredDeals = deals.filter((d) => {
    if (assigneeFilter !== "ALL" && d.assignedUser !== assigneeFilter) return false;
    if (tagFilter !== "ALL" && d.tag !== tagFilter) return false;
    if (fromDate && d.createdAt < fromDate) return false;
    if (toDate && d.createdAt > toDate) return false;
    return true;
  });

  const onDropToStage = (stage: Stage, dealId: string) => {
    setDeals((prev) => prev.map((d) => (d.id === dealId ? { ...d, stage, daysInStage: 0 } : d)));
  };

  React.useEffect(() => {
    clientsApi.list().then(setClients).catch(() => setClients([]));
    teamsApi
      .list()
      .then((teams) => {
        const map = new Map<string, { id: string; name?: string | null; email?: string | null }>();
        teams.forEach((t: any) => {
          (t.members || []).forEach((m: any) => {
            const u = m.user;
            if (u?.id && !map.has(u.id)) {
              map.set(u.id, { id: u.id, name: u.name || null, email: u.email || null });
            }
          });
        });
        setTeamMembers(Array.from(map.values()));
      })
      .catch(() => setTeamMembers([]));
  }, []);

  const resetClientForm = React.useCallback(() => {
    setFormData({
      displayName: "",
      clientType: "COMPANY",
      status: "PROSPECT",
      billingStreet: "",
      billingCity: "",
      billingCountry: "",
      billingPostalCode: "",
      defaultCurrency: "USD",
      paymentTerms: "NET_30",
      chargeTax: true,
      taxNumber: "",
      defaultTaxRate: "",
      website: "",
      industry: "",
      internalNotes: "",
      clientSince: "",
      tags: [],
      contacts: [emptyContact(true)],
    });
    setTagInput("");
  }, []);

  const toClientPayload = React.useCallback(() => ({
    displayName: formData.displayName.trim(),
    clientType: formData.clientType,
    status: formData.status,
    billingStreet: formData.billingStreet.trim(),
    billingCity: formData.billingCity.trim(),
    billingCountry: formData.billingCountry.trim(),
    billingPostalCode: formData.billingPostalCode.trim(),
    defaultCurrency: formData.defaultCurrency || null,
    paymentTerms: formData.paymentTerms,
    chargeTax: formData.chargeTax,
    taxNumber: formData.taxNumber.trim() || null,
    defaultTaxRate: formData.defaultTaxRate.trim() ? parseFloat(formData.defaultTaxRate) : null,
    website: formData.website.trim() || null,
    industry: formData.industry.trim() || null,
    internalNotes: formData.internalNotes.trim() || null,
    clientSince: formData.clientSince || null,
    tags: formData.tags.join(","),
    contacts: formData.contacts.map((r) => ({
      firstName: r.firstName.trim(),
      lastName: r.lastName.trim(),
      email: r.email.trim(),
      phone: r.phone.trim() || null,
      mobile: r.mobile.trim() || null,
      jobTitle: r.jobTitle.trim() || null,
      isPrimaryContact: r.isPrimaryContact,
      isBillingContact: r.isBillingContact,
    })),
  }), [formData]);

  const openClientEditor = async (deal: DealCard) => {
    setEditingDeal(deal);
    setEditError(null);
    const linked =
      deal.clientId ||
      clients.find((c) => String(c.displayName || "").toLowerCase() === deal.clientName.toLowerCase())?.id ||
      "";
    setEditClientId(linked);
    if (!linked) {
      setEditError("No linked client found for this card. Select a client first.");
      return;
    }
    try {
      const c = await clientsApi.get(linked);
      setFormData({
        displayName: c.displayName || "",
        clientType: c.clientType || "COMPANY",
        status: c.status || "PROSPECT",
        billingStreet: c.billingStreet || "",
        billingCity: c.billingCity || "",
        billingCountry: c.billingCountry || "",
        billingPostalCode: c.billingPostalCode || "",
        defaultCurrency: c.defaultCurrency || "USD",
        paymentTerms: c.paymentTerms || "NET_30",
        chargeTax: Boolean(c.chargeTax),
        taxNumber: c.taxNumber || "",
        defaultTaxRate: c.defaultTaxRate == null ? "" : String(c.defaultTaxRate),
        website: c.website || "",
        industry: c.industry || "",
        internalNotes: c.internalNotes || "",
        clientSince: c.clientSince ? String(c.clientSince).slice(0, 10) : "",
        tags: String(c.tags || "")
          .split(",")
          .map((t: string) => t.trim())
          .filter(Boolean),
        contacts:
          c.contacts?.length > 0
            ? c.contacts.map((row: any, idx: number) => ({
                key: row.id || `c-${idx}`,
                firstName: row.firstName || "",
                lastName: row.lastName || "",
                email: row.email || "",
                phone: row.phone || "",
                mobile: row.mobile || "",
                jobTitle: row.jobTitle || "",
                isPrimaryContact: Boolean(row.isPrimaryContact),
                isBillingContact: Boolean(row.isBillingContact),
              }))
            : [emptyContact(true)],
      });
    } catch (err: any) {
      setEditError(err?.message || "Failed to load client");
    }
  };

  const saveClientEdits = async () => {
    if (!editClientId) return;
    setSaving(true);
    setEditError(null);
    try {
      await clientsApi.update(editClientId, {
        ...toClientPayload(),
      });
      setDeals((prev) =>
        prev.map((d) =>
          d.id === editingDeal?.id
            ? {
                ...d,
                clientId: editClientId,
                clientName: formData.displayName.trim() || d.clientName,
                contactName:
                  formData.contacts.find((c) => c.isPrimaryContact)?.firstName ||
                  formData.contacts[0]?.firstName ||
                  d.contactName,
              }
            : d
        )
      );
      setEditingDeal(null);
    } catch (err: any) {
      setEditError(err?.message || "Failed to save client");
    } finally {
      setSaving(false);
    }
  };

  const handleTickAddClient = async (deal: DealCard) => {
    if (deal.clientId) return;
    const confirmed = window.confirm(
      `Add this card as a new client?\n\nClient: ${deal.clientName}\nContact: ${deal.contactName}`
    );
    if (!confirmed) return;
    setActionError(null);
    try {
      const [firstName = "Client", ...rest] = (deal.contactName || "").trim().split(/\s+/);
      const lastName = rest.join(" ") || "Contact";
      const created = await clientsApi.create({
        displayName: deal.clientName,
        clientType: "COMPANY",
        status: "PROSPECT",
        billingStreet: "",
        billingCity: "",
        billingCountry: "",
        billingPostalCode: "",
        defaultCurrency: "USD",
        paymentTerms: "NET_30",
        chargeTax: true,
        tags: deal.tag || "",
        contacts: [
          {
            firstName,
            lastName,
            email: `${deal.clientName.toLowerCase().replace(/[^a-z0-9]+/g, "")}@example.com`,
            phone: null,
            mobile: null,
            jobTitle: null,
            isPrimaryContact: true,
            isBillingContact: true,
          },
        ],
      });
      const updatedClients = await clientsApi.list();
      setClients(updatedClients);
      setDeals((prev) => prev.map((d) => (d.id === deal.id ? { ...d, clientId: created.id } : d)));
    } catch (err: any) {
      setActionError(err?.message || "Failed to add client from card");
    }
  };

  const handleAddCardWithClient = async () => {
    setActionError(null);
    if (!formData.displayName.trim()) {
      setActionError("Display name is required");
      return;
    }
    try {
      const created = await clientsApi.create({ ...toClientPayload() });
      const updatedClients = await clientsApi.list();
      setClients(updatedClients);
      const primary = formData.contacts.find((c) => c.isPrimaryContact) || formData.contacts[0];
      const newCard: DealCard = {
        id: `d-${Date.now()}`,
        clientId: created.id,
        clientName: formData.displayName.trim(),
        dealValue: Number(cardMeta.dealValue || 0),
        contactName: `${primary?.firstName || ""} ${primary?.lastName || ""}`.trim() || "Contact",
        daysInStage: Number(cardMeta.daysInStage || 0),
        assignedUser: cardMeta.assignedUser || "Unassigned",
        tag: cardMeta.tag || "General",
        createdAt: cardMeta.createdAt || new Date().toISOString().slice(0, 10),
        stage: cardMeta.stage,
      };
      setDeals((prev) => [newCard, ...prev]);
      setOpenAddCardDialog(false);
      resetClientForm();
      setCardMeta({
        stage: "Lead",
        dealValue: "0",
        daysInStage: "0",
        assignedUser: "",
        tag: "",
        createdAt: new Date().toISOString().slice(0, 10),
      });
    } catch (err: any) {
      setActionError(err?.message || "Failed to create card/client");
    }
  };

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} sx={{ color: "#0f172a", mb: 0.5 }}>
        {fileName}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Space: {spaceName} · Kanban board view
      </Typography>
      {actionError ? (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      ) : null}

      <Paper
        variant="outlined"
        sx={{
          p: 2,
          borderColor: "rgba(99,102,241,0.2)",
          background: "linear-gradient(135deg, rgba(238,242,255,0.9), rgba(240,253,250,0.7))",
          mb: 2,
        }}
      >
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
          <TextField select size="small" label="Assignee" value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)}>
            <MenuItem value="ALL">All assignees</MenuItem>
            {assignees.map((a) => (
              <MenuItem key={a} value={a}>
                {a}
              </MenuItem>
            ))}
          </TextField>
          <TextField select size="small" label="Tag" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}>
            <MenuItem value="ALL">All tags</MenuItem>
            {tags.map((t) => (
              <MenuItem key={t} value={t}>
                {t}
              </MenuItem>
            ))}
          </TextField>
          <TextField size="small" type="date" label="From" value={fromDate} onChange={(e) => setFromDate(e.target.value)} InputLabelProps={{ shrink: true }} />
          <TextField size="small" type="date" label="To" value={toDate} onChange={(e) => setToDate(e.target.value)} InputLabelProps={{ shrink: true }} />
          <Box sx={{ flex: 1 }} />
          <Button
            variant="contained"
            onClick={() => {
              resetClientForm();
              setOpenAddCardDialog(true);
            }}
          >
            Add Card
          </Button>
        </Stack>
      </Paper>

      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(240px, 1fr))", gap: 1.5, overflowX: "auto", pb: 1 }}>
        {STAGES.map((stage) => {
          const c = STAGE_COLORS[stage];
          const columnDeals = filteredDeals.filter((d) => d.stage === stage);
          return (
            <Paper
              key={stage}
              variant="outlined"
              sx={{
                p: 1.25,
                borderColor: c.border,
                bgcolor: c.soft,
                minHeight: 460,
                boxShadow: "0 6px 16px rgba(15,23,42,0.06)",
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/plain");
                if (id) onDropToStage(stage, id);
              }}
            >
              <Typography
                variant="subtitle2"
                sx={{
                  mb: 1,
                  fontWeight: 800,
                  color: "#fff",
                  bgcolor: c.header,
                  px: 1.1,
                  py: 0.6,
                  borderRadius: 1.5,
                  display: "inline-block",
                }}
              >
                {stage} ({columnDeals.length})
              </Typography>
              <Stack spacing={1}>
                {columnDeals.map((deal) => (
                  <Paper
                    key={deal.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", deal.id)}
                    variant="outlined"
                    onClick={() => openClientEditor(deal)}
                    sx={{
                      p: 1.25,
                      borderColor: c.border,
                      cursor: "grab",
                      bgcolor: "#fff",
                      borderLeft: `4px solid ${c.header}`,
                      boxShadow: "0 8px 18px rgba(15,23,42,0.08)",
                      transition: "transform 0.15s ease, box-shadow 0.15s ease",
                      "&:hover": { transform: "translateY(-1px)", boxShadow: "0 12px 22px rgba(15,23,42,0.12)" },
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 0.75, mb: 0.3 }}>
                      <Typography variant="body2" fontWeight={700}>
                        {deal.clientName}
                      </Typography>
                      <IconButton
                        size="small"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTickAddClient(deal);
                        }}
                        sx={{
                          mt: -0.25,
                          color: deal.clientId ? "#16a34a" : c.header,
                          bgcolor: deal.clientId ? "rgba(22,163,74,0.12)" : "transparent",
                        }}
                        title={deal.clientId ? "Added to client" : "Add as new client"}
                      >
                        <CheckCircleOutline sx={{ fontSize: 18 }} />
                      </IconButton>
                    </Box>
                    <Typography variant="caption" color="text.secondary" display="block">
                      Deal value: ${deal.dealValue.toLocaleString()}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      Contact: {deal.contactName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      Days in stage: {deal.daysInStage}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.6 }}>
                      Assigned: {deal.assignedUser}
                    </Typography>
                    <Chip
                      size="small"
                      label={deal.tag}
                      sx={{ bgcolor: c.soft, color: c.header, border: `1px solid ${c.border}`, fontWeight: 700 }}
                    />
                    {deal.clientId ? (
                      <Typography variant="caption" sx={{ display: "block", mt: 0.6, color: "#16a34a", fontWeight: 700 }}>
                        Added to client
                      </Typography>
                    ) : null}
                  </Paper>
                ))}
              </Stack>
            </Paper>
          );
        })}
      </Box>

      <Dialog open={Boolean(editingDeal)} onClose={() => setEditingDeal(null)} maxWidth="md" fullWidth>
        <DialogTitle>Edit Client from Deal Card</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 1 }}>
            {editError ? <Typography color="error.main">{editError}</Typography> : null}
            <TextField
              select
              size="small"
              label="Linked client"
              value={editClientId}
              onChange={async (e) => {
                const id = e.target.value;
                setEditClientId(id);
                if (!id) return;
                const c = await clientsApi.get(id);
                setFormData((prev) => ({ ...prev, displayName: c.displayName || prev.displayName }));
              }}
            >
              {clients.map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.displayName}
                </MenuItem>
              ))}
            </TextField>
            <TextField label="Company / display name" size="small" value={formData.displayName} onChange={(e) => setFormData({ ...formData, displayName: e.target.value })} />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField select fullWidth size="small" label="Client type" value={formData.clientType} onChange={(e) => setFormData({ ...formData, clientType: e.target.value as any })}>
                <MenuItem value="COMPANY">Company</MenuItem>
                <MenuItem value="INDIVIDUAL">Individual</MenuItem>
              </TextField>
              <TextField select fullWidth size="small" label="Status" value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}>
                <MenuItem value="PROSPECT">Prospect</MenuItem>
                <MenuItem value="ACTIVE">Active</MenuItem>
                <MenuItem value="INACTIVE">Inactive</MenuItem>
              </TextField>
            </Stack>
            <TextField label="Street" size="small" value={formData.billingStreet} onChange={(e) => setFormData({ ...formData, billingStreet: e.target.value })} />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField fullWidth label="City" size="small" value={formData.billingCity} onChange={(e) => setFormData({ ...formData, billingCity: e.target.value })} />
              <TextField fullWidth label="Postal code" size="small" value={formData.billingPostalCode} onChange={(e) => setFormData({ ...formData, billingPostalCode: e.target.value })} />
            </Stack>
            <TextField label="Country" size="small" value={formData.billingCountry} onChange={(e) => setFormData({ ...formData, billingCountry: e.target.value })} />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField select fullWidth size="small" label="Default currency" value={formData.defaultCurrency} onChange={(e) => setFormData({ ...formData, defaultCurrency: e.target.value })}>
                {CURRENCY_CODES.map((c) => (
                  <MenuItem key={c} value={c}>
                    {CURRENCY_DETAILS[c]?.label ?? c}
                  </MenuItem>
                ))}
              </TextField>
              <TextField select fullWidth size="small" label="Default payment terms" value={formData.paymentTerms} onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}>
                {PAYMENT_TERMS.map((pt) => (
                  <MenuItem key={pt.value} value={pt.value}>
                    {pt.label}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
            <TextField size="small" label="Tax number / VAT / NTN" value={formData.taxNumber} onChange={(e) => setFormData({ ...formData, taxNumber: e.target.value })} />
            <TextField size="small" type="number" label="Default tax rate (%)" value={formData.defaultTaxRate} onChange={(e) => setFormData({ ...formData, defaultTaxRate: e.target.value })} />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField fullWidth size="small" label="Website" value={formData.website} onChange={(e) => setFormData({ ...formData, website: e.target.value })} />
              <TextField fullWidth size="small" label="Industry" value={formData.industry} onChange={(e) => setFormData({ ...formData, industry: e.target.value })} />
            </Stack>
            <TextField size="small" type="date" label="Client since" value={formData.clientSince} onChange={(e) => setFormData({ ...formData, clientSince: e.target.value })} InputLabelProps={{ shrink: true }} />
            <TextField size="small" multiline minRows={2} label="Internal notes" value={formData.internalNotes} onChange={(e) => setFormData({ ...formData, internalNotes: e.target.value })} />
            <FormControlLabel control={<Checkbox checked={formData.chargeTax} onChange={(e) => setFormData({ ...formData, chargeTax: e.target.checked })} />} label="Charge tax on invoices (default)" />

            <TextField
              size="small"
              label="Add tag"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const t = tagInput.trim();
                  if (t && !formData.tags.includes(t)) {
                    setFormData({ ...formData, tags: [...formData.tags, t] });
                    setTagInput("");
                  }
                }
              }}
            />
            <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
              {formData.tags.map((tag) => (
                <Chip key={tag} label={tag} size="small" onDelete={() => setFormData({ ...formData, tags: formData.tags.filter((x) => x !== tag) })} />
              ))}
            </Box>

            <Typography variant="subtitle2">Contacts</Typography>
            {formData.contacts.map((row, idx) => (
              <Paper key={row.key} variant="outlined" sx={{ p: 1.25, borderColor: "#e8eaed" }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="body2">Contact {idx + 1}</Typography>
                  {formData.contacts.length > 1 ? (
                    <IconButton size="small" onClick={() => setFormData((prev) => ({ ...prev, contacts: prev.contacts.filter((x) => x.key !== row.key) }))}>
                      <DeleteOutline fontSize="small" />
                    </IconButton>
                  ) : null}
                </Stack>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                  <TextField size="small" label="First name" value={row.firstName} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, firstName: e.target.value } : c)) }))} />
                  <TextField size="small" label="Last name" value={row.lastName} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, lastName: e.target.value } : c)) }))} />
                </Stack>
                <TextField fullWidth size="small" label="Email" value={row.email} sx={{ mt: 1 }} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, email: e.target.value } : c)) }))} />
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1 }}>
                  <TextField size="small" label="Phone" value={row.phone} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, phone: e.target.value } : c)) }))} />
                  <TextField size="small" label="Mobile" value={row.mobile} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, mobile: e.target.value } : c)) }))} />
                </Stack>
                <TextField fullWidth size="small" label="Job title" sx={{ mt: 1 }} value={row.jobTitle} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, jobTitle: e.target.value } : c)) }))} />
                <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
                  <FormControlLabel control={<Checkbox checked={row.isPrimaryContact} onChange={() => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => ({ ...c, isPrimaryContact: c.key === row.key })) }))} />} label="Primary" />
                  <FormControlLabel control={<Checkbox checked={row.isBillingContact} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, isBillingContact: e.target.checked } : c)) }))} />} label="Billing" />
                </Stack>
              </Paper>
            ))}
            <Button
              startIcon={<AddCircleOutline />}
              onClick={() =>
                setFormData((prev) => ({
                  ...prev,
                  contacts: [...prev.contacts, emptyContact(false)],
                }))
              }
            >
              Add contact
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditingDeal(null)}>Cancel</Button>
          <Button variant="contained" onClick={saveClientEdits} disabled={saving || !editClientId || !formData.displayName.trim()}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={openAddCardDialog} onClose={() => setOpenAddCardDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Add Card (Creates Client)</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 1 }}>
            <Typography variant="subtitle2">Card details</Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField select fullWidth size="small" label="Stage" value={cardMeta.stage} onChange={(e) => setCardMeta((p) => ({ ...p, stage: e.target.value as Stage }))}>
                {STAGES.map((s) => (
                  <MenuItem key={s} value={s}>{s}</MenuItem>
                ))}
              </TextField>
              <TextField fullWidth size="small" type="number" label="Deal value" value={cardMeta.dealValue} onChange={(e) => setCardMeta((p) => ({ ...p, dealValue: e.target.value }))} />
              <TextField fullWidth size="small" type="number" label="Days in stage" value={cardMeta.daysInStage} onChange={(e) => setCardMeta((p) => ({ ...p, daysInStage: e.target.value }))} />
            </Stack>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField
                select
                fullWidth
                size="small"
                label="Assigned user"
                value={cardMeta.assignedUser}
                onChange={(e) => setCardMeta((p) => ({ ...p, assignedUser: e.target.value }))}
              >
                <MenuItem value="">Select team member</MenuItem>
                {teamMembers.map((member) => {
                  const label = member.name || member.email || member.id;
                  return (
                    <MenuItem key={member.id} value={label}>
                      {label}
                    </MenuItem>
                  );
                })}
              </TextField>
              <TextField fullWidth size="small" label="Tag" value={cardMeta.tag} onChange={(e) => setCardMeta((p) => ({ ...p, tag: e.target.value }))} />
              <TextField fullWidth size="small" type="date" label="Created date" value={cardMeta.createdAt} onChange={(e) => setCardMeta((p) => ({ ...p, createdAt: e.target.value }))} InputLabelProps={{ shrink: true }} />
            </Stack>
            <Typography variant="subtitle2">Client details</Typography>
            <TextField label="Company / display name" size="small" value={formData.displayName} onChange={(e) => setFormData({ ...formData, displayName: e.target.value })} />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField select fullWidth size="small" label="Client type" value={formData.clientType} onChange={(e) => setFormData({ ...formData, clientType: e.target.value as any })}>
                <MenuItem value="COMPANY">Company</MenuItem>
                <MenuItem value="INDIVIDUAL">Individual</MenuItem>
              </TextField>
              <TextField select fullWidth size="small" label="Status" value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}>
                <MenuItem value="PROSPECT">Prospect</MenuItem>
                <MenuItem value="ACTIVE">Active</MenuItem>
                <MenuItem value="INACTIVE">Inactive</MenuItem>
              </TextField>
            </Stack>
            <TextField label="Street" size="small" value={formData.billingStreet} onChange={(e) => setFormData({ ...formData, billingStreet: e.target.value })} />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField fullWidth label="City" size="small" value={formData.billingCity} onChange={(e) => setFormData({ ...formData, billingCity: e.target.value })} />
              <TextField fullWidth label="Postal code" size="small" value={formData.billingPostalCode} onChange={(e) => setFormData({ ...formData, billingPostalCode: e.target.value })} />
            </Stack>
            <TextField label="Country" size="small" value={formData.billingCountry} onChange={(e) => setFormData({ ...formData, billingCountry: e.target.value })} />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField select fullWidth size="small" label="Default currency" value={formData.defaultCurrency} onChange={(e) => setFormData({ ...formData, defaultCurrency: e.target.value })}>
                {CURRENCY_CODES.map((c) => (
                  <MenuItem key={c} value={c}>
                    {CURRENCY_DETAILS[c]?.label ?? c}
                  </MenuItem>
                ))}
              </TextField>
              <TextField select fullWidth size="small" label="Default payment terms" value={formData.paymentTerms} onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}>
                {PAYMENT_TERMS.map((pt) => (
                  <MenuItem key={pt.value} value={pt.value}>
                    {pt.label}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
            <TextField size="small" label="Tax number / VAT / NTN" value={formData.taxNumber} onChange={(e) => setFormData({ ...formData, taxNumber: e.target.value })} />
            <TextField size="small" type="number" label="Default tax rate (%)" value={formData.defaultTaxRate} onChange={(e) => setFormData({ ...formData, defaultTaxRate: e.target.value })} />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField fullWidth size="small" label="Website" value={formData.website} onChange={(e) => setFormData({ ...formData, website: e.target.value })} />
              <TextField fullWidth size="small" label="Industry" value={formData.industry} onChange={(e) => setFormData({ ...formData, industry: e.target.value })} />
            </Stack>
            <TextField size="small" type="date" label="Client since" value={formData.clientSince} onChange={(e) => setFormData({ ...formData, clientSince: e.target.value })} InputLabelProps={{ shrink: true }} />
            <TextField size="small" multiline minRows={2} label="Internal notes" value={formData.internalNotes} onChange={(e) => setFormData({ ...formData, internalNotes: e.target.value })} />
            <FormControlLabel control={<Checkbox checked={formData.chargeTax} onChange={(e) => setFormData({ ...formData, chargeTax: e.target.checked })} />} label="Charge tax on invoices (default)" />
            <TextField
              size="small"
              label="Add tag"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const t = tagInput.trim();
                  if (t && !formData.tags.includes(t)) {
                    setFormData({ ...formData, tags: [...formData.tags, t] });
                    setTagInput("");
                  }
                }
              }}
            />
            <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
              {formData.tags.map((tag) => (
                <Chip key={tag} label={tag} size="small" onDelete={() => setFormData({ ...formData, tags: formData.tags.filter((x) => x !== tag) })} />
              ))}
            </Box>
            <Typography variant="subtitle2">Contacts</Typography>
            {formData.contacts.map((row, idx) => (
              <Paper key={row.key} variant="outlined" sx={{ p: 1.25, borderColor: "#e8eaed" }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="body2">Contact {idx + 1}</Typography>
                  {formData.contacts.length > 1 ? (
                    <IconButton size="small" onClick={() => setFormData((prev) => ({ ...prev, contacts: prev.contacts.filter((x) => x.key !== row.key) }))}>
                      <DeleteOutline fontSize="small" />
                    </IconButton>
                  ) : null}
                </Stack>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                  <TextField size="small" label="First name" value={row.firstName} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, firstName: e.target.value } : c)) }))} />
                  <TextField size="small" label="Last name" value={row.lastName} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, lastName: e.target.value } : c)) }))} />
                </Stack>
                <TextField fullWidth size="small" label="Email" value={row.email} sx={{ mt: 1 }} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, email: e.target.value } : c)) }))} />
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1 }}>
                  <TextField size="small" label="Phone" value={row.phone} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, phone: e.target.value } : c)) }))} />
                  <TextField size="small" label="Mobile" value={row.mobile} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, mobile: e.target.value } : c)) }))} />
                </Stack>
                <TextField fullWidth size="small" label="Job title" sx={{ mt: 1 }} value={row.jobTitle} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, jobTitle: e.target.value } : c)) }))} />
                <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
                  <FormControlLabel control={<Checkbox checked={row.isPrimaryContact} onChange={() => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => ({ ...c, isPrimaryContact: c.key === row.key })) }))} />} label="Primary" />
                  <FormControlLabel control={<Checkbox checked={row.isBillingContact} onChange={(e) => setFormData((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.key === row.key ? { ...c, isBillingContact: e.target.checked } : c)) }))} />} label="Billing" />
                </Stack>
              </Paper>
            ))}
            <Button
              startIcon={<AddCircleOutline />}
              onClick={() =>
                setFormData((prev) => ({
                  ...prev,
                  contacts: [...prev.contacts, emptyContact(false)],
                }))
              }
            >
              Add contact
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenAddCardDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleAddCardWithClient}>Create Card</Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
}

