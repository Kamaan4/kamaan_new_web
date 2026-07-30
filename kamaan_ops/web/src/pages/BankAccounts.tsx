import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Button,
  Card,
  CardContent,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  CircularProgress,
  Stack,
  Chip,
} from '@mui/material';
import { Add as AddIcon, Edit, Delete, AccountBalance } from '@mui/icons-material';
import { apiRequest } from '../utils/api';

interface BankAccount {
  id: string;
  name: string;
  bankName: string | null;
  bankAddress: string | null;
  accountNumber: string | null;
  accountType: string | null;
  sortCode: string | null;
  iban: string | null;
  routingNumber: string | null;
  swiftCode: string | null;
  transferType: string | null;
  beneficiaryName: string | null;
  isDefault: boolean;
}

const emptyForm = {
  name: '',
  bankName: '',
  bankAddress: '',
  accountNumber: '',
  accountType: '',
  sortCode: '',
  iban: '',
  routingNumber: '',
  swiftCode: '',
  transferType: '',
  beneficiaryName: '',
  isDefault: false,
};

export default function BankAccounts() {
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BankAccount | null>(null);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    try {
      setLoading(true);
      const data = await apiRequest<BankAccount[]>('/bank-accounts');
      setAccounts(data);
    } catch (e: any) {
      setError(e.message || 'Failed to load bank accounts');
    } finally {
      setLoading(false);
    }
  };

  const openDialog = (account?: BankAccount) => {
    if (account) {
      setEditing(account);
      setForm({
        name: account.name,
        bankName: account.bankName || '',
        bankAddress: account.bankAddress || '',
        accountNumber: account.accountNumber || '',
        accountType: account.accountType || '',
        sortCode: account.sortCode || '',
        iban: account.iban || '',
        routingNumber: account.routingNumber || '',
        swiftCode: account.swiftCode || '',
        transferType: account.transferType || '',
        beneficiaryName: account.beneficiaryName || '',
        isDefault: account.isDefault,
      });
    } else {
      setEditing(null);
      setForm(emptyForm);
    }
    setOpen(true);
  };

  const save = async () => {
    try {
      setError(null);
      const payload = {
        name: form.name,
        bankName: form.bankName || null,
        bankAddress: form.bankAddress || null,
        accountNumber: form.accountNumber || null,
        accountType: form.accountType || null,
        sortCode: form.sortCode || null,
        iban: form.iban || null,
        routingNumber: form.routingNumber || null,
        swiftCode: form.swiftCode || null,
        transferType: form.transferType || null,
        beneficiaryName: form.beneficiaryName || null,
        isDefault: form.isDefault,
      };
      if (editing) {
        await apiRequest(`/bank-accounts/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiRequest('/bank-accounts', { method: 'POST', body: JSON.stringify(payload) });
      }
      await load();
      setOpen(false);
    } catch (e: any) {
      setError(e.message || 'Failed to save');
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this bank account?')) return;
    try {
      await apiRequest(`/bank-accounts/${id}`, { method: 'DELETE' });
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to delete');
    }
  };

  if (loading && accounts.length === 0) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            Bank accounts
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Add bank details to show on invoices for client payments
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => openDialog()}>
          Add bank account
        </Button>
      </Box>
      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {accounts.length === 0 ? (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <AccountBalance sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
            <Typography variant="h6" color="text.secondary" gutterBottom>
              No bank accounts yet
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Add a bank account to show payment details on your invoices
            </Typography>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => openDialog()}>
              Add bank account
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Stack spacing={2}>
          {accounts.map((acc) => (
            <Card key={acc.id}>
              <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography fontWeight={600}>{acc.name}</Typography>
                  {acc.bankName && <Typography variant="body2" color="text.secondary">{acc.bankName}</Typography>}
                  {acc.accountNumber && <Typography variant="body2" color="text.secondary">Account: ***{acc.accountNumber.slice(-4)}</Typography>}
                  {acc.isDefault && <Chip label="Default" size="small" sx={{ mt: 1 }} />}
                </Box>
                <Box>
                  <IconButton size="small" onClick={() => openDialog(acc)}><Edit /></IconButton>
                  <IconButton size="small" color="error" onClick={() => remove(acc.id)}><Delete /></IconButton>
                </Box>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Edit bank account' : 'Add bank account'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField fullWidth label="Account name" placeholder="e.g. Business Checking (GBP)" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <TextField fullWidth label="Beneficiary name" value={form.beneficiaryName} onChange={(e) => setForm({ ...form, beneficiaryName: e.target.value })} />
            <TextField fullWidth label="Bank name" value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} />
            <TextField fullWidth label="Bank address" value={form.bankAddress} onChange={(e) => setForm({ ...form, bankAddress: e.target.value })} />
            <TextField fullWidth label="Transfer type" placeholder="e.g. Local transfer, International wire" value={form.transferType} onChange={(e) => setForm({ ...form, transferType: e.target.value })} />
            <TextField fullWidth label="Account number" value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} />
            <TextField fullWidth label="Account type" placeholder="e.g. Checking, Savings" value={form.accountType} onChange={(e) => setForm({ ...form, accountType: e.target.value })} />
            <TextField fullWidth label="Sort code" value={form.sortCode} onChange={(e) => setForm({ ...form, sortCode: e.target.value })} />
            <TextField fullWidth label="IBAN" value={form.iban} onChange={(e) => setForm({ ...form, iban: e.target.value })} />
            <TextField fullWidth label="Routing number (ABA)" value={form.routingNumber} onChange={(e) => setForm({ ...form, routingNumber: e.target.value })} />
            <TextField fullWidth label="SWIFT / BIC code" value={form.swiftCode} onChange={(e) => setForm({ ...form, swiftCode: e.target.value })} />
            <Button
              variant={form.isDefault ? 'contained' : 'outlined'}
              size="small"
              onClick={() => setForm({ ...form, isDefault: !form.isDefault })}
            >
              {form.isDefault ? 'Default account' : 'Set as default'}
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={!form.name}>Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
