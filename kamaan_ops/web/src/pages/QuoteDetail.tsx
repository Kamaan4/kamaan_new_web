import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
  MenuItem,
  Alert,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemText,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tooltip,
} from '@mui/material';
import { ArrowBack, Search, Add as AddIcon, Delete, Save, CheckCircle } from '@mui/icons-material';
import { apiRequest, quotesApi } from '../utils/api';
import { CURRENCY_DETAILS, formatMoney } from '../utils/invoiceCurrency';
import { StatusPill, type StatusPillTone } from '../components/StatusPill';

const STATUSES = ['DRAFT', 'SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED'] as const;
const CURRENCIES = Object.keys(CURRENCY_DETAILS);

const QUOTE_STATUS_STYLE: Record<string, { tone: StatusPillTone; label: string }> = {
  DRAFT: { tone: 'neutral', label: 'Draft' },
  SENT: { tone: 'blue', label: 'Sent' },
  ACCEPTED: { tone: 'green', label: 'Accepted' },
  DECLINED: { tone: 'red', label: 'Declined' },
  EXPIRED: { tone: 'neutral', label: 'Expired' },
};

interface Product {
  id: string;
  name: string;
  description: string | null;
  rateCents: number;
  category: string;
  isActive: boolean;
}
interface QuoteLine {
  id?: string;
  sortOrder: number;
  description: string;
  quantity: number;
  unitPriceCents: number;
  taxRate: number;
}
interface ContactRow {
  firstName: string;
  lastName: string;
  email: string;
  isPrimaryContact?: boolean;
}
interface Client {
  id: string;
  displayName: string;
  status?: 'PROSPECT' | 'ACTIVE' | 'INACTIVE';
  contacts?: ContactRow[];
}

export default function QuoteDetail() {
  const { quoteId } = useParams<{ quoteId: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefillClientId = searchParams.get('clientId');
  // Route "quotes/new" has no real id yet — the row is created lazily once a client is picked
  // (see the deferred-creation effect below), the same pattern used for new invoices.
  const isNew = !quoteId || quoteId === 'new';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const createdRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [quote, setQuote] = useState<any>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [productSearch, setProductSearch] = useState('');

  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('DRAFT');
  const [currency, setCurrency] = useState('USD');
  const [dueDate, setDueDate] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [discountCents, setDiscountCents] = useState(0);
  const [shippingCents, setShippingCents] = useState(0);
  const [taxRatePct, setTaxRatePct] = useState(0);
  const [convertOpen, setConvertOpen] = useState(false);

  // Client picker — only relevant before the quote exists (isNew).
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState(prefillClientId || '');
  const [clientSearch, setClientSearch] = useState('');

  const hydrate = useCallback((q: any) => {
    setQuote(q);
    setTitle(q.title ?? '');
    setStatus(q.status);
    setCurrency(q.currency || 'USD');
    setDueDate(q.dueDate ? String(q.dueDate).split('T')[0] : '');
    setInternalNotes(q.internalNotes || '');
    setDiscountCents(q.discountCents ?? 0);
    setShippingCents(q.shippingCents ?? 0);
    setTaxRatePct((q.items || [])[0]?.taxRate ?? 0);
    setLines(
      (q.items || []).map((it: any, i: number) => ({
        id: it.id,
        sortOrder: it.sortOrder ?? i,
        description: it.description,
        quantity: it.quantity,
        unitPriceCents: it.unitPriceCents,
        taxRate: it.taxRate ?? 0,
      }))
    );
  }, []);

  useEffect(() => {
    if (isNew) {
      setLoading(false);
      setQuote(null);
      setTitle('');
      setStatus('DRAFT');
      setCurrency('USD');
      setDueDate('');
      setInternalNotes('');
      setLines([]);
      setDiscountCents(0);
      setShippingCents(0);
      setTaxRatePct(0);
      setCreating(false);
      createdRef.current = false;
      (async () => {
        try {
          const [cl, prods] = await Promise.all([
            apiRequest<Client[]>('/clients'),
            apiRequest<Product[]>('/products?active=true').catch(() => [] as Product[]),
          ]);
          setClients(cl);
          setProducts(prods);
        } catch (e: unknown) {
          setError(e instanceof Error ? e.message : 'Failed to load clients');
        }
      })();
      return;
    }
    if (!quoteId) return;
    (async () => {
      try {
        setLoading(true);
        const [q, prods] = await Promise.all([
          quotesApi.get(quoteId),
          apiRequest<Product[]>('/products?active=true').catch(() => [] as Product[]),
        ]);
        hydrate(q);
        setProducts(prods);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load quote');
      } finally {
        setLoading(false);
      }
    })();
  }, [quoteId, isNew, hydrate]);

  const buildPayload = useCallback(
    (overrides: Record<string, unknown> = {}) => ({
      title: title.trim(),
      currency,
      dueDate: dueDate || null,
      internalNotes: internalNotes || null,
      discountCents,
      shippingCents,
      items: lines.map((l, i) => ({
        sortOrder: i,
        description: l.description,
        quantity: l.quantity,
        unitPriceCents: l.unitPriceCents,
        taxRate: taxRatePct,
      })),
      ...overrides,
    }),
    [title, currency, dueDate, internalNotes, discountCents, shippingCents, lines, taxRatePct]
  );

  // Defer creating the quote row until a client is picked — collapses what used to be a
  // separate "pick a client" page into this same screen (line items can be entered first).
  useEffect(() => {
    if (!isNew || !clientId || creating || createdRef.current) return;
    createdRef.current = true;
    setCreating(true);
    setError(null);
    (async () => {
      try {
        const created = await quotesApi.create({ clientId, title: title.trim() || undefined });
        const saved = await quotesApi.update(created.id, buildPayload());
        navigate(`/app/quotes/${saved.id}`, { replace: true });
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to create quote');
        createdRef.current = false;
        setCreating(false);
      }
    })();
  }, [isNew, clientId, creating, title, buildPayload, navigate]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => {
      const emails = (c.contacts || []).map((x) => x.email).join(' ');
      return (c.displayName || '').toLowerCase().includes(q) || emails.toLowerCase().includes(q);
    });
  }, [clients, clientSearch]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return [];
    return products.filter((p) => p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q));
  }, [products, productSearch]);

  const subtotalCents = lines.reduce((s, l) => s + Math.round(l.quantity * l.unitPriceCents), 0);
  const taxCents = lines.reduce((s, l) => s + Math.round((Math.round(l.quantity * l.unitPriceCents) * taxRatePct) / 100), 0);
  const totalCents = Math.max(0, subtotalCents - discountCents + shippingCents + taxCents);
  const converted = Boolean(quote?.convertedInvoiceId);

  const addProduct = (p: Product) => {
    setLines((prev) => [
      ...prev,
      { sortOrder: prev.length, description: p.name, quantity: 1, unitPriceCents: p.rateCents, taxRate: taxRatePct },
    ]);
    setProductSearch('');
  };
  const addCustom = () => {
    setLines((prev) => [...prev, { sortOrder: prev.length, description: 'Line item', quantity: 1, unitPriceCents: 0, taxRate: taxRatePct }]);
  };
  const updateLine = (i: number, field: keyof QuoteLine, value: string | number) => {
    setLines((prev) => {
      const next = [...prev];
      next[i] = { ...next[i], [field]: value };
      return next;
    });
  };
  const removeLine = (i: number) => setLines((prev) => prev.filter((_, idx) => idx !== i).map((l, idx) => ({ ...l, sortOrder: idx })));

  const save = async (overrides: Record<string, unknown> = {}) => {
    if (!quoteId || isNew) return;
    try {
      setSaving(true);
      setError(null);
      setSaveSuccess(false);
      const q = await quotesApi.update(quoteId, buildPayload(overrides));
      hydrate(q);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (next: (typeof STATUSES)[number]) => {
    setStatus(next);
    await save({ status: next });
  };

  const doConvert = async () => {
    if (!quoteId || isNew) return;
    try {
      setSaving(true);
      setError(null);
      // Persist latest edits first so the invoice matches what's on screen.
      await quotesApi.update(quoteId, buildPayload());
      const invoice = await quotesApi.convert(quoteId);
      setConvertOpen(false);
      navigate(`/app/invoices/${invoice.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to convert quote');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }
  if (!isNew && !quote) {
    return (
      <Box>
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/app/quotes')} sx={{ mb: 2 }}>
          Back to quotes
        </Button>
        <Alert severity="error">{error || 'Quote not found'}</Alert>
      </Box>
    );
  }

  const cur = currency in CURRENCY_DETAILS ? currency : 'USD';
  const selectedClient = clients.find((c) => c.id === clientId);
  const statusStyle = QUOTE_STATUS_STYLE[status] ?? QUOTE_STATUS_STYLE.DRAFT;

  return (
    <Box sx={{ maxWidth: 920 }}>
      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 3 }}>
        <IconButton onClick={() => navigate('/app/quotes')} size="small">
          <ArrowBack />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h5" fontWeight={700} noWrap>
            {quote?.quoteNumber ?? 'New quote'}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {quote?.client?.displayName ?? selectedClient?.displayName ?? 'Pick a client to get started'}
          </Typography>
        </Box>
        {!isNew && <StatusPill label={statusStyle.label} tone={statusStyle.tone} />}
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {saveSuccess && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSaveSuccess(false)}>
          Quote saved.
        </Alert>
      )}
      {converted && (
        <Alert
          severity="info"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => navigate(`/app/invoices/${quote.convertedInvoiceId}`)}>
              Open invoice
            </Button>
          }
        >
          This quote was turned into an invoice. Editing it here won't change the invoice.
        </Alert>
      )}

      <Stack spacing={3}>
        <Card>
          <CardContent>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField label="Title" fullWidth size="small" value={title} onChange={(e) => setTitle(e.target.value)} />
              {isNew ? (
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  {clientId ? (
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Typography variant="body2" noWrap>
                        Client: <strong>{selectedClient?.displayName ?? '…'}</strong>
                      </Typography>
                      {!creating && (
                        <Button size="small" onClick={() => setClientId('')} sx={{ textTransform: 'none' }}>
                          Change
                        </Button>
                      )}
                    </Stack>
                  ) : (
                    <TextField
                      fullWidth
                      size="small"
                      placeholder="Search clients to pick one…"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <Search fontSize="small" />
                          </InputAdornment>
                        ),
                      }}
                    />
                  )}
                </Box>
              ) : (
                <TextField
                  select
                  label="Status"
                  size="small"
                  value={status}
                  onChange={(e) => changeStatus(e.target.value as (typeof STATUSES)[number])}
                  sx={{ minWidth: 160 }}
                >
                  {STATUSES.map((s) => (
                    <MenuItem key={s} value={s}>
                      {QUOTE_STATUS_STYLE[s]?.label ?? s}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            </Stack>
            {isNew && !clientId && clientSearch.trim() !== '' && (
              <Paper variant="outlined" sx={{ mt: 1.5, maxHeight: 240, overflow: 'auto' }}>
                <List dense disablePadding>
                  {filteredClients.length === 0 ? (
                    <ListItem>
                      <ListItemText primary="No clients found." />
                    </ListItem>
                  ) : (
                    filteredClients.map((c) => {
                      const inactive = c.status === 'INACTIVE';
                      return (
                        <Tooltip key={c.id} title={inactive ? 'Inactive — reactivate in Clients first.' : ''} placement="left">
                          <ListItem
                            disablePadding
                            onClick={() => {
                              if (inactive) return;
                              setClientId(c.id);
                              setClientSearch('');
                            }}
                            sx={{
                              px: 1.5,
                              py: 0.75,
                              cursor: inactive ? 'default' : 'pointer',
                              opacity: inactive ? 0.55 : 1,
                              '&:hover': { bgcolor: inactive ? undefined : 'action.hover' },
                            }}
                          >
                            <ListItemText
                              primary={c.displayName}
                              secondary={(() => {
                                const p = c.contacts?.find((x) => x.isPrimaryContact) || c.contacts?.[0];
                                return p ? [`${p.firstName} ${p.lastName}`.trim(), p.email].filter(Boolean).join(' • ') : undefined;
                              })()}
                            />
                          </ListItem>
                        </Tooltip>
                      );
                    })
                  )}
                </List>
              </Paper>
            )}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }}>
              <TextField
                select
                label="Currency"
                size="small"
                value={cur}
                onChange={(e) => setCurrency(e.target.value)}
                sx={{ minWidth: 200 }}
              >
                {CURRENCIES.map((c) => (
                  <MenuItem key={c} value={c}>
                    {CURRENCY_DETAILS[c]?.label ?? c}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Valid until"
                type="date"
                size="small"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                InputLabelProps={{ shrink: true }}
                sx={{ minWidth: 200 }}
              />
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>
              Line items
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
              <TextField
                size="small"
                placeholder="Search products…"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                InputProps={{ startAdornment: <InputAdornment position="start"><Search /></InputAdornment> }}
                sx={{ maxWidth: 300 }}
              />
              <Button variant="outlined" size="small" startIcon={<AddIcon />} onClick={addCustom}>
                Add custom item
              </Button>
            </Stack>
            {productSearch.trim() !== '' && (
              <Paper variant="outlined" sx={{ p: 1.5, mb: 2, maxHeight: 240, overflow: 'auto' }}>
                {filteredProducts.length === 0 ? (
                  <Typography variant="caption" color="text.secondary">No matching products.</Typography>
                ) : (
                  <List dense disablePadding>
                    {filteredProducts.map((p) => (
                      <ListItem
                        key={p.id}
                        disablePadding
                        secondaryAction={
                          <Button size="small" variant="outlined" onClick={() => addProduct(p)}>
                            Add
                          </Button>
                        }
                        sx={{ py: 0.5 }}
                      >
                        <ListItemText primary={p.name} secondary={`${formatMoney(p.rateCents, cur)} • ${p.category}`} />
                      </ListItem>
                    ))}
                  </List>
                )}
              </Paper>
            )}

            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell width={40}>#</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell align="right" width={90}>Qty</TableCell>
                    <TableCell align="right" width={120}>Rate</TableCell>
                    <TableCell align="right" width={110}>Total</TableCell>
                    <TableCell width={48} />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {lines.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6}>
                        <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                          No line items yet. Search a product or add a custom item.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    lines.map((line, i) => (
                      <TableRow key={i}>
                        <TableCell>{i + 1}</TableCell>
                        <TableCell>
                          <TextField size="small" fullWidth value={line.description} onChange={(e) => updateLine(i, 'description', e.target.value)} />
                        </TableCell>
                        <TableCell align="right">
                          <TextField
                            size="small"
                            type="number"
                            value={line.quantity}
                            onChange={(e) => updateLine(i, 'quantity', parseFloat(e.target.value) || 0)}
                            inputProps={{ min: 0.01, step: 0.01 }}
                            sx={{ width: 80 }}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <TextField
                            size="small"
                            type="number"
                            value={(line.unitPriceCents / 100).toFixed(2)}
                            onChange={(e) => updateLine(i, 'unitPriceCents', Math.round((parseFloat(e.target.value) || 0) * 100))}
                            inputProps={{ min: 0, step: 0.01 }}
                            sx={{ width: 100 }}
                          />
                        </TableCell>
                        <TableCell align="right">{formatMoney(Math.round(line.quantity * line.unitPriceCents), cur)}</TableCell>
                        <TableCell>
                          <IconButton size="small" color="error" onClick={() => removeLine(i)}>
                            <Delete fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
              <Stack spacing={1} sx={{ width: 320 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="text.secondary">Subtotal</Typography>
                  <Typography variant="body2">{formatMoney(subtotalCents, cur)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="text.secondary">Discount</Typography>
                  <TextField
                    size="small"
                    type="number"
                    value={(discountCents / 100).toFixed(2)}
                    onChange={(e) => setDiscountCents(Math.max(0, Math.round((parseFloat(e.target.value) || 0) * 100)))}
                    inputProps={{ min: 0, step: 0.01 }}
                    sx={{ width: 120 }}
                  />
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="text.secondary">Shipping</Typography>
                  <TextField
                    size="small"
                    type="number"
                    value={(shippingCents / 100).toFixed(2)}
                    onChange={(e) => setShippingCents(Math.max(0, Math.round((parseFloat(e.target.value) || 0) * 100)))}
                    inputProps={{ min: 0, step: 0.01 }}
                    sx={{ width: 120 }}
                  />
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="text.secondary">Tax %</Typography>
                  <TextField
                    size="small"
                    type="number"
                    value={taxRatePct}
                    onChange={(e) => setTaxRatePct(Math.max(0, parseFloat(e.target.value) || 0))}
                    inputProps={{ min: 0, step: 0.5 }}
                    sx={{ width: 120 }}
                  />
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">Tax</Typography>
                  <Typography variant="body2">{formatMoney(taxCents, cur)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="body1" fontWeight={700}>Total</Typography>
                  <Typography variant="body1" fontWeight={700}>{formatMoney(totalCents, cur)}</Typography>
                </Box>
              </Stack>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>
              Internal notes (not shown to the client)
            </Typography>
            <TextField fullWidth multiline minRows={3} size="small" value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} placeholder="Notes for your team…" />
          </CardContent>
        </Card>

        <Stack direction="row" spacing={2} flexWrap="wrap">
          <Button
            variant="contained"
            startIcon={<Save />}
            onClick={() => save()}
            disabled={saving || isNew || creating}
          >
            {isNew ? (creating ? 'Creating…' : 'Pick a client to save') : 'Save quote'}
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={<CheckCircle />}
            onClick={() => setConvertOpen(true)}
            disabled={saving || isNew || creating || converted || lines.length === 0}
            sx={{ background: 'var(--flow-gradient)', '&:hover': { background: 'var(--flow-gradient-hover)' } }}
          >
            Convert to invoice
          </Button>
        </Stack>
      </Stack>

      <Dialog open={convertOpen} onClose={() => setConvertOpen(false)}>
        <DialogTitle>Convert quote to invoice?</DialogTitle>
        <DialogContent>
          <Typography>
            This creates a new <strong>draft invoice</strong> for {quote?.client?.displayName ?? 'this client'} with the same
            line items and totals. The quote is marked <strong>Accepted</strong>. You can review and finalize the invoice
            afterwards.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConvertOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => doConvert()} disabled={saving}>
            Convert
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
