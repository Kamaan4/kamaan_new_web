import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Typography,
  Button,
  TextField,
  Alert,
  Paper,
  List,
  ListItem,
  ListItemText,
  InputAdornment,
  CircularProgress,
  Stack,
  Tooltip,
} from '@mui/material';
import { ArrowBack, Search } from '@mui/icons-material';
import { apiRequest, quotesApi } from '../utils/api';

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

/** Create a quote: pick a client (+ optional title), then open the quote editor. */
export default function QuoteNew() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefillClientId = searchParams.get('clientId');

  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [clientId, setClientId] = useState<string>(prefillClientId || '');
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await apiRequest<Client[]>('/clients');
        setClients(data);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load clients');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => {
      const emails = (c.contacts || []).map((x) => x.email).join(' ');
      return (c.displayName || '').toLowerCase().includes(q) || emails.toLowerCase().includes(q);
    });
  }, [clients, search]);

  const selectedClient = clients.find((c) => c.id === clientId);

  const handleCreate = async () => {
    if (!clientId) {
      setError('Pick a client for this quote.');
      return;
    }
    try {
      setCreating(true);
      setError(null);
      const quote = await quotesApi.create({ clientId, title: title.trim() || undefined });
      navigate(`/app/quotes/${quote.id}`, { replace: true });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to create quote');
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 640 }}>
      <Button startIcon={<ArrowBack />} onClick={() => navigate('/app/quotes')} sx={{ mb: 2, textTransform: 'none' }}>
        Back to quotes
      </Button>
      <Typography variant="h4" fontWeight={700} gutterBottom>
        New quote
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Choose a client and give the quote a title. You'll add line items on the next screen.
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
        <Stack spacing={2.5}>
          <TextField
            label="Quote title (optional)"
            fullWidth
            size="small"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Website redesign — phase 1"
          />

          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              Client
            </Typography>
            {selectedClient ? (
              <Stack direction="row" alignItems="center" spacing={1}>
                <Typography variant="body2">
                  Selected: <strong>{selectedClient.displayName}</strong>
                </Typography>
                <Button size="small" onClick={() => setClientId('')} sx={{ textTransform: 'none' }}>
                  Change
                </Button>
              </Stack>
            ) : (
              <>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Search clients…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search />
                      </InputAdornment>
                    ),
                  }}
                />
                <Paper variant="outlined" sx={{ mt: 1, maxHeight: 260, overflow: 'auto' }}>
                  <List dense disablePadding>
                    {filtered.length === 0 ? (
                      <ListItem>
                        <ListItemText primary="No clients found." />
                      </ListItem>
                    ) : (
                      filtered.map((c) => {
                        const inactive = c.status === 'INACTIVE';
                        return (
                          <Tooltip key={c.id} title={inactive ? 'Inactive — reactivate in Clients first.' : ''} placement="left">
                            <ListItem
                              disablePadding
                              onClick={() => {
                                if (inactive) return;
                                setClientId(c.id);
                                setSearch('');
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
              </>
            )}
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
            <Button onClick={() => navigate('/app/quotes')} sx={{ textTransform: 'none' }}>
              Cancel
            </Button>
            <Button variant="contained" onClick={handleCreate} disabled={!clientId || creating} sx={{ textTransform: 'none' }}>
              {creating ? 'Creating…' : 'Create quote'}
            </Button>
          </Box>
        </Stack>
      </Paper>
    </Box>
  );
}
