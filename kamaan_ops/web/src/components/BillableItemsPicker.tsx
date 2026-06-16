import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { Receipt } from '@mui/icons-material';
import { apiRequest } from '../utils/api';
import { formatMoney } from '../utils/invoiceCurrency';

interface BillableItem {
  id: string;
  date: string;
  description: string;
  quantity: number;
  rateCents: number;
  category: 'RETAINER' | 'EXTRA_WORK' | 'EXPENSE';
}

/** Lets the user pull a client's UNBILLED items onto the current draft invoice. */
export default function BillableItemsPicker({
  clientId,
  currency,
  disabled,
  onAdd,
}: {
  clientId: string;
  currency: string;
  disabled?: boolean;
  onAdd: (ids: string[]) => Promise<void>;
}) {
  const [items, setItems] = useState<BillableItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!clientId) {
      setItems([]);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const data = await apiRequest<BillableItem[]>(`/clients/${clientId}/billable-items?status=UNBILLED`);
      setItems(data.filter((i) => i.category !== undefined));
      setSelected(new Set());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load unbilled items');
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!clientId) return null;

  const toggle = (id: string, checked: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });

  const total = items
    .filter((i) => selected.has(i.id))
    .reduce((s, i) => s + Math.round(i.quantity * i.rateCents), 0);

  const handleAdd = async () => {
    if (selected.size === 0) return;
    try {
      setBusy(true);
      setError(null);
      await onAdd(Array.from(selected));
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to add items');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card sx={{ mt: 2, bgcolor: 'background.paper', borderRadius: 2, border: '1px solid', borderColor: 'divider', boxShadow: 'none' }}>
      <CardContent sx={{ p: 2.5 }}>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
          <Receipt sx={{ color: 'text.secondary', fontSize: 20 }} />
          <Typography variant="subtitle1" fontWeight={600}>
            Unbilled work for this client
          </Typography>
          {items.length > 0 && <Chip size="small" label={items.length} sx={{ fontWeight: 700 }} />}
        </Stack>

        {error && (
          <Typography variant="caption" color="error" sx={{ display: 'block', mb: 1 }}>
            {error}
          </Typography>
        )}

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
            <CircularProgress size={22} />
          </Box>
        ) : items.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No unbilled items logged for this client. Log billable work under the client to pull it onto invoices here.
          </Typography>
        ) : (
          <>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox" />
                  <TableCell>Date</TableCell>
                  <TableCell>Description</TableCell>
                  <TableCell align="right">Qty</TableCell>
                  <TableCell align="right">Rate</TableCell>
                  <TableCell align="right">Total</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {items.map((it) => (
                  <TableRow key={it.id} hover>
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        checked={selected.has(it.id)}
                        onChange={(e) => toggle(it.id, e.target.checked)}
                      />
                    </TableCell>
                    <TableCell>{new Date(it.date).toLocaleDateString()}</TableCell>
                    <TableCell>{it.description}</TableCell>
                    <TableCell align="right">{it.quantity}</TableCell>
                    <TableCell align="right">{formatMoney(it.rateCents, currency)}</TableCell>
                    <TableCell align="right">{formatMoney(Math.round(it.quantity * it.rateCents), currency)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1.5 }}>
              <Typography variant="body2" color="text.secondary">
                {selected.size} selected · {formatMoney(total, currency)}
              </Typography>
              <Button
                variant="outlined"
                size="small"
                disabled={disabled || busy || selected.size === 0}
                onClick={handleAdd}
                sx={{ textTransform: 'none' }}
              >
                {busy ? 'Adding…' : `Add ${selected.size || ''} to invoice`}
              </Button>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              Adding saves the current draft first. Items move to “Added to invoice” and become “Billed” when you generate the invoice.
            </Typography>
          </>
        )}
      </CardContent>
    </Card>
  );
}
