import React, { useMemo, useState } from 'react';
import { Box, Button, InputAdornment, List, ListItem, ListItemText, Paper, TextField, Tooltip, Typography } from '@mui/material';
import { Search } from '@mui/icons-material';

export interface ClientPickerContact {
  firstName: string;
  lastName: string;
  email: string;
  isPrimaryContact?: boolean;
}

export interface ClientPickerClient {
  id: string;
  displayName: string;
  status?: 'PROSPECT' | 'ACTIVE' | 'INACTIVE';
  contacts?: ClientPickerContact[];
}

/**
 * Self-contained client search + select for invoice/quote creation. The search text is kept
 * as local state here rather than lifted to the parent form, so typing doesn't re-render the
 * whole (often large) invoice/quote editor on every keystroke.
 */
export default function ClientPicker({
  clients,
  selectedClientId,
  onSelect,
  onClear,
  placeholder = 'Search clients…',
}: {
  clients: ClientPickerClient[];
  selectedClientId: string;
  onSelect: (id: string) => void;
  onClear: () => void;
  placeholder?: string;
}) {
  const [search, setSearch] = useState('');
  const selected = clients.find((c) => c.id === selectedClientId);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => {
      const emails = (c.contacts || []).map((x) => x.email).join(' ');
      const p = c.contacts?.find((x) => x.isPrimaryContact) || c.contacts?.[0];
      const name = p ? `${p.firstName} ${p.lastName}` : '';
      return (
        (c.displayName || '').toLowerCase().includes(q) ||
        emails.toLowerCase().includes(q) ||
        name.toLowerCase().includes(q)
      );
    });
  }, [clients, search]);

  if (selected) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="body2" noWrap>
          Selected: <strong>{selected.displayName}</strong>
        </Typography>
        <Button
          size="small"
          onClick={() => {
            onClear();
            setSearch('');
          }}
          sx={{ textTransform: 'none' }}
        >
          Change
        </Button>
      </Box>
    );
  }

  return (
    <Box>
      <TextField
        fullWidth
        size="small"
        placeholder={placeholder}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <Search fontSize="small" sx={{ color: 'text.secondary' }} />
            </InputAdornment>
          ),
        }}
        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
      />
      {search.trim() !== '' && (
        <Paper variant="outlined" sx={{ mt: 1, maxHeight: 260, overflow: 'auto', borderRadius: 2 }}>
          <List dense disablePadding>
            {filtered.length === 0 ? (
              <ListItem>
                <ListItemText primary="No clients found." />
              </ListItem>
            ) : (
              filtered.map((c) => {
                const inactive = c.status === 'INACTIVE';
                const p = c.contacts?.find((x) => x.isPrimaryContact) || c.contacts?.[0];
                return (
                  <Tooltip
                    key={c.id}
                    title={inactive ? 'Inactive — reactivate in Clients first.' : ''}
                    placement="left"
                  >
                    <ListItem
                      disablePadding
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (inactive) return;
                        onSelect(c.id);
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
                        secondary={p ? [`${p.firstName} ${p.lastName}`.trim(), p.email].filter(Boolean).join(' • ') : undefined}
                        primaryTypographyProps={{ fontSize: '0.9rem' }}
                        secondaryTypographyProps={{ fontSize: '0.75rem' }}
                      />
                    </ListItem>
                  </Tooltip>
                );
              })
            )}
          </List>
        </Paper>
      )}
    </Box>
  );
}
