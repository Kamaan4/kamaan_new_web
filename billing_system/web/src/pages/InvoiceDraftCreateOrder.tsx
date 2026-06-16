import React from 'react';
import type { NavigateFunction } from 'react-router-dom';
import {
  Box,
  Typography,
  Button,
  TextField,
  MenuItem,
  Alert,
  Stack,
  Card,
  CardContent,
  IconButton,
  List,
  ListItem,
  ListItemText,
  InputAdornment,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Tooltip,
  Link,
} from '@mui/material';
import {
  ArrowBack,
  Save,
  PictureAsPdf,
  Delete,
  DragIndicator,
  Search,
  CheckCircle,
  EditOutlined,
  InfoOutlined,
  Language,
  Apps,
} from '@mui/icons-material';
import { CURRENCY_DETAILS, formatMoney } from '../utils/invoiceCurrency';
import { useAuth } from '../context/AuthContext';
import BillableItemsPicker from '../components/BillableItemsPicker';

export interface Product {
  id: string;
  name: string;
  description: string | null;
  rateCents: number;
  category: string;
  isActive: boolean;
}

export interface InvoiceContact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  mobile?: string | null;
  isPrimaryContact: boolean;
  isBillingContact: boolean;
}

export interface Client {
  id: string;
  displayName: string;
  status?: 'PROSPECT' | 'ACTIVE' | 'INACTIVE';
  defaultCurrency?: string | null;
  contacts?: InvoiceContact[];
}

export interface BankAccount {
  id: string;
  name: string;
  bankName?: string;
  accountNumber?: string;
  isDefault: boolean;
}

export interface InvoiceLine {
  id?: string;
  sortOrder: number;
  description: string;
  quantity: number;
  unitPriceCents: number;
  taxRate: number;
  lineTotalCents: number;
  productId?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string | null;
  status: string;
  currency: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  internalNotes: string | null;
  clientId: string | null;
  bankAccountId: string | null;
  client: Client | null;
  bankAccount: BankAccount | null;
  items: InvoiceLine[];
  tags?: string | null;
}

const CURRENCIES = Object.keys(CURRENCY_DETAILS);

export interface InvoiceDraftCreateOrderProps {
  navigate: NavigateFunction;
  creating: boolean;
  invoice: Invoice | null;
  error: string | null;
  saveSuccess: boolean;
  onDismissError: () => void;
  onDismissSuccess: () => void;
  productSearch: string;
  setProductSearch: (v: string) => void;
  filteredProducts: Product[];
  addProductToLines: (p: Product) => void;
  setShowProductPicker: (v: boolean) => void;
  setShowAddProductDialog: (v: boolean) => void;
  lines: InvoiceLine[];
  removeLine: (index: number) => void;
  updateLine: (index: number, field: keyof InvoiceLine, value: number | string) => void;
  moveLine: (from: number, to: number) => void;
  clientSearch: string;
  setClientSearch: (v: string) => void;
  clientId: string;
  setClientId: (v: string) => void;
  filteredClients: Client[];
  clients: Client[];
  bankAccounts: BankAccount[];
  bankAccountId: string;
  setBankAccountId: (v: string) => void;
  currency: string;
  setCurrency: (v: string) => void;
  invoiceTags: string[];
  setInvoiceTags: React.Dispatch<React.SetStateAction<string[]>>;
  tagInput: string;
  setTagInput: (v: string) => void;
  internalNotes: string;
  setInternalNotes: (v: string) => void;
  dueDate: string;
  setDueDate: (v: string) => void;
  subtotalCents: number;
  taxCents: number;
  taxRatePct: number;
  setTaxRatePct: (n: number) => void;
  estimatedTotalCents: number;
  discountCents: number;
  shippingCents: number;
  discountOpen: boolean;
  setDiscountOpen: (v: boolean) => void;
  shippingOpen: boolean;
  setShippingOpen: (v: boolean) => void;
  discountInput: string;
  setDiscountInput: (v: string) => void;
  shippingInput: string;
  setShippingInput: (v: string) => void;
  setDiscountCents: (n: number) => void;
  setShippingCents: (n: number) => void;
  saving: boolean;
  saveDraft: () => void;
  openPdf: () => void;
  setFinalizeOpen: (v: boolean) => void;
  onAddBillables: (ids: string[]) => Promise<void>;
}

export default function InvoiceDraftCreateOrder(props: InvoiceDraftCreateOrderProps) {
  const {
    navigate,
    creating,
    invoice,
    error,
    saveSuccess,
    onDismissError,
    onDismissSuccess,
    productSearch,
    setProductSearch,
    filteredProducts,
    addProductToLines,
    setShowProductPicker,
    setShowAddProductDialog,
    lines,
    removeLine,
    updateLine,
    moveLine,
    clientSearch,
    setClientSearch,
    clientId,
    setClientId,
    filteredClients,
    clients,
    bankAccounts,
    bankAccountId,
    setBankAccountId,
    currency,
    setCurrency,
    invoiceTags,
    setInvoiceTags,
    tagInput,
    setTagInput,
    internalNotes,
    setInternalNotes,
    dueDate,
    setDueDate,
    subtotalCents,
    taxCents,
    taxRatePct,
    setTaxRatePct,
    estimatedTotalCents,
    discountCents,
    shippingCents,
    discountOpen,
    setDiscountOpen,
    shippingOpen,
    setShippingOpen,
    discountInput,
    setDiscountInput,
    shippingInput,
    setShippingInput,
    setDiscountCents,
    setShippingCents,
    saving,
    saveDraft,
    openPdf,
    setFinalizeOpen,
    onAddBillables,
  } = props;

  const { company } = useAuth();
  const notesRef = React.useRef<HTMLTextAreaElement | null>(null);
  const cur = currency in CURRENCY_DETAILS ? currency : 'USD';
  const marketLabel = CURRENCY_DETAILS[cur]?.market ?? '—';

  const cardSx = {
    bgcolor: 'background.paper',
    borderRadius: 2,
    border: '1px solid',
    borderColor: 'divider',
    boxShadow: 'none',
  };

  return (
    <Box
      sx={{
        bgcolor: '#f4f4f4',
        m: { xs: -2, sm: -3 },
        p: { xs: 2, sm: 3 },
        minHeight: '100%',
      }}
    >
      {creating && !invoice && (
        <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>
          Creating draft…
        </Alert>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={onDismissError}>
          {error}
        </Alert>
      )}
      {saveSuccess && (
        <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }} onClose={onDismissSuccess}>
          Draft saved.
        </Alert>
      )}

      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 3 }}>
        <IconButton onClick={() => navigate('/app/invoices')} size="small" aria-label="Back">
          <ArrowBack />
        </IconButton>
        <EditOutlined sx={{ color: 'text.secondary', fontSize: 22 }} />
        <Typography variant="h5" fontWeight={600} sx={{ color: 'text.primary', letterSpacing: '-0.02em' }}>
          Create order
        </Typography>
      </Stack>

      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={3} alignItems="flex-start">
        <Box sx={{ flex: 1, minWidth: 0, width: '100%' }}>
          <Card sx={cardSx}>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
                Products
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }} alignItems={{ sm: 'center' }}>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Search products"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search sx={{ color: 'text.secondary', fontSize: 22 }} />
                      </InputAdornment>
                    ),
                  }}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                      bgcolor: 'background.paper',
                    },
                  }}
                />
                <Stack direction="row" spacing={1} flexShrink={0}>
                  <Button variant="outlined" size="medium" onClick={() => setShowProductPicker(true)} sx={{ textTransform: 'none', borderRadius: 2 }}>
                    Browse
                  </Button>
                  <Button variant="outlined" size="medium" onClick={() => setShowAddProductDialog(true)} sx={{ textTransform: 'none', borderRadius: 2 }}>
                    Add custom item
                  </Button>
                </Stack>
              </Stack>

              {productSearch.trim() !== '' && (
                <Paper variant="outlined" sx={{ p: 2, mb: 2, maxHeight: 280, overflow: 'auto', borderRadius: 2 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                    {filteredProducts.length > 0
                      ? `${filteredProducts.length} product${filteredProducts.length === 1 ? '' : 's'} found — click Add`
                      : 'No matching products.'}
                  </Typography>
                  {filteredProducts.length > 0 ? (
                    <List dense disablePadding>
                      {filteredProducts.map((product) => (
                        <ListItem
                          key={product.id}
                          disablePadding
                          secondaryAction={
                            <Button size="small" variant="outlined" onClick={() => { addProductToLines(product); setProductSearch(''); }}>
                              Add
                            </Button>
                          }
                          sx={{ py: 0.5 }}
                        >
                          <ListItemText
                            primary={product.name}
                            secondary={`${formatMoney(product.rateCents, cur)} • ${product.category}`}
                            primaryTypographyProps={{ fontSize: '0.9rem' }}
                            secondaryTypographyProps={{ fontSize: '0.75rem' }}
                          />
                        </ListItem>
                      ))}
                    </List>
                  ) : null}
                </Paper>
              )}

              <TableContainer component={Paper} variant="outlined" sx={{ mt: 1, borderRadius: 2 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell width={40}>#</TableCell>
                      <TableCell>Description</TableCell>
                      <TableCell align="right" width={100}>
                        Qty
                      </TableCell>
                      <TableCell align="right" width={120}>
                        Rate
                      </TableCell>
                      <TableCell align="right" width={100}>
                        Total
                      </TableCell>
                      <TableCell width={50} />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {lines.map((line, index) => (
                      <TableRow key={index}>
                        <TableCell>
                          <Stack direction="row" alignItems="center" spacing={0.5}>
                            <IconButton size="small" onClick={() => moveLine(index, index - 1)} disabled={index === 0}>
                              <DragIndicator fontSize="small" />
                            </IconButton>
                            {index + 1}
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <TextField
                            size="small"
                            fullWidth
                            value={line.description}
                            onChange={(e) => updateLine(index, 'description', e.target.value)}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <TextField
                            size="small"
                            type="number"
                            value={line.quantity}
                            onChange={(e) => updateLine(index, 'quantity', parseFloat(e.target.value) || 0)}
                            inputProps={{ min: 0.01, step: 0.01 }}
                            sx={{ width: 80 }}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <TextField
                            size="small"
                            type="number"
                            value={(line.unitPriceCents / 100).toFixed(2)}
                            onChange={(e) => updateLine(index, 'unitPriceCents', Math.round(parseFloat(e.target.value) * 100) || 0)}
                            inputProps={{ min: 0, step: 0.01 }}
                            sx={{ width: 100 }}
                          />
                        </TableCell>
                        <TableCell align="right">{formatMoney(Math.round(line.quantity * line.unitPriceCents), cur)}</TableCell>
                        <TableCell>
                          <IconButton size="small" color="error" onClick={() => removeLine(index)}>
                            <Delete fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>

          <BillableItemsPicker
            clientId={clientId}
            currency={cur}
            disabled={!invoice || creating}
            onAdd={onAddBillables}
          />

          <Card sx={{ ...cardSx, mt: 2 }}>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
                Payment
              </Typography>
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: 2,
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                }}
              >
                <Stack spacing={1.25}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2" color="text.primary">
                      Subtotal
                    </Typography>
                    <Typography variant="body2">{formatMoney(subtotalCents, cur)}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Link
                      component="button"
                      type="button"
                      variant="body2"
                      onClick={() => {
                        setDiscountInput((discountCents / 100).toFixed(2));
                        setDiscountOpen(true);
                      }}
                      sx={{ cursor: 'pointer', textDecoration: 'none', color: 'primary.main', fontSize: '0.875rem' }}
                    >
                      Add discount
                    </Link>
                    <Typography variant="body2" color="text.secondary">
                      {discountCents === 0 ? '—' : formatMoney(discountCents, cur)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Link
                      component="button"
                      type="button"
                      variant="body2"
                      onClick={() => {
                        setShippingInput((shippingCents / 100).toFixed(2));
                        setShippingOpen(true);
                      }}
                      sx={{ cursor: 'pointer', textDecoration: 'none', color: 'primary.main', fontSize: '0.875rem' }}
                    >
                      Add shipping or delivery
                    </Link>
                    <Typography variant="body2" color="text.secondary">
                      {shippingCents === 0 ? '—' : formatMoney(shippingCents, cur)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Stack direction="row" alignItems="center" spacing={0.75}>
                      <Typography variant="body2" color="text.primary">
                        Tax
                      </Typography>
                      <TextField
                        size="small"
                        type="number"
                        value={taxRatePct}
                        onChange={(e) => {
                          const n = parseFloat(e.target.value);
                          setTaxRatePct(Number.isFinite(n) ? Math.max(0, n) : 0);
                        }}
                        inputProps={{ min: 0, step: 0.5, 'aria-label': 'Tax rate percent' }}
                        sx={{ width: 78, '& .MuiOutlinedInput-root': { borderRadius: 1.5 } }}
                        InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
                      />
                      <Tooltip title="Tax rate applied to the line items. Leave at 0 for no tax.">
                        <InfoOutlined sx={{ fontSize: 18, color: 'text.secondary' }} />
                      </Tooltip>
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      {taxCents ? formatMoney(taxCents, cur) : '—'}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="body1" fontWeight={700}>
                      Total
                    </Typography>
                    <Typography variant="body1" fontWeight={700}>
                      {formatMoney(estimatedTotalCents, cur)}
                    </Typography>
                  </Box>
                </Stack>
              </Paper>
              {lines.length === 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 2, textAlign: 'center' }}>
                  Add a product to calculate total and view payment options
                </Typography>
              )}
            </CardContent>
          </Card>

          <Stack direction="row" spacing={2} flexWrap="wrap" sx={{ mt: 2 }}>
            <Button variant="contained" startIcon={<Save />} onClick={saveDraft} disabled={saving || !invoice || creating} sx={{ textTransform: 'none', borderRadius: 2 }}>
              Save draft
            </Button>
            <Button variant="outlined" startIcon={<PictureAsPdf />} onClick={openPdf} disabled={!invoice || creating} sx={{ textTransform: 'none', borderRadius: 2 }}>
              Generate PDF
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<CheckCircle />}
              onClick={() => setFinalizeOpen(true)}
              disabled={saving || !invoice || creating}
              sx={{
                textTransform: 'none',
                borderRadius: 2,
                background: 'var(--flow-gradient)',
                '&:hover': { background: 'var(--flow-gradient-hover)' },
              }}
            >
              Generate Invoice
            </Button>
          </Stack>
        </Box>

        <Box sx={{ width: { xs: '100%', lg: 380 }, flexShrink: 0 }}>
          <Card sx={cardSx}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle1" fontWeight={600}>
                  Notes
                </Typography>
                <IconButton size="small" aria-label="Edit notes" onClick={() => notesRef.current?.focus()}>
                  <EditOutlined fontSize="small" />
                </IconButton>
              </Box>
              <TextField
                inputRef={notesRef}
                fullWidth
                multiline
                minRows={3}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="No notes"
                size="small"
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </CardContent>
          </Card>

          <Card sx={{ ...cardSx, mt: 2 }}>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1.5 }}>
                Customer
              </Typography>
              <TextField
                fullWidth
                size="small"
                placeholder="Search or create a customer"
                value={clientId ? (clients.find((c) => c.id === clientId)?.displayName ?? '') : clientSearch}
                onChange={(e) => {
                  const v = e.target.value;
                  if (clientId) {
                    setClientId('');
                    setClientSearch(v);
                  } else {
                    setClientSearch(v);
                  }
                }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search sx={{ color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              {clientId && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  Selected: {clients.find((c) => c.id === clientId)?.displayName}
                  <Button size="small" sx={{ ml: 1 }} onClick={() => { setClientId(''); setClientSearch(''); }}>
                    Clear
                  </Button>
                </Typography>
              )}
              {clientSearch.trim() !== '' && !clientId && (
                <Paper variant="outlined" sx={{ p: 1.5, mt: 1, maxHeight: 220, overflow: 'auto', borderRadius: 2 }}>
                  <List dense disablePadding>
                    {filteredClients.map((client) => {
                      const inactive = client.status === 'INACTIVE';
                      return (
                        <Tooltip
                          key={client.id}
                          title={inactive ? 'Inactive — reactivate this client in Clients to assign them to invoices.' : ''}
                          placement="left"
                        >
                          <ListItem
                            disablePadding
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              if (inactive) return;
                              setClientId(client.id);
                              setClientSearch('');
                              const dc = client.defaultCurrency || company?.currency;
                              if (dc) setCurrency(dc);
                            }}
                            sx={{
                              py: 0.5,
                              borderRadius: 1,
                              cursor: inactive ? 'default' : 'pointer',
                              opacity: inactive ? 0.55 : 1,
                              '&:hover': { bgcolor: inactive ? undefined : 'action.hover' },
                            }}
                          >
                            <ListItemText
                              primary={client.displayName}
                              secondary={(() => {
                                const p = client.contacts?.find((x) => x.isPrimaryContact) || client.contacts?.[0];
                                return [p ? `${p.firstName} ${p.lastName}`.trim() : '', p?.email].filter(Boolean).join(' • ') || undefined;
                              })()}
                              primaryTypographyProps={{ fontSize: '0.9rem' }}
                              secondaryTypographyProps={{ fontSize: '0.75rem' }}
                            />
                          </ListItem>
                        </Tooltip>
                      );
                    })}
                  </List>
                </Paper>
              )}
              <Button size="small" sx={{ mt: 1, textTransform: 'none' }} onClick={() => navigate('/app/clients')}>
                Create new customer
              </Button>
            </CardContent>
          </Card>

          <Card sx={{ ...cardSx, mt: 2 }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Typography variant="subtitle1" fontWeight={600}>
                  Markets
                </Typography>
                <Apps sx={{ color: 'text.secondary', fontSize: 22 }} />
              </Box>
              <Chip
                icon={<Language sx={{ fontSize: '18px !important' }} />}
                label={marketLabel}
                variant="outlined"
                sx={{ borderRadius: 999, mb: 2, borderColor: 'divider', fontWeight: 500 }}
              />
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
                Currency
              </Typography>
              <TextField select fullWidth size="small" value={cur} onChange={(e) => setCurrency(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}>
                {CURRENCIES.map((c) => (
                  <MenuItem key={c} value={c}>
                    {CURRENCY_DETAILS[c]?.label ?? c}
                  </MenuItem>
                ))}
              </TextField>
            </CardContent>
          </Card>

          <Card sx={{ ...cardSx, mt: 2 }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle1" fontWeight={600}>
                  Tags
                </Typography>
                <IconButton size="small" onClick={() => document.getElementById('invoice-draft-tags-input')?.focus()}>
                  <EditOutlined fontSize="small" />
                </IconButton>
              </Box>
              <TextField
                id="invoice-draft-tags-input"
                fullWidth
                size="small"
                placeholder=""
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const t = tagInput.trim();
                    if (t && !invoiceTags.includes(t)) {
                      setInvoiceTags((prev) => [...prev, t]);
                      setTagInput('');
                    }
                  }
                }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
                {invoiceTags.map((tag) => (
                  <Chip key={tag} label={tag} size="small" onDelete={() => setInvoiceTags((prev) => prev.filter((x) => x !== tag))} />
                ))}
              </Box>
            </CardContent>
          </Card>

          <Card sx={{ ...cardSx, mt: 2 }}>
            <CardContent sx={{ p: 2.5 }}>
              <TextField
                fullWidth
                size="small"
                label="Due date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                InputLabelProps={{ shrink: true }}
                sx={{ mb: 2, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              <TextField
                select
                fullWidth
                size="small"
                label="Bank account (PDF)"
                value={bankAccountId}
                onChange={(e) => setBankAccountId(e.target.value)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              >
                <MenuItem value="">— Select —</MenuItem>
                {bankAccounts.map((b) => (
                  <MenuItem key={b.id} value={b.id}>
                    {b.bankName ? `${b.bankName} – ${b.name}` : b.name}
                    {b.isDefault ? ' (Default)' : ''}
                  </MenuItem>
                ))}
              </TextField>
            </CardContent>
          </Card>
        </Box>
      </Stack>

      <Dialog open={discountOpen} onClose={() => setDiscountOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Discount</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            margin="dense"
            label={`Amount (${CURRENCY_DETAILS[cur]?.symbol ?? cur})`}
            type="number"
            value={discountInput}
            onChange={(e) => setDiscountInput(e.target.value)}
            inputProps={{ min: 0, step: 0.01 }}
          />
          <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
            Subtracted from the subtotal before shipping and tax. Saved with the invoice and shown on the PDF.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setDiscountCents(0);
              setDiscountOpen(false);
            }}
          >
            Clear
          </Button>
          <Button onClick={() => setDiscountOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => {
              const n = Math.round(parseFloat(discountInput) * 100) || 0;
              setDiscountCents(Math.max(0, n));
              setDiscountOpen(false);
            }}
          >
            Apply
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={shippingOpen} onClose={() => setShippingOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Shipping or delivery</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            margin="dense"
            label={`Amount (${CURRENCY_DETAILS[cur]?.symbol ?? cur})`}
            type="number"
            value={shippingInput}
            onChange={(e) => setShippingInput(e.target.value)}
            inputProps={{ min: 0, step: 0.01 }}
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setShippingCents(0);
              setShippingOpen(false);
            }}
          >
            Clear
          </Button>
          <Button onClick={() => setShippingOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => {
              const n = Math.round(parseFloat(shippingInput) * 100) || 0;
              setShippingCents(Math.max(0, n));
              setShippingOpen(false);
            }}
          >
            Apply
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
