import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Typography,
  Button,
  TextField,
  MenuItem,
  Alert,
  CircularProgress,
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
} from '@mui/material';
import {
  ArrowBack,
  Save,
  PictureAsPdf,
  Add as AddIcon,
  Delete,
  DragIndicator,
  Search,
  CheckCircle,
  AccountBalance,
  Person,
  Note,
} from '@mui/icons-material';
import { apiRequest, ApiError, invoicePdfUrl } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { fmt, CURRENCY_DETAILS } from '../utils/invoiceCurrency';
import InvoiceDraftCreateOrder from './InvoiceDraftCreateOrder';

interface Product {
  id: string;
  name: string;
  description: string | null;
  rateCents: number;
  category: string;
  isActive: boolean;
}

interface InvoiceContact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  mobile?: string | null;
  isPrimaryContact: boolean;
  isBillingContact: boolean;
}

interface Client {
  id: string;
  displayName: string;
  status?: 'PROSPECT' | 'ACTIVE' | 'INACTIVE';
  defaultCurrency?: string | null;
  paymentTerms?: string;
  contacts?: InvoiceContact[];
}

interface BankAccount {
  id: string;
  name: string;
  bankName?: string;
  accountNumber?: string;
  isDefault: boolean;
}

interface InvoiceLine {
  id?: string;
  sortOrder: number;
  description: string;
  quantity: number;
  unitPriceCents: number;
  taxRate: number;
  lineTotalCents: number;
  productId?: string;
}

interface Payment {
  id: string;
  amountCents: number;
  method: string;
  reference: string | null;
  paidAt: string;
}

interface Invoice {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string | null;
  status: string;
  currency: string;
  subtotalCents: number;
  discountCents?: number;
  shippingCents?: number;
  taxCents: number;
  totalCents: number;
  amountPaidCents?: number;
  internalNotes: string | null;
  clientId: string | null;
  bankAccountId: string | null;
  client: Client | null;
  bankAccount: BankAccount | null;
  items: InvoiceLine[];
  payments?: Payment[];
  tags?: string | null;
}

const PAYMENT_METHODS: { value: string; label: string }[] = [
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
  { value: 'CASH', label: 'Cash' },
  { value: 'STRIPE', label: 'Stripe' },
  { value: 'PAYPAL', label: 'PayPal' },
  { value: 'OTHER', label: 'Other' },
];

function AddCustomLineDialog({
  open,
  onClose,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (description: string, quantity: number, unitPriceCents: number) => void;
}) {
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [rate, setRate] = useState('');
  const handleAdd = () => {
    const qty = parseFloat(quantity) || 1;
    const cents = Math.round((parseFloat(rate) || 0) * 100);
    onAdd(description || 'Line item', qty, cents);
    setDescription('');
    setQuantity('1');
    setRate('');
    onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Add custom item</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField fullWidth label="Product / description" size="small" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Consulting, Design work" />
          <TextField fullWidth label="Quantity" size="small" type="number" value={quantity} onChange={(e) => setQuantity(e.target.value)} inputProps={{ min: 0.01, step: 0.01 }} />
          <TextField fullWidth label="Rate ($)" size="small" type="number" value={rate} onChange={(e) => setRate(e.target.value)} inputProps={{ min: 0, step: 0.01 }} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={handleAdd} disabled={!description.trim()}>Add to invoice</Button>
      </DialogActions>
    </Dialog>
  );
}

const CURRENCIES = Object.keys(CURRENCY_DETAILS);

export default function InvoiceEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefillClientId = searchParams.get('clientId');
  const { company } = useAuth();
  // Route "invoices/new" has no :id param, so id is undefined; treat as create
  const isNew = !id || id === 'new';

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [showAddProductDialog, setShowAddProductDialog] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('BANK_TRANSFER');
  const [payReference, setPayReference] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [finalizeOpen, setFinalizeOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const createdRef = React.useRef(false);

  const [clientId, setClientId] = useState<string>('');
  const [bankAccountId, setBankAccountId] = useState<string>('');
  const [currency, setCurrency] = useState<string>(company?.currency || 'USD');
  const [invoiceTags, setInvoiceTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [lines, setLines] = useState<InvoiceLine[]>([]);
  const [discountCents, setDiscountCents] = useState(0);
  const [shippingCents, setShippingCents] = useState(0);
  const [taxRatePct, setTaxRatePct] = useState(0);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [shippingOpen, setShippingOpen] = useState(false);
  const [discountInput, setDiscountInput] = useState('');
  const [shippingInput, setShippingInput] = useState('');

  const loadInvoice = useCallback(async () => {
    if (isNew || !id || id === 'undefined') return;
    try {
      const data = await apiRequest<Invoice>(`/invoices/${id}`);
      setCreating(false);
      setInvoice(data);
      setClientId(data.clientId || '');
      setBankAccountId(data.bankAccountId || '');
      setCurrency(data.currency || company?.currency || 'USD');
      setInvoiceTags(data.tags ? data.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : []);
      setInternalNotes(data.internalNotes || '');
      setDueDate(data.dueDate ? data.dueDate.split('T')[0] : '');
      setDiscountCents(data.discountCents ?? 0);
      setShippingCents(data.shippingCents ?? 0);
      // Tax rate is stored per line; surface the first line's rate as the invoice-level rate.
      setTaxRatePct((data.items || [])[0]?.taxRate ?? 0);
      setLines(
        (data.items || []).map((item: any, i: number) => ({
          id: item.id,
          sortOrder: item.sortOrder ?? i,
          description: item.description,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
          taxRate: item.taxRate ?? 0,
          lineTotalCents: item.lineTotalCents ?? Math.round(item.quantity * item.unitPriceCents),
          productId: item.productId,
        }))
      );
    } catch (e: any) {
      setError(e.message || 'Failed to load invoice');
    } finally {
      setLoading(false);
    }
  }, [id, isNew, company?.currency]);

  const loadProducts = useCallback(async () => {
    try {
      const data = await apiRequest<Product[]>('/products?active=true');
      setProducts(data);
    } catch (_) {}
  }, []);

  const loadClients = useCallback(async () => {
    try {
      const data = await apiRequest<Client[]>('/clients');
      setClients(data);
    } catch (_) {}
  }, []);

  const loadBankAccounts = useCallback(async () => {
    try {
      const data = await apiRequest<BankAccount[]>('/bank-accounts');
      setBankAccounts(data);
    } catch (_) {}
  }, []);

  useEffect(() => {
    if (isNew) {
      setLoading(false);
      setInvoice(null);
      setLines([]);
      setClientId('');
      setBankAccountId('');
      setCurrency(company?.currency || 'USD');
      setInvoiceTags([]);
      setInternalNotes('');
      setDueDate('');
      setDiscountCents(0);
      setShippingCents(0);
      setTaxRatePct(0);
      loadProducts();
      loadClients();
      loadBankAccounts();
      if (!createdRef.current) {
        createdRef.current = true;
        setCreating(true);
        setError(null);
        apiRequest<Invoice>('/invoices', { method: 'POST', body: JSON.stringify({}) })
          .then((data) => {
            if (data?.id) {
              const cid = searchParams.get('clientId');
              navigate(
                `/app/invoices/${data.id}${cid ? `?clientId=${encodeURIComponent(cid)}` : ''}`,
                { replace: true }
              );
            } else {
              setError('Invalid response: no invoice id');
              setCreating(false);
              createdRef.current = false;
            }
          })
          .catch((e: any) => {
            setError(e.message || 'Failed to create draft');
            setCreating(false);
            createdRef.current = false;
          });
      }
      return;
    }
    if (!id || id === 'undefined') {
      navigate('/app/invoices', { replace: true });
      return;
    }
    setCreating(false);
    setLoading(true);
    loadInvoice();
    loadProducts();
    loadClients();
    loadBankAccounts();
  }, [
    id,
    isNew,
    company?.currency,
    loadInvoice,
    loadProducts,
    loadClients,
    loadBankAccounts,
    navigate,
    searchParams,
  ]);

  useEffect(() => {
    if (!invoice?.id || invoice?.status !== 'DRAFT' || !prefillClientId || clientId) return;
    setClientId(prefillClientId);
  }, [invoice?.id, invoice?.status, prefillClientId, clientId]);

  const filteredProducts = productSearch
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
          (p.description || '').toLowerCase().includes(productSearch.toLowerCase())
      )
    : products;

  const contactMatch = (c: Client, q: string) => {
    const pq = q.toLowerCase();
    const primary = c.contacts?.find((x) => x.isPrimaryContact) || c.contacts?.[0];
    const emails = (c.contacts || []).map((x) => x.email).join(' ');
    const phones = (c.contacts || []).flatMap((x) => [x.phone, x.mobile].filter(Boolean)).join(' ');
    return (
      (c.displayName || '').toLowerCase().includes(pq) ||
      emails.toLowerCase().includes(pq) ||
      [primary?.firstName, primary?.lastName].filter(Boolean).join(' ').toLowerCase().includes(pq) ||
      phones.toLowerCase().includes(pq)
    );
  };

  const filteredClients = clientSearch.trim() ? clients.filter((c) => contactMatch(c, clientSearch.trim())) : clients;

  const addProductToLines = (product: Product) => {
    const newLine: InvoiceLine = {
      sortOrder: lines.length,
      description: product.name,
      quantity: 1,
      unitPriceCents: product.rateCents,
      taxRate: 0,
      lineTotalCents: product.rateCents,
    };
    setLines((prev) => [...prev, newLine]);
  };

  const removeLine = (index: number) => {
    setLines((prev) => prev.filter((_, i) => i !== index).map((l, i) => ({ ...l, sortOrder: i })));
  };

  const updateLine = (index: number, field: keyof InvoiceLine, value: number | string) => {
    setLines((prev) => {
      const next = [...prev];
      const line = { ...next[index], [field]: value };
      if (field === 'quantity' || field === 'unitPriceCents') {
        line.lineTotalCents = Math.round((line.quantity || 1) * (line.unitPriceCents || 0));
      }
      next[index] = line;
      return next;
    });
  };

  const moveLine = (from: number, to: number) => {
    if (to < 0 || to >= lines.length) return;
    setLines((prev) => {
      const next = [...prev];
      const [removed] = next.splice(from, 1);
      next.splice(to, 0, removed);
      return next.map((l, i) => ({ ...l, sortOrder: i }));
    });
  };

  const saveDraft = async () => {
    if (!invoice || invoice.status !== 'DRAFT') {
      setError(invoice ? 'Only draft invoices can be saved.' : 'Please wait, invoice is still loading.');
      return;
    }
    try {
      setSaving(true);
      setError(null);
      setSaveSuccess(false);
      const payload = {
        clientId: clientId || null,
        bankAccountId: bankAccountId || null,
        internalNotes: internalNotes || null,
        dueDate: dueDate || null,
        currency: currency,
        tags: invoiceTags.length ? invoiceTags.join(',') : undefined,
        discountCents,
        shippingCents,
        items: lines.map((l, i) => ({
          sortOrder: i,
          description: l.description,
          quantity: l.quantity,
          unitPriceCents: l.unitPriceCents,
          taxRate: taxRatePct,
        })),
      };
      const data = await apiRequest<Invoice>(`/invoices/${invoice.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setInvoice(data);
      setLines((data.items || []).map((item: any, i: number) => ({
        id: item.id,
        sortOrder: item.sortOrder ?? i,
        description: item.description,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        taxRate: item.taxRate ?? 0,
        lineTotalCents: item.lineTotalCents ?? Math.round((item.quantity || 1) * (item.unitPriceCents || 0)),
        productId: item.productId,
      })));
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (e: any) {
      setError(e.message || 'Failed to save draft');
    } finally {
      setSaving(false);
    }
  };

  const addBillableItems = async (itemIds: string[]) => {
    if (!invoice) throw new Error('Invoice still loading');
    // Persist current edits first so they aren't lost when we reload after adding.
    await saveDraft();
    await apiRequest(`/invoices/${invoice.id}/add-billable-items`, {
      method: 'POST',
      body: JSON.stringify({ itemIds }),
    });
    await loadInvoice();
  };

  const handleCancelInvoice = async () => {
    if (!invoice) return;
    try {
      setSaving(true);
      setError(null);
      await apiRequest(`/invoices/${invoice.id}/cancel`, { method: 'POST' });
      setCancelOpen(false);
      loadInvoice();
    } catch (e: any) {
      setError(e.message || 'Failed to cancel invoice');
    } finally {
      setSaving(false);
    }
  };

  const openPdf = async () => {
    if (!invoice) return;
    // Open the tab synchronously (on the click) so the browser doesn't block it,
    // then point it at the URL once the short-lived download token resolves.
    const win = window.open('', '_blank', 'noopener,noreferrer');
    const url = await invoicePdfUrl(invoice.id);
    if (!url) {
      win?.close();
      setError('Please log in to generate PDF');
      return;
    }
    if (win) win.location.href = url;
    else window.open(url, '_blank', 'noopener,noreferrer');
  };

  const balanceCents = invoice ? Math.max(0, invoice.totalCents - (invoice.amountPaidCents || 0)) : 0;

  const openPaymentDialog = () => {
    setPayAmount((balanceCents / 100).toFixed(2));
    setPayMethod('BANK_TRANSFER');
    setPayReference('');
    setPayDate(new Date().toISOString().split('T')[0]);
    setPaymentOpen(true);
  };

  const handleRecordPayment = async () => {
    if (!invoice) return;
    const amountCents = Math.round((parseFloat(payAmount) || 0) * 100);
    if (amountCents <= 0) {
      setError('Enter a payment amount greater than zero.');
      return;
    }
    try {
      setSaving(true);
      setError(null);
      await apiRequest(`/invoices/${invoice.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amountCents,
          method: payMethod,
          reference: payReference || undefined,
          paidAt: payDate || undefined,
        }),
      });
      setPaymentOpen(false);
      loadInvoice();
    } catch (e: any) {
      setError(e.message || 'Failed to record payment');
    } finally {
      setSaving(false);
    }
  };

  const handleFinalize = async () => {
    if (!invoice) return;
    try {
      setSaving(true);
      setError(null);
      // Save draft first so latest changes are included
      const payload = {
        clientId: clientId || null,
        bankAccountId: bankAccountId || null,
        internalNotes: internalNotes || null,
        dueDate: dueDate || null,
        currency: currency,
        tags: invoiceTags.length ? invoiceTags.join(',') : undefined,
        discountCents,
        shippingCents,
        items: lines.map((l, i) => ({
          sortOrder: i,
          description: l.description,
          quantity: l.quantity,
          unitPriceCents: l.unitPriceCents,
          taxRate: taxRatePct,
        })),
      };
      await apiRequest(`/invoices/${invoice.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      const st =
        invoice.client?.status ??
        clients.find((c) => c.id === clientId)?.status;
      const activateClient = st === 'PROSPECT';
      await apiRequest(`/invoices/${invoice.id}/finalize`, {
        method: 'POST',
        body: JSON.stringify({ activateClient }),
      });
      setFinalizeOpen(false);
      loadInvoice();
      loadClients();
    } catch (e: any) {
      if (e instanceof ApiError && e.code === 'CLIENT_NEEDS_ACTIVATION') {
        setError(
          'This client is still a prospect. Save the draft, confirm the client is set to Active, then finalize again — or use Generate Invoice after activating the client from Clients.'
        );
      } else {
        setError(e.message || 'Failed to generate invoice');
      }
    } finally {
      setSaving(false);
    }
  };

  const subtotalCents = lines.reduce((s, l) => s + Math.round(l.quantity * l.unitPriceCents), 0);
  // Tax is the invoice-level rate applied per line (matches the server calculation).
  const taxCents = lines.reduce(
    (s, l) => s + Math.round((Math.round(l.quantity * l.unitPriceCents) * taxRatePct) / 100),
    0
  );
  const estimatedTotalCents = Math.max(0, subtotalCents - discountCents + shippingCents + taxCents);
  const totalCents = estimatedTotalCents;
  const showDraftCreateOrder = invoice?.status === 'DRAFT' || (isNew && creating && !invoice);

  if (loading && !invoice && !isNew) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 360 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!isNew && !invoice && !loading) {
    return (
      <Box>
        <Alert severity="error">Invoice not found</Alert>
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/app/invoices')} sx={{ mt: 2 }}>
          Back to Invoices
        </Button>
      </Box>
    );
  }

  if (!showDraftCreateOrder && !invoice) {
    return (
      <Box>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/app/invoices')} sx={{ mt: 2 }}>
          Back to Invoices
        </Button>
      </Box>
    );
  }

  return (
    <>
      {showDraftCreateOrder ? (
        <InvoiceDraftCreateOrder
          navigate={navigate}
          creating={creating}
          invoice={invoice}
          error={error}
          saveSuccess={saveSuccess}
          onDismissError={() => setError(null)}
          onDismissSuccess={() => setSaveSuccess(false)}
          productSearch={productSearch}
          setProductSearch={setProductSearch}
          filteredProducts={filteredProducts}
          addProductToLines={addProductToLines}
          setShowProductPicker={setShowProductPicker}
          setShowAddProductDialog={setShowAddProductDialog}
          lines={lines}
          removeLine={removeLine}
          updateLine={updateLine}
          moveLine={moveLine}
          clientSearch={clientSearch}
          setClientSearch={setClientSearch}
          clientId={clientId}
          setClientId={setClientId}
          filteredClients={filteredClients}
          clients={clients}
          bankAccounts={bankAccounts}
          bankAccountId={bankAccountId}
          setBankAccountId={setBankAccountId}
          currency={currency}
          setCurrency={setCurrency}
          invoiceTags={invoiceTags}
          setInvoiceTags={setInvoiceTags}
          tagInput={tagInput}
          setTagInput={setTagInput}
          internalNotes={internalNotes}
          setInternalNotes={setInternalNotes}
          dueDate={dueDate}
          setDueDate={setDueDate}
          subtotalCents={subtotalCents}
          taxCents={taxCents}
          taxRatePct={taxRatePct}
          setTaxRatePct={setTaxRatePct}
          estimatedTotalCents={estimatedTotalCents}
          discountCents={discountCents}
          shippingCents={shippingCents}
          discountOpen={discountOpen}
          setDiscountOpen={setDiscountOpen}
          shippingOpen={shippingOpen}
          setShippingOpen={setShippingOpen}
          discountInput={discountInput}
          setDiscountInput={setDiscountInput}
          shippingInput={shippingInput}
          setShippingInput={setShippingInput}
          setDiscountCents={setDiscountCents}
          setShippingCents={setShippingCents}
          saving={saving}
          saveDraft={saveDraft}
          openPdf={openPdf}
          setFinalizeOpen={setFinalizeOpen}
          onAddBillables={addBillableItems}
        />
      ) : (
    <Box>
      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 3 }}>
        <IconButton onClick={() => navigate('/app/invoices')} size="small">
          <ArrowBack />
        </IconButton>
        <Typography variant="h5" fontWeight={700}>
          {invoice!.status === 'DRAFT' ? `Draft · ${invoice!.invoiceNumber}` : `Invoice ${invoice!.invoiceNumber}`}
        </Typography>
        {invoice!.status === 'DRAFT' && (
          <Chip label="Draft" color="default" size="small" />
        )}
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {saveSuccess && (
        <Alert severity="success" sx={{ mb: 3 }} onClose={() => setSaveSuccess(false)}>
          Draft saved.
        </Alert>
      )}

      <Stack spacing={3}>
        {/* Client & Bank */}
        <Card>
          <CardContent>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Person /> Bill to
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Search by client name, contact name, email, or phone
            </Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="Search clients..."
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
                    <Search />
                  </InputAdornment>
                ),
              }}
              sx={{ mb: 1 }}
            />
            {clientId && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                Selected: {clients.find((c) => c.id === clientId)?.displayName}
                <Button size="small" sx={{ ml: 1 }} onClick={() => { setClientId(''); setClientSearch(''); }}>
                  Clear
                </Button>
              </Typography>
            )}
            {clientSearch.trim() !== '' && !clientId && (
              <Paper variant="outlined" sx={{ p: 2, mb: 2, maxHeight: 260, overflow: 'auto' }}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                  {filteredClients.length > 0
                    ? `${filteredClients.length} client${filteredClients.length === 1 ? '' : 's'} found — click to select`
                    : 'No matching clients.'}
                </Typography>
                {filteredClients.length > 0 ? (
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
                ) : null}
              </Paper>
            )}
            <Typography variant="subtitle1" fontWeight={600} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 2 }}>
              <AccountBalance /> Bank account (for payment details on PDF)
            </Typography>
            <TextField
              select
              fullWidth
              size="small"
              label="Bank account"
              value={bankAccountId}
              onChange={(e) => setBankAccountId(e.target.value)}
            >
              <MenuItem value="">— Select bank account —</MenuItem>
              {bankAccounts.map((b) => (
                <MenuItem key={b.id} value={b.id}>
                  {b.bankName ? `${b.bankName} – ${b.name}` : b.name}
                  {b.isDefault && ' (Default)'}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              fullWidth
              size="small"
              label="Currency (billing currency)"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              sx={{ mt: 2 }}
            >
              {CURRENCIES.map((c) => (
                <MenuItem key={c} value={c}>{c}</MenuItem>
              ))}
            </TextField>
            <Box sx={{ mt: 2 }}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Tags (press Enter to add)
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
                    if (t && !invoiceTags.includes(t)) {
                      setInvoiceTags((prev) => [...prev, t]);
                      setTagInput('');
                    }
                  }
                }}
              />
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
                {invoiceTags.map((tag) => (
                  <Chip
                    key={tag}
                    label={tag}
                    size="small"
                    onDelete={() => setInvoiceTags((prev) => prev.filter((x) => x !== tag))}
                  />
                ))}
              </Box>
            </Box>
            <TextField
              fullWidth
              size="small"
              label="Due date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={{ mt: 2 }}
            />
          </CardContent>
        </Card>

        {/* Products / Line items */}
        <Card>
          <CardContent>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>
              Line items
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Search and add from your product list, or create a product right here.
            </Typography>
            <Stack direction="row" spacing={2} sx={{ mb: 2 }} flexWrap="wrap">
              <TextField
                size="small"
                placeholder="Search products..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search />
                    </InputAdornment>
                  ),
                }}
                sx={{ maxWidth: 280 }}
              />
              <Button
                variant="outlined"
                size="small"
                startIcon={<AddIcon />}
                onClick={() => setShowProductPicker(true)}
              >
                Show all products
              </Button>
              <Button
                variant="outlined"
                size="small"
                startIcon={<AddIcon />}
                onClick={() => setShowAddProductDialog(true)}
                color="primary"
              >
                Create product here
              </Button>
            </Stack>

            {/* Inline search results - show as you type */}
            {productSearch.trim() !== '' && (
              <Paper variant="outlined" sx={{ p: 2, mb: 2, maxHeight: 280, overflow: 'auto' }}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                  {filteredProducts.length > 0
                    ? `${filteredProducts.length} product${filteredProducts.length === 1 ? '' : 's'} found — click Add to put on invoice`
                    : 'No matching products. Add from list or create product here.'}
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
                          secondary={`$${fmt(product.rateCents)} • ${product.category}`}
                          primaryTypographyProps={{ fontSize: '0.9rem' }}
                          secondaryTypographyProps={{ fontSize: '0.75rem' }}
                        />
                      </ListItem>
                    ))}
                  </List>
                ) : null}
              </Paper>
            )}

            <TableContainer component={Paper} variant="outlined" sx={{ mt: 2 }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell width={40}>#</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell align="right" width={100}>Qty</TableCell>
                    <TableCell align="right" width={120}>Rate ($)</TableCell>
                    <TableCell align="right" width={100}>Total</TableCell>
                    <TableCell width={50}></TableCell>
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
                      <TableCell align="right">${(line.quantity * line.unitPriceCents / 100).toFixed(2)}</TableCell>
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
            <Stack spacing={0.5} sx={{ mt: 2, maxWidth: 280, ml: 'auto' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">Subtotal</Typography>
                <Typography variant="body2">${(subtotalCents / 100).toFixed(2)}</Typography>
              </Box>
              {discountCents > 0 && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">Discount</Typography>
                  <Typography variant="body2">−${(discountCents / 100).toFixed(2)}</Typography>
                </Box>
              )}
              {shippingCents > 0 && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">Shipping</Typography>
                  <Typography variant="body2">${(shippingCents / 100).toFixed(2)}</Typography>
                </Box>
              )}
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">Tax{taxRatePct ? ` (${taxRatePct}%)` : ''}</Typography>
                <Typography variant="body2">${(taxCents / 100).toFixed(2)}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 0.5, borderTop: '1px solid', borderColor: 'divider' }}>
                <Typography variant="body2" fontWeight={700}>Total</Typography>
                <Typography variant="body2" fontWeight={700}>${(totalCents / 100).toFixed(2)}</Typography>
              </Box>
              {(invoice!.amountPaidCents || 0) > 0 && (
                <>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">Paid</Typography>
                    <Typography variant="body2" color="success.main">−${((invoice!.amountPaidCents || 0) / 100).toFixed(2)}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" fontWeight={700}>Balance due</Typography>
                    <Typography variant="body2" fontWeight={700}>${(balanceCents / 100).toFixed(2)}</Typography>
                  </Box>
                </>
              )}
            </Stack>
          </CardContent>
        </Card>

        {/* Internal notes */}
        <Card>
          <CardContent>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Note /> Internal notes (not shown on PDF)
            </Typography>
            <TextField
              fullWidth
              multiline
              rows={3}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Notes for your team..."
              size="small"
            />
          </CardContent>
        </Card>

        {/* Payment history */}
        {(invoice!.payments?.length ?? 0) > 0 && (
          <Card>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={600} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AccountBalance /> Payments
              </Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Date</TableCell>
                      <TableCell>Method</TableCell>
                      <TableCell>Reference</TableCell>
                      <TableCell align="right">Amount</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(invoice!.payments || []).map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>{new Date(p.paidAt).toLocaleDateString()}</TableCell>
                        <TableCell>{PAYMENT_METHODS.find((m) => m.value === p.method)?.label || p.method}</TableCell>
                        <TableCell>{p.reference || '—'}</TableCell>
                        <TableCell align="right">${(p.amountCents / 100).toFixed(2)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <Stack direction="row" spacing={2} flexWrap="wrap">
          {invoice!.status === 'DRAFT' && (
            <>
              <Button variant="contained" startIcon={<Save />} onClick={saveDraft} disabled={saving}>
                Save draft
              </Button>
              <Button variant="outlined" startIcon={<PictureAsPdf />} onClick={openPdf}>
                Generate PDF
              </Button>
              <Button
                variant="contained"
                color="primary"
                startIcon={<CheckCircle />}
                onClick={() => setFinalizeOpen(true)}
                disabled={saving}
                sx={{ background: 'var(--flow-gradient)', '&:hover': { background: 'var(--flow-gradient-hover)' } }}
              >
                Generate Invoice
              </Button>
            </>
          )}
          {(invoice!.status === 'SENT' || invoice!.status === 'OVERDUE') && (
            <>
              <Button variant="outlined" startIcon={<PictureAsPdf />} onClick={openPdf}>
                View PDF
              </Button>
              <Button
                variant="contained"
                color="success"
                startIcon={<CheckCircle />}
                onClick={openPaymentDialog}
              >
                Record payment
              </Button>
              <Button variant="text" color="error" onClick={() => setCancelOpen(true)}>
                Cancel invoice
              </Button>
            </>
          )}
          {invoice!.status === 'PAID' && (
            <Button variant="outlined" startIcon={<PictureAsPdf />} onClick={openPdf}>
              View PDF
            </Button>
          )}
        </Stack>
      </Stack>
      </Box>
      )}

      <Dialog open={showProductPicker} onClose={() => setShowProductPicker(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add product to invoice</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            size="small"
            placeholder="Search..."
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
            sx={{ mb: 2 }}
          />
          <List dense>
            {filteredProducts.map((product) => (
              <ListItem
                key={product.id}
                secondaryAction={
                  <Button size="small" onClick={() => { addProductToLines(product); setShowProductPicker(false); }}>
                    Add
                  </Button>
                }
              >
                <ListItemText
                  primary={product.name}
                  secondary={`$${fmt(product.rateCents)} • ${product.category}`}
                />
              </ListItem>
            ))}
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowProductPicker(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      <AddCustomLineDialog
        open={showAddProductDialog}
        onClose={() => setShowAddProductDialog(false)}
        onAdd={(description, quantity, unitPriceCents) => {
          setLines((prev) => [...prev, {
            sortOrder: prev.length,
            description,
            quantity,
            unitPriceCents,
            taxRate: 0,
            lineTotalCents: Math.round(quantity * unitPriceCents),
          }]);
          setShowAddProductDialog(false);
        }}
      />

      <Dialog open={finalizeOpen} onClose={() => setFinalizeOpen(false)}>
        <DialogTitle>Generate invoice?</DialogTitle>
        <DialogContent>
          <Typography>
            This will save your draft and assign a final invoice number (KS-YY-NNNN, e.g. KS-26-0001). The invoice will be marked as <strong>Sent</strong> and can no longer be edited.
          </Typography>
          <Typography sx={{ mt: 1 }} color="text.secondary" variant="body2">
            You can mark it as paid once you receive payment.
          </Typography>
          {(invoice?.client?.status === 'PROSPECT' ||
            (!invoice?.client && clients.find((c) => c.id === clientId)?.status === 'PROSPECT')) && (
            <Alert severity="info" sx={{ mt: 2 }}>
              This client is a <strong>prospect</strong>. Generating the invoice will move them to <strong>Active</strong> so billing can proceed.
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFinalizeOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleFinalize} disabled={saving}>
            Generate Invoice
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={cancelOpen} onClose={() => setCancelOpen(false)}>
        <DialogTitle>Cancel this invoice?</DialogTitle>
        <DialogContent>
          <Typography>
            The invoice will be marked <strong>Cancelled</strong> and moved to the Cancelled list. Any billable items
            attached to it are released back to “Unbilled” so you can re-bill them. This does not delete the invoice.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelOpen(false)}>Keep invoice</Button>
          <Button variant="contained" color="error" onClick={handleCancelInvoice} disabled={saving}>
            Cancel invoice
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={paymentOpen} onClose={() => setPaymentOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Record payment</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Balance due: <strong>${(balanceCents / 100).toFixed(2)}</strong>. Recording the full balance marks the
            invoice paid; a smaller amount leaves it partially paid.
          </Typography>
          <Stack spacing={2}>
            <TextField
              autoFocus
              fullWidth
              size="small"
              label="Amount"
              type="number"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              inputProps={{ min: 0.01, step: 0.01 }}
            />
            <TextField
              select
              fullWidth
              size="small"
              label="Method"
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value)}
            >
              {PAYMENT_METHODS.map((m) => (
                <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              size="small"
              label="Reference (optional)"
              value={payReference}
              onChange={(e) => setPayReference(e.target.value)}
              placeholder="Bank ref, transaction id…"
            />
            <TextField
              fullWidth
              size="small"
              label="Payment date"
              type="date"
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPaymentOpen(false)}>Cancel</Button>
          <Button variant="contained" color="success" onClick={handleRecordPayment} disabled={saving}>
            Record payment
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
