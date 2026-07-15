import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Button,
  Card,
  CardContent,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Alert,
  CircularProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Tabs,
  Tab,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit,
  Delete,
  ArrowBack,
  Receipt,
  Work,
  AttachMoney,
  Inventory,
} from '@mui/icons-material';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';

interface BillableItem {
  id: string;
  date: string;
  description: string;
  quantity: number;
  rateCents: number;
  category: 'RETAINER' | 'EXTRA_WORK' | 'EXPENSE';
  billable: boolean;
  status: 'UNBILLED' | 'ADDED_TO_INVOICE' | 'BILLED';
  invoice?: {
    id: string;
    invoiceNumber: string;
    status: string;
  };
}

interface Product {
  id: string;
  name: string;
  description: string | null;
  rateCents: number;
  category: 'RETAINER' | 'EXTRA_WORK' | 'EXPENSE';
  isActive: boolean;
}

/** `embedded` renders as a tab panel inside ClientDetail (no back button / page title). */
export default function BillableItems({ embedded = false }: { embedded?: boolean } = {}) {
  const { clientId } = useParams<{ clientId: string }>();
  const navigate = useNavigate();
  const { company } = useAuth();
  const [items, setItems] = useState<BillableItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingItem, setEditingItem] = useState<BillableItem | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'UNBILLED' | 'ADDED_TO_INVOICE' | 'BILLED'>('ALL');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    description: '',
    quantity: '1',
    rateCents: '',
    category: 'EXTRA_WORK' as BillableItem['category'],
    billable: true,
  });

  const loadProducts = useCallback(async () => {
    try {
      const data = await apiRequest<Product[]>('/products?active=true');
      setProducts(data);
    } catch (err) {
      console.error('Failed to load products:', err);
    }
  }, []);

  const loadItems = useCallback(async () => {
    if (!clientId) return;
    try {
      setLoading(true);
      const params = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
      const data = await apiRequest<BillableItem[]>(`/clients/${clientId}/billable-items${params}`);
      setItems(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load billable items');
    } finally {
      setLoading(false);
    }
  }, [clientId, statusFilter]);

  useEffect(() => {
    if (clientId) {
      loadItems();
      loadProducts();
    }
  }, [clientId, loadItems, loadProducts]);

  const handleSubmit = async () => {
    if (!clientId) return;
    try {
      setError(null);
      const payload = {
        ...formData,
        rateCents: formData.rateCents ? Math.round(parseFloat(formData.rateCents) * 100) : 0,
        quantity: parseFloat(formData.quantity) || 1,
      };

      if (editingItem) {
        await apiRequest(`/billable-items/${editingItem.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest(`/clients/${clientId}/billable-items`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setOpenDialog(false);
      setEditingItem(null);
      setSelectedProductId('');
      setFormData({
        date: new Date().toISOString().split('T')[0],
        description: '',
        quantity: '1',
        rateCents: '',
        category: 'EXTRA_WORK',
        billable: true,
      });
      loadItems();
    } catch (err: any) {
      setError(err.message || 'Failed to save billable item');
    }
  };

  const handleProductSelect = (productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (product) {
      setSelectedProductId(productId);
      setFormData({
        ...formData,
        description: product.name,
        rateCents: (product.rateCents / 100).toString(),
        category: product.category,
      });
    }
  };

  const handleEdit = (item: BillableItem) => {
    if (item.status === 'BILLED') {
      setError('Cannot edit billed items');
      return;
    }
    setEditingItem(item);
    setSelectedProductId('');
    setFormData({
      date: item.date.split('T')[0],
      description: item.description,
      quantity: item.quantity.toString(),
      rateCents: (item.rateCents / 100).toString(),
      category: item.category,
      billable: item.billable,
    });
    setOpenDialog(true);
  };

  const handleDelete = async (itemId: string) => {
    if (!window.confirm('Are you sure you want to delete this billable item?')) return;
    try {
      await apiRequest(`/billable-items/${itemId}`, { method: 'DELETE' });
      loadItems();
    } catch (err: any) {
      setError(err.message || 'Failed to delete billable item');
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'RETAINER':
        return <AttachMoney />;
      case 'EXTRA_WORK':
        return <Work />;
      case 'EXPENSE':
        return <Receipt />;
      default:
        return <Receipt />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'UNBILLED':
        return 'warning';
      case 'ADDED_TO_INVOICE':
        return 'info';
      case 'BILLED':
        return 'success';
      default:
        return 'default';
    }
  };

  const totalUnbilled = items
    .filter((item) => item.status === 'UNBILLED' && item.billable)
    .reduce((sum, item) => sum + item.quantity * item.rateCents, 0);

  if (loading && items.length === 0) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  const pullTrackedHours = async () => {
    if (!clientId) return;
    try {
      setError(null);
      const result = await apiRequest<{ count: number; message?: string }>(
        `/clients/${clientId}/billable-items/from-time`,
        { method: 'POST', body: JSON.stringify({}) }
      );
      if (!result.count) {
        setError(result.message || 'No unbilled tracked hours found for this client.');
      }
      await loadItems();
    } catch (e: any) {
      setError(e.message || 'Failed to pull tracked hours');
    }
  };

  const logItemButton = (
    <Stack direction="row" spacing={1}>
      <Button variant="outlined" onClick={() => void pullTrackedHours()} sx={{ textTransform: 'none', fontWeight: 600 }}>
        Pull tracked hours
      </Button>
      <Button
        variant="contained"
        startIcon={<AddIcon />}
        onClick={() => {
          setEditingItem(null);
          setSelectedProductId('');
          setFormData({
            date: new Date().toISOString().split('T')[0],
            description: '',
            quantity: '1',
            rateCents: '',
            category: 'EXTRA_WORK',
            billable: true,
          });
          setOpenDialog(true);
        }}
        sx={
          embedded
            ? { textTransform: 'none', fontWeight: 600 }
            : {
                borderRadius: 2,
                px: 3,
                py: 1.5,
                background: 'var(--flow-gradient)',
                '&:hover': {
                  background: 'var(--flow-gradient-hover)',
                  transform: 'translateY(-2px)',
                  boxShadow: '0 8px 20px rgba(102, 126, 234, 0.4)',
                },
                transition: 'all 0.3s ease',
              }
        }
      >
        Log Item
      </Button>
    </Stack>
  );

  return (
    <Box>
      {embedded ? (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>{logItemButton}</Box>
      ) : (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 4 }}>
          <IconButton onClick={() => navigate('/app/clients')}>
            <ArrowBack />
          </IconButton>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h4" fontWeight={700} gutterBottom>
              Billable Items
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Track time, work, and expenses for invoicing
            </Typography>
          </Box>
          {logItemButton}
        </Box>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Card sx={{ mb: 3, borderRadius: 3 }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box>
              <Typography variant="body2" color="text.secondary">
                Total Unbilled
              </Typography>
              <Typography variant="h5" fontWeight={700} color="primary">
                {company?.currency || 'USD'} {(totalUnbilled / 100).toFixed(2)}
              </Typography>
            </Box>
            <Chip
              label={`${items.filter((i) => i.status === 'UNBILLED').length} Unbilled Items`}
              color="warning"
              size="medium"
            />
          </Box>
        </CardContent>
      </Card>

      <Paper sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <Tabs
          value={statusFilter}
          onChange={(_, newValue) => setStatusFilter(newValue)}
          sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}
        >
          <Tab label="All" value="ALL" />
          <Tab label="Unbilled" value="UNBILLED" />
          <Tab label="Added to Invoice" value="ADDED_TO_INVOICE" />
          <Tab label="Billed" value="BILLED" />
        </Tabs>

        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Category</TableCell>
                <TableCell align="right">Qty</TableCell>
                <TableCell align="right">Rate</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                    <Typography variant="body2" color="text.secondary">
                      No billable items found. Log your first item to get started.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => (
                  <TableRow key={item.id} hover>
                    <TableCell>{new Date(item.date).toLocaleDateString()}</TableCell>
                    <TableCell>{item.description}</TableCell>
                    <TableCell>
                      <Chip
                        icon={getCategoryIcon(item.category)}
                        label={item.category.replace('_', ' ')}
                        size="small"
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell align="right">{item.quantity}</TableCell>
                    <TableCell align="right">
                      {company?.currency || 'USD'} {(item.rateCents / 100).toFixed(2)}
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>
                      {company?.currency || 'USD'} {((item.quantity * item.rateCents) / 100).toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={item.status.replace('_', ' ')}
                        size="small"
                        color={getStatusColor(item.status) as any}
                      />
                      {item.invoice && (
                        <Typography variant="caption" display="block" color="text.secondary">
                          Invoice: {item.invoice.invoiceNumber}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      {item.status !== 'BILLED' && (
                        <>
                          <IconButton size="small" onClick={() => handleEdit(item)}>
                            <Edit fontSize="small" />
                          </IconButton>
                          <IconButton size="small" onClick={() => handleDelete(item.id)} color="error">
                            <Delete fontSize="small" />
                          </IconButton>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog
        open={openDialog}
        onClose={() => {
          setOpenDialog(false);
          setEditingItem(null);
          setSelectedProductId('');
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 600 }}>
          {editingItem ? 'Edit' : 'Log'} Billable Item
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 2 }}>
            {!editingItem && (
              <TextField
                label="Select Product"
                select
                fullWidth
                value={selectedProductId}
                onChange={(e) => handleProductSelect(e.target.value)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                InputProps={{
                  startAdornment: <Inventory sx={{ mr: 1, color: 'text.secondary' }} />,
                }}
              >
                <MenuItem value="">
                  <em>Select a product or enter manually</em>
                </MenuItem>
                {products.map((product) => (
                  <MenuItem key={product.id} value={product.id}>
                    {product.name} - {company?.currency || 'USD'} {(product.rateCents / 100).toFixed(2)} ({product.category.replace('_', ' ')})
                  </MenuItem>
                ))}
              </TextField>
            )}

            <TextField
              label="Date"
              type="date"
              fullWidth
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              InputLabelProps={{ shrink: true }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />

            <TextField
              label="Description"
              multiline
              rows={2}
              fullWidth
              required
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />

            <TextField
              label="Category"
              select
              fullWidth
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value as BillableItem['category'] })}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            >
              <MenuItem value="RETAINER">Retainer</MenuItem>
              <MenuItem value="EXTRA_WORK">Extra Work / Hourly</MenuItem>
              <MenuItem value="EXPENSE">Expense / Pass-through</MenuItem>
            </TextField>

            {formData.category !== 'EXPENSE' && (
              <>
                <TextField
                  label="Quantity (hours/units)"
                  type="number"
                  fullWidth
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
                <TextField
                  label={`Rate per unit (${company?.currency || 'USD'})`}
                  type="number"
                  fullWidth
                  required
                  value={formData.rateCents}
                  onChange={(e) => setFormData({ ...formData, rateCents: e.target.value })}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
              </>
            )}

            {formData.category === 'EXPENSE' && (
              <TextField
                label={`Amount (${company?.currency || 'USD'})`}
                type="number"
                fullWidth
                required
                value={formData.rateCents}
                onChange={(e) => setFormData({ ...formData, rateCents: e.target.value, quantity: '1' })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2.5 }}>
          <Button
            onClick={() => {
              setOpenDialog(false);
              setEditingItem(null);
              setSelectedProductId('');
            }}
            sx={{ borderRadius: 2 }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={!formData.description || (!formData.rateCents && formData.category !== 'EXPENSE')}
            sx={{
              borderRadius: 2,
              background: 'var(--flow-gradient)',
              '&:hover': {
                background: 'var(--flow-gradient-hover)',
              },
            }}
          >
            {editingItem ? 'Update' : 'Log Item'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

