import React, { useState, useEffect, useCallback } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Typography,
  Button,
  Box,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  CircularProgress,
  Chip,
  IconButton,
  Stack,
  MenuItem,
  FormControlLabel,
  Checkbox,
  Divider,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Link,
  InputAdornment,
  FormControl,
  InputLabel,
  Select,
  OutlinedInput,
  ListItemText,
  type SelectChangeEvent,
} from '@mui/material';
import {
  Add as AddIcon,
  Person,
  Search,
  DeleteOutline,
  AddCircleOutline,
  SwapVert,
} from '@mui/icons-material';
import { clientsApi } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { CURRENCY_DETAILS, formatMoney } from '../utils/invoiceCurrency';

export interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  mobile: string | null;
  jobTitle: string | null;
  isPrimaryContact: boolean;
  isBillingContact: boolean;
}

export interface Client {
  id: string;
  clientNumber: string | null;
  displayName: string;
  clientType: 'COMPANY' | 'INDIVIDUAL';
  status: 'PROSPECT' | 'ACTIVE' | 'INACTIVE';
  billingStreet: string;
  billingCity: string;
  billingCountry: string;
  billingPostalCode: string;
  defaultCurrency: string | null;
  paymentTerms: string;
  chargeTax: boolean;
  taxNumber?: string | null;
  defaultTaxRate?: number | null;
  website?: string | null;
  industry?: string | null;
  internalNotes?: string | null;
  clientSince?: string | null;
  tags?: string | null;
  contacts: Contact[];
  _count?: { invoices: number };
}

function statusLabel(s: string) {
  switch (s) {
    case 'PROSPECT':
      return 'Prospect';
    case 'ACTIVE':
      return 'Active';
    case 'INACTIVE':
      return 'Inactive';
    default:
      return s;
  }
}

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

const emptyContact = (primary: boolean): ContactForm => ({
  key: `k-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  mobile: '',
  jobTitle: '',
  isPrimaryContact: primary,
  isBillingContact: primary,
});

const PAYMENT_TERMS = [
  { value: 'NET_7', label: 'Net 7' },
  { value: 'NET_15', label: 'Net 15' },
  { value: 'NET_30', label: 'Net 30' },
  { value: 'NET_60', label: 'Net 60' },
  { value: 'DUE_ON_RECEIPT', label: 'Due on receipt' },
];

const CURRENCY_CODES = Object.keys(CURRENCY_DETAILS);

function contactsToPayload(rows: ContactForm[]) {
  return rows.map((r) => ({
    firstName: r.firstName.trim(),
    lastName: r.lastName.trim(),
    email: r.email.trim(),
    phone: r.phone.trim() || null,
    mobile: r.mobile.trim() || null,
    jobTitle: r.jobTitle.trim() || null,
    isPrimaryContact: r.isPrimaryContact,
    isBillingContact: r.isBillingContact,
  }));
}

export type ClientTableRow = {
  id: string;
  clientNumber: string | null;
  displayName: string;
  status: 'PROSPECT' | 'ACTIVE' | 'INACTIVE';
  primaryContactName: string;
  billingEmail: string | null;
  outstandingCents: number;
  overdueCents: number;
  lastActivityAt: string | null;
  defaultCurrency: string | null;
};

const STATUS_OPTS = ['ACTIVE', 'INACTIVE'] as const;
const PAGE_SIZE = 25;

export default function Clients() {
  const { company } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<ClientTableRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [statusFilter, setStatusFilter] = useState<typeof STATUS_OPTS[number][]>([]);
  const [sortField, setSortField] = useState<'name' | 'outstanding' | 'lastActivity' | 'createdAt'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [formData, setFormData] = useState({
    displayName: '',
    clientType: 'COMPANY' as 'COMPANY' | 'INDIVIDUAL',
    status: 'ACTIVE' as 'PROSPECT' | 'ACTIVE' | 'INACTIVE',
    billingStreet: '',
    billingCity: '',
    billingCountry: '',
    billingPostalCode: '',
    defaultCurrency: company?.currency || 'USD',
    paymentTerms: 'NET_30',
    chargeTax: true,
    taxNumber: '',
    defaultTaxRate: '',
    website: '',
    industry: '',
    internalNotes: '',
    clientSince: '',
    tags: [] as string[],
    contacts: [emptyContact(true)] as ContactForm[],
  });
  const [tagInput, setTagInput] = useState('');

  useEffect(() => {
    const t = window.setTimeout(() => setSearchDebounced(searchInput.trim()), 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    setPage(0);
  }, [searchDebounced, statusFilter, sortField, sortOrder]);

  const fetchTable = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await clientsApi.listTable({
        page: page + 1,
        pageSize: PAGE_SIZE,
        search: searchDebounced || undefined,
        status: statusFilter.length ? statusFilter : undefined,
        sort: sortField,
        order: sortOrder,
      });
      setRows(res.items as ClientTableRow[]);
      setTotal(res.total);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load clients');
    } finally {
      setLoading(false);
    }
  }, [page, searchDebounced, statusFilter, sortField, sortOrder]);

  useEffect(() => {
    fetchTable();
  }, [fetchTable]);

  const openAddDialog = () => {
    setFormData({
      displayName: '',
      clientType: 'COMPANY',
      status: 'ACTIVE',
      billingStreet: '',
      billingCity: '',
      billingCountry: '',
      billingPostalCode: '',
      defaultCurrency: company?.currency || 'USD',
      paymentTerms: 'NET_30',
      chargeTax: true,
      taxNumber: '',
      defaultTaxRate: '',
      website: '',
      industry: '',
      internalNotes: '',
      clientSince: '',
      tags: [],
      contacts: [emptyContact(true)],
    });
    setTagInput('');
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
  };

  const setPrimaryOnly = (key: string) => {
    setFormData((prev) => ({
      ...prev,
      contacts: prev.contacts.map((c) => ({
        ...c,
        isPrimaryContact: c.key === key,
      })),
    }));
  };

  const updateContact = (key: string, patch: Partial<ContactForm>) => {
    setFormData((prev) => ({
      ...prev,
      contacts: prev.contacts.map((c) => (c.key === key ? { ...c, ...patch } : c)),
    }));
  };

  const addContactRow = () => {
    setFormData((prev) => ({
      ...prev,
      contacts: [...prev.contacts, emptyContact(false)],
    }));
  };

  const removeContactRow = (key: string) => {
    setFormData((prev) => {
      if (prev.contacts.length <= 1) return prev;
      const next = prev.contacts.filter((c) => c.key !== key);
      if (!next.some((c) => c.isPrimaryContact)) {
        next[0] = { ...next[0], isPrimaryContact: true };
      }
      return { ...prev, contacts: next };
    });
  };

  const handleSubmit = async () => {
    try {
      setError(null);
      if (!formData.displayName.trim()) {
        setError('Company / display name is required.');
        return;
      }

      const payload = {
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
        tags: formData.tags.length ? formData.tags.join(',') : undefined,
        contacts: contactsToPayload(formData.contacts),
      };

      const created = await clientsApi.create(payload);
      handleCloseDialog();
      navigate(`/app/clients/${created.id}`);
      await fetchTable();
    } catch (err: any) {
      setError(err.message || 'Failed to create client');
    }
  };

  const handleStatusFilterChange = (event: SelectChangeEvent<typeof STATUS_OPTS[number][]>) => {
    const v = event.target.value;
    setStatusFilter(typeof v === 'string' ? (v.split(',') as typeof STATUS_OPTS[number][]) : v);
  };

  const defaultCur = company?.currency || 'USD';

  const noFilters = !searchDebounced && statusFilter.length === 0;
  const showEmptyOnboarding = !loading && total === 0 && noFilters;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            Clients
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Click a name to open the full client workspace. Table updates as you search.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={openAddDialog}
          sx={{
            borderRadius: 2,
            px: 3,
            py: 1.5,
            background: 'var(--flow-gradient)',
            '&:hover': {
              background: 'var(--flow-gradient-hover)',
            },
            textTransform: 'none',
          }}
        >
          New Client
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2 }} alignItems={{ md: 'center' }} flexWrap="wrap">
        <TextField
          size="small"
          placeholder="Search name or contact…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          sx={{ minWidth: 260, flex: '1 1 220px', '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search fontSize="small" color="action" />
              </InputAdornment>
            ),
          }}
        />
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel id="clients-status-filter">Status</InputLabel>
          <Select
            labelId="clients-status-filter"
            multiple
            value={statusFilter}
            onChange={handleStatusFilterChange}
            input={<OutlinedInput label="Status" />}
            renderValue={(selected) =>
              (selected as typeof STATUS_OPTS[number][]).length === 0
                ? 'All'
                : (selected as typeof STATUS_OPTS[number][]).map((s) => statusLabel(s)).join(', ')
            }
          >
            {STATUS_OPTS.map((s) => (
              <MenuItem key={s} value={s}>
                <Checkbox checked={statusFilter.indexOf(s) > -1} size="small" sx={{ py: 0 }} />
                <ListItemText primary={statusLabel(s)} />
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Stack direction="row" spacing={1} alignItems="center">
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel id="clients-sort">Sort by</InputLabel>
            <Select
              labelId="clients-sort"
              label="Sort by"
              value={sortField}
              onChange={(e) => setSortField(e.target.value as typeof sortField)}
            >
              <MenuItem value="name">Name</MenuItem>
              <MenuItem value="outstanding">Outstanding balance</MenuItem>
              <MenuItem value="lastActivity">Last activity</MenuItem>
              <MenuItem value="createdAt">Date added</MenuItem>
            </Select>
          </FormControl>
          <IconButton
            aria-label={sortOrder === 'asc' ? 'Sort ascending' : 'Sort descending'}
            onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
            size="small"
            sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }}
          >
            <SwapVert fontSize="small" color={sortOrder === 'asc' ? 'primary' : 'action'} />
          </IconButton>
        </Stack>
      </Stack>

      {showEmptyOnboarding ? (
        <Box
          sx={{
            p: 8,
            textAlign: 'center',
            borderRadius: '22px',
            bgcolor: 'rgba(21,21,23,0.8)',
            border: '1px solid rgba(255,255,255,0.07)',
          }}
        >
          <Person sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" color="text.secondary" gutterBottom>
            No clients yet
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Add a client with billing details and at least one contact
          </Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={openAddDialog}
            sx={{
              borderRadius: 2,
              background: 'var(--flow-gradient)',
              textTransform: 'none',
            }}
          >
            New Client
          </Button>
        </Box>
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          {loading && rows.length === 0 ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              <TableContainer>
                <Table size="medium" sx={{ minWidth: 720 }}>
                  <TableHead>
                    <TableRow sx={{ bgcolor: 'grey.50' }}>
                      <TableCell>Client</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Billing email</TableCell>
                      <TableCell align="right">Outstanding</TableCell>
                      <TableCell>Last activity</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5}>
                          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                            No clients match your filters.
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      rows.map((row) => {
                        const cur = row.defaultCurrency || defaultCur;
                        const overdue = row.overdueCents > 0;
                        return (
                          <TableRow key={row.id} hover sx={{ '&:last-child td': { borderBottom: 0 } }}>
                            <TableCell>
                              <Link
                                component={RouterLink}
                                to={`/app/clients/${row.id}`}
                                underline="hover"
                                color="inherit"
                                fontWeight={600}
                                sx={{ display: 'block' }}
                              >
                                {row.displayName}
                              </Link>
                              {row.clientNumber ? (
                                <Typography variant="caption" color="text.secondary" display="block">
                                  {row.clientNumber}
                                </Typography>
                              ) : null}
                              {row.primaryContactName ? (
                                <Typography variant="caption" color="text.secondary" display="block">
                                  {row.primaryContactName}
                                </Typography>
                              ) : null}
                            </TableCell>
                            <TableCell>
                              <Chip
                                size="small"
                                label={statusLabel(row.status)}
                                color={
                                  row.status === 'ACTIVE' ? 'success' : row.status === 'PROSPECT' ? 'warning' : 'default'
                                }
                              />
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2">{row.billingEmail || '—'}</Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Typography
                                variant="body2"
                                fontWeight={row.outstandingCents > 0 ? 600 : 400}
                                color={overdue ? 'error.main' : 'text.primary'}
                              >
                                {formatMoney(row.outstandingCents, cur)}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2" color="text.secondary">
                                {row.lastActivityAt
                                  ? new Date(row.lastActivityAt).toLocaleString(undefined, {
                                      dateStyle: 'medium',
                                      timeStyle: 'short',
                                    })
                                  : '—'}
                              </Typography>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
              <TablePagination
                component="div"
                rowsPerPageOptions={[PAGE_SIZE]}
                count={total}
                rowsPerPage={PAGE_SIZE}
                page={page}
                onPageChange={(_, next) => setPage(next)}
                labelRowsPerPage=""
                sx={{
                  '& .MuiTablePagination-selectLabel': { display: 'none' },
                  '& .MuiTablePagination-select': { display: 'none' },
                  '& .MuiTablePagination-spacer': { display: 'none' },
                }}
              />
            </>
          )}
        </Paper>
      )}

      <Dialog
        open={openDialog}
        onClose={handleCloseDialog}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 600 }}>Add Client</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 2 }}>
            <Typography variant="subtitle2" color="primary" fontWeight={600}>
              Client
            </Typography>
            <TextField
              label="Company / display name"
              required
              value={formData.displayName}
              onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
              helperText="Shown on invoices and quotes"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                select
                fullWidth
                label="Client type"
                value={formData.clientType}
                onChange={(e) => setFormData({ ...formData, clientType: e.target.value as 'COMPANY' | 'INDIVIDUAL' })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              >
                <MenuItem value="COMPANY">Company</MenuItem>
                <MenuItem value="INDIVIDUAL">Individual</MenuItem>
              </TextField>
              <TextField
                select
                fullWidth
                label="Status"
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as typeof formData.status })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              >
                <MenuItem value="ACTIVE">Active</MenuItem>
                <MenuItem value="INACTIVE">Inactive</MenuItem>
              </TextField>
            </Stack>

            <Typography variant="subtitle2" color="primary" fontWeight={600}>
              Billing address
            </Typography>
            <TextField
              label="Street"
              value={formData.billingStreet}
              onChange={(e) => setFormData({ ...formData, billingStreet: e.target.value })}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="City"
                value={formData.billingCity}
                onChange={(e) => setFormData({ ...formData, billingCity: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              <TextField
                label="Postal code"
                value={formData.billingPostalCode}
                onChange={(e) => setFormData({ ...formData, billingPostalCode: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Stack>
            <TextField
              label="Country"
              value={formData.billingCountry}
              onChange={(e) => setFormData({ ...formData, billingCountry: e.target.value })}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                select
                fullWidth
                label="Default currency"
                value={formData.defaultCurrency}
                onChange={(e) => setFormData({ ...formData, defaultCurrency: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              >
                {CURRENCY_CODES.map((c) => (
                  <MenuItem key={c} value={c}>
                    {CURRENCY_DETAILS[c]?.label ?? c}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                fullWidth
                label="Default payment terms"
                value={formData.paymentTerms}
                onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              >
                {PAYMENT_TERMS.map((pt) => (
                  <MenuItem key={pt.value} value={pt.value}>
                    {pt.label}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>

            <TextField
              label="Tax number / VAT / NTN"
              value={formData.taxNumber}
              onChange={(e) => setFormData({ ...formData, taxNumber: e.target.value })}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            <TextField
              label="Default tax rate (%)"
              type="number"
              inputProps={{ step: 0.01, min: 0 }}
              value={formData.defaultTaxRate}
              onChange={(e) => setFormData({ ...formData, defaultTaxRate: e.target.value })}
              helperText="Overrides your agency default for this client when set"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Website"
                value={formData.website}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              <TextField
                label="Industry"
                value={formData.industry}
                onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Stack>
            <TextField
              label="Client since"
              type="date"
              value={formData.clientSince}
              onChange={(e) => setFormData({ ...formData, clientSince: e.target.value })}
              InputLabelProps={{ shrink: true }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            <TextField
              label="Internal notes"
              multiline
              minRows={2}
              value={formData.internalNotes}
              onChange={(e) => setFormData({ ...formData, internalNotes: e.target.value })}
              helperText="Never shown to the client"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={formData.chargeTax}
                  onChange={(e) => setFormData({ ...formData, chargeTax: e.target.checked })}
                />
              }
              label="Charge tax on invoices (default)"
            />

            <Box>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
                Tags (Enter to add)
              </Typography>
              <TextField
                fullWidth
                size="small"
                placeholder="Add tag..."
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const t = tagInput.trim();
                    if (t && !formData.tags.includes(t)) {
                      setFormData({ ...formData, tags: [...formData.tags, t] });
                      setTagInput('');
                    }
                  }
                }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
                {formData.tags.map((tag) => (
                  <Chip
                    key={tag}
                    label={tag}
                    size="small"
                    onDelete={() => setFormData({ ...formData, tags: formData.tags.filter((x) => x !== tag) })}
                  />
                ))}
              </Box>
            </Box>

            <Divider sx={{ my: 1 }} />
            <Typography variant="subtitle2" color="primary" fontWeight={600}>
              Contacts
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Optional. If you add contacts, include first name, last name, and email on each row; mark exactly one primary.
              {formData.clientType === 'INDIVIDUAL' && ' For individuals, this person is the client.'}
            </Typography>

            {formData.contacts.map((row, idx) => (
              <Box key={row.key} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="body2" fontWeight={600}>
                    Contact {idx + 1}
                  </Typography>
                  {formData.contacts.length > 1 && (
                    <IconButton size="small" onClick={() => removeContactRow(row.key)} aria-label="Remove contact">
                      <DeleteOutline />
                    </IconButton>
                  )}
                </Stack>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    label="First name"
                    value={row.firstName}
                    onChange={(e) => updateContact(row.key, { firstName: e.target.value })}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                  <TextField
                    label="Last name"
                    value={row.lastName}
                    onChange={(e) => updateContact(row.key, { lastName: e.target.value })}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                </Stack>
                <TextField
                  fullWidth
                  label="Email"
                  type="email"
                  value={row.email}
                  onChange={(e) => updateContact(row.key, { email: e.target.value })}
                  sx={{ mt: 2, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }}>
                  <TextField
                    label="Phone"
                    value={row.phone}
                    onChange={(e) => updateContact(row.key, { phone: e.target.value })}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                  <TextField
                    label="Mobile"
                    value={row.mobile}
                    onChange={(e) => updateContact(row.key, { mobile: e.target.value })}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                </Stack>
                <TextField
                  fullWidth
                  label="Job title"
                  value={row.jobTitle}
                  onChange={(e) => updateContact(row.key, { jobTitle: e.target.value })}
                  sx={{ mt: 2, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
                <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={row.isPrimaryContact}
                        onChange={() => setPrimaryOnly(row.key)}
                      />
                    }
                    label="Primary contact"
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={row.isBillingContact}
                        onChange={(e) => updateContact(row.key, { isBillingContact: e.target.checked })}
                      />
                    }
                    label="Billing contact"
                  />
                </Stack>
              </Box>
            ))}
            <Button startIcon={<AddCircleOutline />} onClick={addContactRow} sx={{ alignSelf: 'flex-start', textTransform: 'none' }}>
              Add contact
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2.5 }}>
          <Button onClick={handleCloseDialog} sx={{ borderRadius: 2 }}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={!formData.displayName.trim()}
            sx={{
              borderRadius: 2,
              background: 'var(--flow-gradient)',
              '&:hover': { background: 'var(--flow-gradient-hover)' },
            }}
          >
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
