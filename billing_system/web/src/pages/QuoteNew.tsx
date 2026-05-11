import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Box, Typography, Button } from '@mui/material';
import { ArrowBack } from '@mui/icons-material';

/** Placeholder until quotes are implemented; deep-links from Clients with ?clientId= */
export default function QuoteNew() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const clientId = searchParams.get('clientId');

  return (
    <Box>
      <Button startIcon={<ArrowBack />} onClick={() => navigate('/app/clients')} sx={{ mb: 2, textTransform: 'none' }}>
        Back to clients
      </Button>
      <Typography variant="h4" fontWeight={700} gutterBottom>
        New quote
      </Typography>
      <Typography color="text.secondary" sx={{ maxWidth: 560 }}>
        {clientId
          ? 'This client is pre-selected for when quote creation is available.'
          : 'Open New quote from a client card to attach a client, or pick one here when the flow is ready.'}
      </Typography>
    </Box>
  );
}
