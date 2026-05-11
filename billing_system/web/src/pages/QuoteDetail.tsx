import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Box, Button, CircularProgress, Paper, Stack, TextField, Typography, MenuItem, Alert } from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import { quotesApi } from '../utils/api';
import { formatMoney } from '../utils/invoiceCurrency';

const STATUSES = ['DRAFT', 'SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED'] as const;

export default function QuoteDetail() {
  const { quoteId } = useParams<{ quoteId: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<any>(null);

  useEffect(() => {
    if (!quoteId) return;
    (async () => {
      try {
        setLoading(true);
        const q = await quotesApi.get(quoteId);
        setQuote(q);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load quote');
      } finally {
        setLoading(false);
      }
    })();
  }, [quoteId]);

  const save = async (patch: Record<string, unknown>) => {
    if (!quoteId) return;
    try {
      const q = await quotesApi.update(quoteId, patch);
      setQuote(q);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save');
    }
  };

  if (!quoteId) return <Alert severity="warning">Missing quote</Alert>;
  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }
  if (error || !quote) {
    return (
      <Box>
        <Button startIcon={<ArrowBack />} onClick={() => navigate(-1)} sx={{ mb: 2 }}>
          Back
        </Button>
        <Alert severity="error">{error || 'Not found'}</Alert>
      </Box>
    );
  }

  const clientId = quote.clientId;
  const cur = quote.currency || 'USD';

  return (
    <Box sx={{ maxWidth: 720 }}>
      <Button
        startIcon={<ArrowBack />}
        onClick={() => (clientId ? navigate(`/app/clients/${clientId}`) : navigate('/app/clients'))}
        sx={{ mb: 2, textTransform: 'none' }}
      >
        {clientId ? 'Back to client' : 'All clients'}
      </Button>
      <Typography variant="h4" fontWeight={700} gutterBottom>
        {quote.quoteNumber}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {quote.client?.displayName ?? 'Client'}
      </Typography>

      <Paper sx={{ p: 3, borderRadius: 2 }}>
        <Stack spacing={2}>
          <TextField
            label="Title"
            fullWidth
            defaultValue={quote.title ?? ''}
            key={`title-${quote.updatedAt}`}
            onBlur={(e) => save({ title: e.target.value })}
          />
          <TextField
            select
            label="Status"
            fullWidth
            value={quote.status}
            onChange={(e) => save({ status: e.target.value })}
          >
            {STATUSES.map((s) => (
              <MenuItem key={s} value={s}>
                {s}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Total (cents)"
            type="number"
            fullWidth
            defaultValue={quote.totalCents ?? 0}
            key={`tot-${quote.updatedAt}`}
            onBlur={(e) => save({ totalCents: parseInt(e.target.value, 10) || 0 })}
            helperText={`Display: ${formatMoney(quote.totalCents ?? 0, cur)}`}
          />
        </Stack>
      </Paper>
    </Box>
  );
}
