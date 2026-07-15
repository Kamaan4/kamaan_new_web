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
} from '@mui/material';
import {
  ArrowBack,
  PictureAsPdf,
  CheckCircle,
  AccountBalance,
  Person,
  Note,
} from '@mui/icons-material';
import { apiRequest, invoicePdfUrl } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { fmt } from '../utils/invoiceCurrency';
import InvoiceDraftCreateOrder from './InvoiceDraftCreateOrder';
import { StatusPill, type StatusPillTone } from '../components/StatusPill';

const INVOICE_STATUS_LABEL: Record<string, string> = {
  SENT: 'Issued',
  PAID: 'Paid',
  OVERDUE: 'Overdue',
  CANCELLED: 'Cancelled',
};

const INVOICE_STATUS_TONE: Record<string, StatusPillTone> = {
  SENT: 'blue',
  PAID: 'green',
  OVERDUE: 'red',
  CANCELLED: 'neutral',
};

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
  const [createAttempt, setCreateAttempt] = useState(0);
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
      setCreating(false);
      createdRef.current = false;
      loadProducts();
      loadClients();
      loadBankAccounts();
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
  ]);

  // Prefill the client from ?clientId= (e.g. "New Invoice" from Client Detail) as soon as we
  // land on the page — this doesn't need the invoice row to exist yet, it's local state.
  useEffect(() => {
    if (!prefillClientId || clientId) return;
    if (!isNew && invoice?.status !== 'DRAFT') return;
    setClientId(prefillClientId);
  }, [isNew, invoice?.status, prefillClientId, clientId]);

  const buildDraftPayload = useCallback(
    () => ({
      clientId: clientId || null,
      bankAccountId: bankAccountId || null,
      internalNotes: internalNotes || null,
      dueDate: dueDate || null,
      currency,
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
    }),
    [clientId, bankAccountId, internalNotes, dueDate, currency, invoiceTags, discountCents, shippingCents, lines, taxRatePct]
  );

  // Defer creating the invoice row until the user has actually put something on it (a client
  // or a line item) — otherwise a misclick/back-button on "New Invoice" used to leave an empty
  // DRAFT row behind with a burned invoice number. Once triggered, we create AND immediately
  // save whatever's already been entered so nothing the user typed is lost.
  const hasDraftContent = Boolean(clientId) || lines.length > 0;
  useEffect(() => {
    if (!isNew || invoice || creating || createdRef.current || !hasDraftContent) return;
    createdRef.current = true;
    setCreating(true);
    setError(null);
    (async () => {
      try {
        const created = await apiRequest<Invoice>('/invoices', { method: 'POST', body: JSON.stringify({}) });
        const saved = await apiRequest<Invoice>(`/invoices/${created.id}`, {
          method: 'PUT',
          body: JSON.stringify(buildDraftPayload()),
        });
        const cid = searchParams.get('clientId');
        navigate(`/app/invoices/${saved.id}${cid ? `?clientId=${encodeURIComponent(cid)}` : ''}`, { replace: true });
      } catch (e: any) {
        // Deliberately do NOT reset createdRef here — the effect's own dependency array
        // includes `creating`, so flipping that back to false would immediately re-fire this
        // same effect and retry forever on any persistent error. Retrying now requires the
        // user to click "Try again" (below), which bumps createAttempt and resets the guard.
        setError(e.message || 'Failed to create draft');
        setCreating(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew, invoice, creating, hasDraftContent, buildDraftPayload, navigate, searchParams, createAttempt]);

  const retryDraftCreate = () => {
    createdRef.current = false;
    setCreateAttempt((n) => n + 1);
  };

  const filteredProducts = productSearch
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
          (p.description || '').toLowerCase().includes(productSearch.toLowerCase())
      )
    : products;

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
      const data = await apiRequest<Invoice>(`/invoices/${invoice.id}`, {
        method: 'PUT',
        body: JSON.stringify(buildDraftPayload()),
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
    // Do NOT use noopener — that nulls window.opener and blocks location assignment.
    const win = window.open('about:blank', '_blank');
    try {
      const url = await invoicePdfUrl(invoice.id);
      if (!url) {
        win?.close();
        setError('Please log in to generate PDF');
        return;
      }
      if (win) win.location.href = url;
      else window.open(url, '_blank');
    } catch (e: any) {
      win?.close();
      setError(e?.message || 'Failed to generate PDF');
    }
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
      await apiRequest(`/invoices/${invoice.id}`, { method: 'PUT', body: JSON.stringify(buildDraftPayload()) });
      await apiRequest(`/invoices/${invoice.id}/finalize`, { method: 'POST' });
      setFinalizeOpen(false);
      loadInvoice();
      loadClients();
    } catch (e: any) {
      setFinalizeOpen(false);
      setError(e.message || 'Could not issue invoice — fix the error above and try again.');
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
  // Always show the create/edit screen for a brand-new invoice — the row may not exist on
  // the server yet (see the deferred-creation effect above), which is fine: the screen works
  // entirely off local state until the user adds a client or line item.
  const showDraftCreateOrder = invoice?.status === 'DRAFT' || isNew;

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
          onRetryCreate={retryDraftCreate}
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
          clientId={clientId}
          setClientId={setClientId}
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
          Invoice {invoice!.invoiceNumber}
        </Typography>
        <StatusPill
          label={INVOICE_STATUS_LABEL[invoice!.status] ?? invoice!.status}
          tone={INVOICE_STATUS_TONE[invoice!.status] ?? 'neutral'}
        />
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Finalized invoices are read-only here (line items/client/etc. can no longer change) —
          two-column skeleton matches the draft editor so both screens feel like one app. */}
      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={3} alignItems="flex-start">
        <Box sx={{ flex: 1, minWidth: 0, width: '100%' }}>
          <Card>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                Line items
              </Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Description</TableCell>
                      <TableCell align="right" width={100}>Qty</TableCell>
                      <TableCell align="right" width={120}>Rate</TableCell>
                      <TableCell align="right" width={100}>Total</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {lines.map((line, index) => (
                      <TableRow key={line.id ?? index}>
                        <TableCell>{line.description}</TableCell>
                        <TableCell align="right">{line.quantity}</TableCell>
                        <TableCell align="right">${(line.unitPriceCents / 100).toFixed(2)}</TableCell>
                        <TableCell align="right">${((line.quantity * line.unitPriceCents) / 100).toFixed(2)}</TableCell>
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

          {(invoice!.payments?.length ?? 0) > 0 && (
            <Card sx={{ mt: 2 }}>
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

          <Stack direction="row" spacing={2} flexWrap="wrap" sx={{ mt: 2 }}>
            {(invoice!.status === 'SENT' || invoice!.status === 'OVERDUE') && (
              <>
                <Button variant="outlined" startIcon={<PictureAsPdf />} onClick={openPdf}>
                  View PDF
                </Button>
                <Button
                  variant="contained"
                  onClick={async () => {
                    try {
                      setSaving(true);
                      setError(null);
                      const r = await apiRequest<{ to: string }>(`/invoices/${invoice!.id}/send`, {
                        method: 'POST',
                        body: JSON.stringify({}),
                      });
                      setSaveSuccess(true);
                      setError(null);
                      alert(`Invoice emailed to ${r.to}`);
                    } catch (e: any) {
                      setError(e.message || 'Failed to send invoice');
                    } finally {
                      setSaving(false);
                    }
                  }}
                  disabled={saving}
                >
                  Send to client
                </Button>
                <Button variant="contained" color="success" startIcon={<CheckCircle />} onClick={openPaymentDialog}>
                  Record payment
                </Button>
                <Button variant="text" color="error" onClick={() => setCancelOpen(true)}>
                  Cancel invoice
                </Button>
              </>
            )}
            {(invoice!.status === 'PAID' || invoice!.status === 'CANCELLED') && (
              <Button variant="outlined" startIcon={<PictureAsPdf />} onClick={openPdf}>
                View PDF
              </Button>
            )}
          </Stack>
        </Box>

        <Box sx={{ width: { xs: '100%', lg: 380 }, flexShrink: 0 }}>
          <Card>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={600} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Person fontSize="small" /> Customer
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                {invoice!.client?.displayName ?? '—'}
              </Typography>
              {(() => {
                const p = invoice!.client?.contacts?.find((c) => c.isPrimaryContact) || invoice!.client?.contacts?.[0];
                return p ? (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    {[`${p.firstName} ${p.lastName}`.trim(), p.email].filter(Boolean).join(' · ')}
                  </Typography>
                ) : null;
              })()}
            </CardContent>
          </Card>

          <Card sx={{ mt: 2 }}>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={600} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AccountBalance fontSize="small" /> Bank account
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {invoice!.bankAccount
                  ? invoice!.bankAccount.bankName
                    ? `${invoice!.bankAccount.bankName} – ${invoice!.bankAccount.name}`
                    : invoice!.bankAccount.name
                  : '—'}
              </Typography>
            </CardContent>
          </Card>

          <Card sx={{ mt: 2 }}>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                Tags
              </Typography>
              {invoiceTags.length === 0 ? (
                <Typography variant="body2" color="text.secondary">—</Typography>
              ) : (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {invoiceTags.map((tag) => (
                    <Chip key={tag} label={tag} size="small" />
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>

          <Card sx={{ mt: 2 }}>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                Due date
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {dueDate ? new Date(dueDate).toLocaleDateString() : '—'}
              </Typography>
            </CardContent>
          </Card>

          {internalNotes && (
            <Card sx={{ mt: 2 }}>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={600} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Note fontSize="small" /> Internal notes
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                  {internalNotes}
                </Typography>
              </CardContent>
            </Card>
          )}
        </Box>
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
        <DialogTitle>Issue invoice?</DialogTitle>
        <DialogContent>
          <Typography>
            This will save your draft and assign a final invoice number (KS-YY-NNNN, e.g. KS-26-0001). The invoice will be marked as <strong>Issued</strong> and can no longer be edited.
          </Typography>
          <Typography sx={{ mt: 1 }} color="text.secondary" variant="body2">
            It still won&apos;t email the client until you use Send to client. You can record payments once money arrives.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFinalizeOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleFinalize} disabled={saving}>
            {saving ? 'Issuing…' : 'Issue invoice'}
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
