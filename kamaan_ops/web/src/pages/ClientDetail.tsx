import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  IconButton,
  Link,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tab,
  TextField,
  Typography,
  FormControlLabel,
  Switch,
  Tooltip,
} from '@mui/material';
import {
  ArrowBack,
  NoteAdd,
  PostAdd,
  Email,
  Phone,
  DeleteOutline,
  AddCircleOutline,
} from '@mui/icons-material';
import { clientsApi, contactsApi, quotesApi } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { formatMoney } from '../utils/invoiceCurrency';
import { CURRENCY_DETAILS } from '../utils/invoiceCurrency';
import { activityRecordHref, activityRecordText } from '../utils/activityDisplay';
import ClientPortalAccess from '../components/ClientPortalAccess';
import { StatusPill, type StatusPillTone } from '../components/StatusPill';
import BillingPlans from './BillingPlans';
import BillableItems from './BillableItems';

const PAYMENT_TERMS = [
  { value: 'NET_7', label: 'Net 7' },
  { value: 'NET_15', label: 'Net 15' },
  { value: 'NET_30', label: 'Net 30' },
  { value: 'NET_60', label: 'Net 60' },
  { value: 'DUE_ON_RECEIPT', label: 'Due on receipt' },
];

const CLIENT_STATUS_STYLE: Record<string, { tone: StatusPillTone; label: string }> = {
  ACTIVE: { tone: 'green', label: 'Active' },
  INACTIVE: { tone: 'neutral', label: 'Inactive' },
  // Legacy value kept only so old activity-log rows still render sensibly; not selectable anymore.
  PROSPECT: { tone: 'amber', label: 'Prospect (legacy)' },
};

const QUOTE_STATUS_STYLE: Record<string, { tone: StatusPillTone; label: string }> = {
  DRAFT: { tone: 'neutral', label: 'Draft' },
  SENT: { tone: 'blue', label: 'Sent' },
  ACCEPTED: { tone: 'green', label: 'Accepted' },
  DECLINED: { tone: 'red', label: 'Declined' },
  EXPIRED: { tone: 'neutral', label: 'Expired' },
};

const INVOICE_STATUS_STYLE: Record<string, { tone: StatusPillTone; label: string }> = {
  DRAFT: { tone: 'neutral', label: 'Draft' },
  SENT: { tone: 'blue', label: 'Issued' },
  PAID: { tone: 'green', label: 'Paid' },
  OVERDUE: { tone: 'red', label: 'Overdue' },
  CANCELLED: { tone: 'neutral', label: 'Cancelled' },
};

type TabId = 'overview' | 'invoices' | 'quotes' | 'billing-plans' | 'activity';

const TABS: { id: TabId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'quotes', label: 'Quotes' },
  { id: 'billing-plans', label: 'Billing plans' },
  { id: 'activity', label: 'Activity' },
];

export default function ClientDetail() {
  const { clientId } = useParams<{ clientId: string }>();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<TabId>('overview');

  const [notes, setNotes] = useState('');
  const notesBaseline = useRef('');
  const notesTimer = useRef<number | undefined>(undefined);

  const load = useCallback(async () => {
    if (!clientId) return;
    try {
      setLoading(true);
      setError(null);
      const o = await clientsApi.overview(clientId);
      setData(o);
      const n = o.client?.internalNotes ?? '';
      setNotes(n);
      notesBaseline.current = n;
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load client');
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!hasPermission("clients.internal_notes")) return;
    if (!clientId || notes === notesBaseline.current) return;
    window.clearTimeout(notesTimer.current);
    notesTimer.current = window.setTimeout(async () => {
      try {
        const updated = await clientsApi.patchNotes(clientId, notes || null);
        setData((prev: any) => (prev ? { ...prev, client: updated } : prev));
        notesBaseline.current = notes;
      } catch {
        /* keep typing */
      }
    }, 1400);
    return () => window.clearTimeout(notesTimer.current);
  }, [notes, clientId, hasPermission]);

  const client = data?.client;
  const financial = data?.financial;
  const invoices = data?.invoices ?? [];
  const quotes = data?.quotes ?? [];
  const activity = data?.activity ?? [];

  const currency = client?.defaultCurrency || 'USD';

  const saveBilling = async (patch: Record<string, unknown>) => {
    if (!clientId) return;
    try {
      const updated = await clientsApi.patchBilling(clientId, patch);
      setData((prev: any) => (prev ? { ...prev, client: updated } : prev));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save');
    }
  };

  const saveStatus = async (status: string) => {
    if (!clientId) return;
    try {
      const updated = await clientsApi.patchStatus(clientId, status);
      setData((prev: any) => (prev ? { ...prev, client: updated } : prev));
      const o = await clientsApi.overview(clientId);
      setData(o);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to update status');
    }
  };

  const newQuote = async () => {
    if (!clientId) return;
    try {
      const q = await quotesApi.create({ clientId, title: client?.displayName ? `Quote — ${client.displayName}` : undefined });
      navigate(`/app/quotes/${q.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to create quote');
    }
  };

  const now = useMemo(() => new Date(), []);

  if (!clientId) {
    return <Alert severity="warning">Missing client</Alert>;
  }

  if (loading && !data) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error && !data) {
    return (
      <Box>
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/app/clients')} sx={{ mb: 2 }}>
          Back
        </Button>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  const st = client?.status as string | undefined;
  // A client can be invoiced/quoted at any status except INACTIVE — PROSPECT is retired
  // as a gating concept (see docs/SYSTEM_CLEANUP_PLAN.md step 2c); any legacy PROSPECT
  // rows still work the same as ACTIVE here.
  const actionsDisabled = st === 'INACTIVE';
  const statusStyle = st ? CLIENT_STATUS_STYLE[st] ?? { tone: 'neutral' as StatusPillTone, label: st } : null;

  return (
    <Box sx={{ pb: 4 }}>
      <Button startIcon={<ArrowBack />} onClick={() => navigate('/app/clients')} sx={{ mb: 2, textTransform: 'none' }}>
        All clients
      </Button>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Persistent header */}
      <Paper
        elevation={0}
        sx={{
          p: 2.5,
          mb: 2,
          borderRadius: 2,
          border: '1px solid',
          borderColor: 'divider',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 2,
        }}
      >
        <Box sx={{ flex: '1 1 200px', minWidth: 0 }}>
          <Typography variant="h4" fontWeight={700}>
            {client?.displayName ?? '—'}
          </Typography>
          {client?.clientNumber && (
            <Typography variant="body2" color="text.secondary">
              {client.clientNumber}
            </Typography>
          )}
        </Box>
        {statusStyle && <StatusPill label={statusStyle.label} tone={statusStyle.tone} />}
        <Stack direction="row" spacing={1} sx={{ ml: { sm: 'auto' } }}>
          <Tooltip title={actionsDisabled ? 'Reactivate client to create quotes' : ''}>
            <span>
              <Button
                variant="outlined"
                startIcon={<NoteAdd />}
                disabled={actionsDisabled}
                onClick={newQuote}
                sx={{ textTransform: 'none' }}
              >
                New Quote
              </Button>
            </span>
          </Tooltip>
          <Tooltip title={actionsDisabled ? 'Reactivate client to create invoices' : ''}>
            <span>
              <Button
                variant="contained"
                startIcon={<PostAdd />}
                disabled={actionsDisabled}
                onClick={() => navigate(`/app/invoices/new?clientId=${clientId}`)}
                sx={{ textTransform: 'none' }}
              >
                New Invoice
              </Button>
            </span>
          </Tooltip>
        </Stack>
      </Paper>

      <Paper elevation={0} sx={{ mb: 3, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          sx={{ px: 1, borderBottom: '1px solid', borderColor: 'divider' }}
        >
          {TABS.map((t) => (
            <Tab key={t.id} value={t.id} label={t.label} sx={{ textTransform: 'none', fontWeight: 600 }} />
          ))}
        </Tabs>

        <Box sx={{ p: { xs: 2, md: 3 } }}>
          {tab === 'overview' && (
            <Box
              sx={{
                display: 'flex',
                flexDirection: { xs: 'column', lg: 'row' },
                alignItems: 'flex-start',
                gap: 3,
              }}
            >
              <Box sx={{ width: { lg: 380 }, flexShrink: 0, alignSelf: 'stretch' }}>
                <Stack spacing={2.5}>
                  <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                    <Typography variant="subtitle2" color="primary" fontWeight={600} gutterBottom>
                      Status
                    </Typography>
                    <TextField
                      select
                      fullWidth
                      size="small"
                      value={st ?? 'ACTIVE'}
                      onChange={(e) => saveStatus(e.target.value)}
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                    >
                      <MenuItem value="ACTIVE">Active</MenuItem>
                      <MenuItem value="INACTIVE">Inactive</MenuItem>
                    </TextField>
                  </Paper>

                  <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                    <Typography variant="subtitle2" color="primary" fontWeight={600} gutterBottom>
                      Billing details
                    </Typography>
                    <Stack spacing={1.5}>
                      <TextField
                        label="Street"
                        size="small"
                        fullWidth
                        defaultValue={client?.billingStreet ?? ''}
                        key={`street-${client?.updatedAt}`}
                        onBlur={(e) => saveBilling({ billingStreet: e.target.value })}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      />
                      <Stack direction="row" spacing={1}>
                        <TextField
                          label="City"
                          size="small"
                          fullWidth
                          defaultValue={client?.billingCity ?? ''}
                          key={`city-${client?.updatedAt}`}
                          onBlur={(e) => saveBilling({ billingCity: e.target.value })}
                          sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                        />
                        <TextField
                          label="Postal code"
                          size="small"
                          fullWidth
                          defaultValue={client?.billingPostalCode ?? ''}
                          key={`postal-${client?.updatedAt}`}
                          onBlur={(e) => saveBilling({ billingPostalCode: e.target.value })}
                          sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                        />
                      </Stack>
                      <TextField
                        label="Country"
                        size="small"
                        fullWidth
                        defaultValue={client?.billingCountry ?? ''}
                        key={`country-${client?.updatedAt}`}
                        onBlur={(e) => saveBilling({ billingCountry: e.target.value })}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      />
                      <TextField
                        select
                        label="Currency"
                        size="small"
                        fullWidth
                        value={client?.defaultCurrency || 'USD'}
                        onChange={(e) => saveBilling({ defaultCurrency: e.target.value })}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      >
                        {Object.keys(CURRENCY_DETAILS).map((c) => (
                          <MenuItem key={c} value={c}>
                            {CURRENCY_DETAILS[c]?.label ?? c}
                          </MenuItem>
                        ))}
                      </TextField>
                      <TextField
                        select
                        label="Payment terms"
                        size="small"
                        fullWidth
                        value={client?.paymentTerms ?? 'NET_30'}
                        onChange={(e) => saveBilling({ paymentTerms: e.target.value })}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      >
                        {PAYMENT_TERMS.map((pt) => (
                          <MenuItem key={pt.value} value={pt.value}>
                            {pt.label}
                          </MenuItem>
                        ))}
                      </TextField>
                      <TextField
                        label="Tax number / VAT / NTN"
                        size="small"
                        fullWidth
                        defaultValue={client?.taxNumber ?? ''}
                        key={`tax-${client?.updatedAt}`}
                        onBlur={(e) => saveBilling({ taxNumber: e.target.value || null })}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      />
                      <FormControlLabel
                        control={
                          <Switch
                            checked={Boolean(client?.chargeTax)}
                            onChange={(_, v) => saveBilling({ chargeTax: v })}
                          />
                        }
                        label="Charge tax on invoices (default)"
                      />
                    </Stack>
                  </Paper>

                  <ContactsSection clientId={clientId} contacts={client?.contacts ?? []} onChanged={load} />

                  <ClientPortalAccess clientId={clientId} />

                  {hasPermission("clients.internal_notes") ? (
                    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                      <Typography variant="subtitle2" color="primary" fontWeight={600} gutterBottom>
                        Internal notes
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1 }}>
                        Auto-saves as you type. Not shown to the client.
                      </Typography>
                      <TextField
                        multiline
                        minRows={5}
                        fullWidth
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Private notes for your team…"
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      />
                      {client?.internalNotesUpdatedAt && (
                        <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: "block" }}>
                          Last edited{" "}
                          {new Date(client.internalNotesUpdatedAt).toLocaleString(undefined, {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                          {client.internalNotesUpdatedBy
                            ? ` · ${client.internalNotesUpdatedBy.name || client.internalNotesUpdatedBy.email || "User"}`
                            : ""}
                        </Typography>
                      )}
                    </Paper>
                  ) : null}
                </Stack>
              </Box>

              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                  <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                    Financial summary
                  </Typography>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' },
                      gap: 2,
                      mt: 1,
                    }}
                  >
                    {[
                      { label: 'Total invoiced (all time)', cents: financial?.totalInvoicedCents ?? 0 },
                      { label: 'Total paid', cents: financial?.totalPaidCents ?? 0 },
                      { label: 'Outstanding', cents: financial?.outstandingCents ?? 0 },
                      { label: 'Overdue', cents: financial?.overdueCents ?? 0, warn: true },
                    ].map((cell) => (
                      <Box key={cell.label}>
                        <Typography variant="caption" color="text.secondary">
                          {cell.label}
                        </Typography>
                        <Typography
                          variant="h6"
                          fontWeight={700}
                          color={cell.warn && cell.cents > 0 ? 'error.main' : 'text.primary'}
                        >
                          {formatMoney(cell.cents, currency)}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                </Paper>
              </Box>
            </Box>
          )}

          {tab === 'quotes' && (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Number</TableCell>
                    <TableCell>Title</TableCell>
                    <TableCell align="right">Total</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Date</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {quotes.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5}>
                        <Typography variant="body2" color="text.secondary">
                          No quotes yet
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    quotes.map((q: any) => {
                      const s = QUOTE_STATUS_STYLE[q.status] ?? QUOTE_STATUS_STYLE.DRAFT;
                      return (
                        <TableRow
                          key={q.id}
                          hover
                          sx={{ cursor: 'pointer' }}
                          onClick={() => navigate(`/app/quotes/${q.id}`)}
                        >
                          <TableCell>
                            {q.quoteNumber}
                            {q.convertedInvoiceId && (
                              <Box
                                component="span"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(`/app/invoices/${q.convertedInvoiceId}`);
                                }}
                                sx={{ ml: 1, color: 'primary.main', textDecoration: 'underline', cursor: 'pointer', fontSize: '0.75rem' }}
                              >
                                view invoice
                              </Box>
                            )}
                          </TableCell>
                          <TableCell>{q.title || '—'}</TableCell>
                          <TableCell align="right">{formatMoney(q.totalCents ?? 0, q.currency || currency)}</TableCell>
                          <TableCell>
                            <StatusPill label={s.label} tone={s.tone} />
                          </TableCell>
                          <TableCell>
                            {q.issueDate ? new Date(q.issueDate).toLocaleDateString() : '—'}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {tab === 'invoices' && (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Number</TableCell>
                    <TableCell align="right">Total</TableCell>
                    <TableCell align="right">Paid</TableCell>
                    <TableCell align="right">Balance</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Due</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {invoices.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6}>
                        <Typography variant="body2" color="text.secondary">
                          No invoices yet
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    invoices.map((inv: any) => {
                      const draft =
                        inv.status === 'DRAFT' ||
                        inv.invoiceNumber?.startsWith?.('DRAFT-') ||
                        (typeof inv.invoiceNumber === 'string' && /^D-\d{2}-\d{4}$/.test(inv.invoiceNumber));
                      const bal = (inv.totalCents ?? 0) - (inv.amountPaidCents ?? 0);
                      const due = inv.dueDate ? new Date(inv.dueDate) : null;
                      const overdue =
                        !draft &&
                        bal > 0 &&
                        due &&
                        due < now &&
                        inv.status !== 'PAID' &&
                        inv.status !== 'CANCELLED';
                      const effectiveStatus = overdue ? 'OVERDUE' : inv.status;
                      const s = INVOICE_STATUS_STYLE[effectiveStatus] ?? INVOICE_STATUS_STYLE.DRAFT;
                      return (
                        <TableRow
                          key={inv.id}
                          hover
                          sx={{ cursor: 'pointer' }}
                          onClick={() => navigate(`/app/invoices/${inv.id}`)}
                        >
                          <TableCell>{draft ? 'Draft' : inv.invoiceNumber}</TableCell>
                          <TableCell align="right">
                            {formatMoney(inv.totalCents ?? 0, inv.currency || currency)}
                          </TableCell>
                          <TableCell align="right">
                            {formatMoney(inv.amountPaidCents ?? 0, inv.currency || currency)}
                          </TableCell>
                          <TableCell align="right">{formatMoney(Math.max(0, bal), inv.currency || currency)}</TableCell>
                          <TableCell>
                            <StatusPill label={s.label} tone={s.tone} />
                          </TableCell>
                          <TableCell>
                            {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : '—'}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {tab === 'billing-plans' && (
            <Box>
              <BillingPlans embedded />
              <Box sx={{ mt: 4 }}>
                <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                  Billable items
                </Typography>
                <BillableItems embedded />
              </Box>
            </Box>
          )}

          {tab === 'activity' && (
            <Stack spacing={1.5}>
              {activity.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No activity yet
                </Typography>
              ) : (
                activity.map((row: any) => {
                  const href = activityRecordHref(row);
                  const when = new Date(row.createdAt).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  });
                  const who = row.userEmail || 'System';
                  const line = activityRecordText(row);
                  return (
                    <Box key={row.id} sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'baseline' }}>
                      <Typography variant="caption" color="text.secondary" sx={{ minWidth: 140 }}>
                        {when}
                      </Typography>
                      <Typography variant="body2">
                        {href ? (
                          <Link component={RouterLink} to={href} underline="hover">
                            {line}
                          </Link>
                        ) : (
                          line
                        )}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        · {who}
                      </Typography>
                    </Box>
                  );
                })
              )}
            </Stack>
          )}
        </Box>
      </Paper>
    </Box>
  );
}

function ContactsSection({
  clientId,
  contacts,
  onChanged,
}: {
  clientId: string;
  contacts: any[];
  onChanged: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [newRow, setNewRow] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    mobile: '',
    jobTitle: '',
    isPrimaryContact: false,
    isBillingContact: true,
  });

  const saveContact = async (id: string, patch: Record<string, unknown>) => {
    await contactsApi.update(id, patch);
    onChanged();
  };

  const remove = async (id: string) => {
    if (!window.confirm('Remove this contact?')) return;
    await contactsApi.delete(id);
    onChanged();
  };

  const add = async () => {
    if (!newRow.firstName.trim() || !newRow.lastName.trim() || !newRow.email.trim()) return;
    await contactsApi.create({
      clientId,
      ...newRow,
      firstName: newRow.firstName.trim(),
      lastName: newRow.lastName.trim(),
      email: newRow.email.trim(),
      phone: newRow.phone.trim() || null,
      mobile: newRow.mobile.trim() || null,
      jobTitle: newRow.jobTitle.trim() || null,
    });
    setNewRow({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      mobile: '',
      jobTitle: '',
      isPrimaryContact: false,
      isBillingContact: true,
    });
    setAdding(false);
    onChanged();
  };

  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
      <Typography variant="subtitle2" color="primary" fontWeight={600} gutterBottom>
        Contacts
      </Typography>
      <Stack spacing={2}>
        {contacts.map((c) => (
          <Card key={c.id} variant="outlined" sx={{ borderRadius: 2 }}>
            <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                  {c.isPrimaryContact && <Chip size="small" label="Primary" color="primary" variant="outlined" />}
                  {c.isBillingContact && <Chip size="small" label="Billing" color="secondary" variant="outlined" />}
                </Stack>
                {contacts.length > 1 && (
                  <IconButton size="small" aria-label="Remove contact" onClick={() => remove(c.id)}>
                    <DeleteOutline fontSize="small" />
                  </IconButton>
                )}
              </Stack>
              <Stack spacing={1}>
                <Stack direction="row" spacing={1}>
                  <TextField
                    label="First name"
                    size="small"
                    defaultValue={c.firstName}
                    key={`fn-${c.id}-${c.updatedAt}`}
                    onBlur={(e) => {
                      if (e.target.value.trim() !== c.firstName) saveContact(c.id, { firstName: e.target.value.trim() });
                    }}
                    sx={{ flex: 1, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                  <TextField
                    label="Last name"
                    size="small"
                    defaultValue={c.lastName}
                    key={`ln-${c.id}-${c.updatedAt}`}
                    onBlur={(e) => {
                      if (e.target.value.trim() !== c.lastName) saveContact(c.id, { lastName: e.target.value.trim() });
                    }}
                    sx={{ flex: 1, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                </Stack>
                <TextField
                  label="Email"
                  size="small"
                  fullWidth
                  defaultValue={c.email}
                  key={`em-${c.id}-${c.updatedAt}`}
                  onBlur={(e) => {
                    if (e.target.value.trim() !== c.email) saveContact(c.id, { email: e.target.value.trim() });
                  }}
                  InputProps={{ startAdornment: <Email sx={{ mr: 1, fontSize: 18, color: 'action.active' }} /> }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
                <Stack direction="row" spacing={1}>
                  <TextField
                    label="Phone"
                    size="small"
                    fullWidth
                    defaultValue={c.phone ?? ''}
                    key={`ph-${c.id}-${c.updatedAt}`}
                    onBlur={(e) => saveContact(c.id, { phone: e.target.value.trim() || null })}
                    InputProps={{ startAdornment: <Phone sx={{ mr: 1, fontSize: 18, color: 'action.active' }} /> }}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                  <TextField
                    label="Mobile"
                    size="small"
                    fullWidth
                    defaultValue={c.mobile ?? ''}
                    key={`mb-${c.id}-${c.updatedAt}`}
                    onBlur={(e) => saveContact(c.id, { mobile: e.target.value.trim() || null })}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                </Stack>
                <TextField
                  label="Job title"
                  size="small"
                  fullWidth
                  defaultValue={c.jobTitle ?? ''}
                  key={`jt-${c.id}-${c.updatedAt}`}
                  onBlur={(e) => saveContact(c.id, { jobTitle: e.target.value.trim() || null })}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
                <Stack direction="row" spacing={2}>
                  <FormControlLabel
                    control={
                      <Switch
                        size="small"
                        checked={c.isPrimaryContact}
                        onChange={(_, v) => v && saveContact(c.id, { isPrimaryContact: true })}
                      />
                    }
                    label="Primary"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        size="small"
                        checked={c.isBillingContact}
                        onChange={(_, v) => saveContact(c.id, { isBillingContact: v })}
                      />
                    }
                    label="Billing"
                  />
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        ))}

        {adding ? (
          <Card variant="outlined" sx={{ borderRadius: 2, borderStyle: 'dashed' }}>
            <CardContent>
              <Typography variant="body2" fontWeight={600} gutterBottom>
                New contact
              </Typography>
              <Stack spacing={1}>
                <Stack direction="row" spacing={1}>
                  <TextField
                    label="First name"
                    size="small"
                    value={newRow.firstName}
                    onChange={(e) => setNewRow((r) => ({ ...r, firstName: e.target.value }))}
                    sx={{ flex: 1 }}
                  />
                  <TextField
                    label="Last name"
                    size="small"
                    value={newRow.lastName}
                    onChange={(e) => setNewRow((r) => ({ ...r, lastName: e.target.value }))}
                    sx={{ flex: 1 }}
                  />
                </Stack>
                <TextField
                  label="Email"
                  size="small"
                  fullWidth
                  value={newRow.email}
                  onChange={(e) => setNewRow((r) => ({ ...r, email: e.target.value }))}
                />
                <Button variant="contained" size="small" onClick={add} sx={{ alignSelf: 'flex-start', textTransform: 'none' }}>
                  Save contact
                </Button>
                <Button size="small" onClick={() => setAdding(false)} sx={{ textTransform: 'none' }}>
                  Cancel
                </Button>
              </Stack>
            </CardContent>
          </Card>
        ) : (
          <Button
            startIcon={<AddCircleOutline />}
            onClick={() => setAdding(true)}
            sx={{ alignSelf: 'flex-start', textTransform: 'none' }}
          >
            Add contact
          </Button>
        )}
      </Stack>
    </Paper>
  );
}
