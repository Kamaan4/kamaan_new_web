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
  Divider,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit,
  Delete,
  AttachMoney,
  Schedule,
  Work,
  Receipt,
  ArrowBack,
} from '@mui/icons-material';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';

interface BillingPlan {
  id: string;
  type: 'RETAINER' | 'PROJECT' | 'HOURLY' | 'PASS_THROUGH';
  amountCents: number | null;
  rateCents: number | null;
  startDate: string;
  frequency: 'ONE_TIME' | 'MONTHLY' | 'WEEKLY' | 'YEARLY';
  scopeText: string | null;
  overageRules: string | null;
  isActive: boolean;
}

/** `embedded` renders as a tab panel inside ClientDetail (no back button / page title). */
export default function BillingPlans({ embedded = false }: { embedded?: boolean } = {}) {
  const { clientId } = useParams<{ clientId: string }>();
  const navigate = useNavigate();
  const { company } = useAuth();
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingPlan, setEditingPlan] = useState<BillingPlan | null>(null);
  const [formData, setFormData] = useState({
    type: 'RETAINER' as BillingPlan['type'],
    amountCents: '',
    rateCents: '',
    startDate: new Date().toISOString().split('T')[0],
    frequency: 'MONTHLY' as BillingPlan['frequency'],
    scopeText: '',
    overageRules: '',
    isActive: true,
  });

  const loadPlans = useCallback(async () => {
    if (!clientId) return;
    try {
      setLoading(true);
      const data = await apiRequest<BillingPlan[]>(`/clients/${clientId}/billing-plans`);
      setPlans(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load billing plans');
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    if (clientId) {
      loadPlans();
    }
  }, [clientId, loadPlans]);

  const handleSubmit = async () => {
    if (!clientId) return;
    try {
      setError(null);
      const payload = {
        ...formData,
        amountCents: formData.amountCents ? Math.round(parseFloat(formData.amountCents) * 100) : null,
        rateCents: formData.rateCents ? Math.round(parseFloat(formData.rateCents) * 100) : null,
      };

      if (editingPlan) {
        await apiRequest(`/billing-plans/${editingPlan.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest(`/clients/${clientId}/billing-plans`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setOpenDialog(false);
      setEditingPlan(null);
      setFormData({
        type: 'RETAINER',
        amountCents: '',
        rateCents: '',
        startDate: new Date().toISOString().split('T')[0],
        frequency: 'MONTHLY',
        scopeText: '',
        overageRules: '',
        isActive: true,
      });
      loadPlans();
    } catch (err: any) {
      setError(err.message || 'Failed to save billing plan');
    }
  };

  const handleEdit = (plan: BillingPlan) => {
    setEditingPlan(plan);
    setFormData({
      type: plan.type,
      amountCents: plan.amountCents ? (plan.amountCents / 100).toString() : '',
      rateCents: plan.rateCents ? (plan.rateCents / 100).toString() : '',
      startDate: plan.startDate.split('T')[0],
      frequency: plan.frequency,
      scopeText: plan.scopeText || '',
      overageRules: plan.overageRules || '',
      isActive: plan.isActive,
    });
    setOpenDialog(true);
  };

  const handleDelete = async (planId: string) => {
    if (!window.confirm('Are you sure you want to delete this billing plan?')) return;
    try {
      await apiRequest(`/billing-plans/${planId}`, { method: 'DELETE' });
      loadPlans();
    } catch (err: any) {
      setError(err.message || 'Failed to delete billing plan');
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'RETAINER':
        return <AttachMoney />;
      case 'HOURLY':
        return <Schedule />;
      case 'PROJECT':
        return <Work />;
      case 'PASS_THROUGH':
        return <Receipt />;
      default:
        return <AttachMoney />;
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  const addPlanButton = (
    <Button
      variant="contained"
      startIcon={<AddIcon />}
      onClick={() => {
        setEditingPlan(null);
        setFormData({
          type: 'RETAINER',
          amountCents: '',
          rateCents: '',
          startDate: new Date().toISOString().split('T')[0],
          frequency: 'MONTHLY',
          scopeText: '',
          overageRules: '',
          isActive: true,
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
      Add Plan
    </Button>
  );

  return (
    <Box>
      {embedded ? (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>{addPlanButton}</Box>
      ) : (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 4 }}>
          <IconButton onClick={() => navigate('/app/clients')}>
            <ArrowBack />
          </IconButton>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h4" fontWeight={700} gutterBottom>
              Billing Plans
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Configure how you bill this client
            </Typography>
          </Box>
          {addPlanButton}
        </Box>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {plans.length === 0 ? (
        <Card
          sx={{
            p: 6,
            textAlign: 'center',
            borderRadius: 3,
            background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
          }}
        >
          <AttachMoney sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" color="text.secondary" gutterBottom>
            No billing plans yet
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Add a billing plan to define how you charge this client
          </Typography>
        </Card>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              md: 'repeat(2, 1fr)',
            },
            gap: 3,
          }}
        >
          {plans.map((plan) => (
            <Card
              key={plan.id}
              sx={{
                borderRadius: 3,
                transition: 'all 0.3s ease',
                '&:hover': {
                  transform: 'translateY(-4px)',
                },
              }}
            >
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', mb: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box
                      sx={{
                        width: 48,
                        height: 48,
                        borderRadius: 2,
                        background: 'var(--flow-gradient)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                      }}
                    >
                      {getTypeIcon(plan.type)}
                    </Box>
                    <Box>
                      <Typography variant="h6" fontWeight={600}>
                        {plan.type.replace('_', ' ')}
                      </Typography>
                      <Chip
                        label={plan.isActive ? 'Active' : 'Inactive'}
                        size="small"
                        color={plan.isActive ? 'success' : 'default'}
                        sx={{ mt: 0.5 }}
                      />
                    </Box>
                  </Box>
                  <Box>
                    <IconButton size="small" onClick={() => handleEdit(plan)}>
                      <Edit fontSize="small" />
                    </IconButton>
                    <IconButton size="small" onClick={() => handleDelete(plan.id)} color="error">
                      <Delete fontSize="small" />
                    </IconButton>
                  </Box>
                </Box>

                <Divider sx={{ my: 2 }} />

                <Stack spacing={1.5}>
                  {plan.amountCents && (
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        Amount
                      </Typography>
                      <Typography variant="h6" fontWeight={600}>
                        {company?.currency || 'USD'} {(plan.amountCents / 100).toFixed(2)}
                      </Typography>
                    </Box>
                  )}
                  {plan.rateCents && (
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        Rate
                      </Typography>
                      <Typography variant="h6" fontWeight={600}>
                        {company?.currency || 'USD'} {(plan.rateCents / 100).toFixed(2)}/hr
                      </Typography>
                    </Box>
                  )}
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Frequency
                    </Typography>
                    <Typography variant="body2">
                      {plan.frequency.replace('_', ' ')}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Start Date
                    </Typography>
                    <Typography variant="body2">
                      {new Date(plan.startDate).toLocaleDateString()}
                    </Typography>
                  </Box>
                  {plan.scopeText && (
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        Scope
                      </Typography>
                      <Typography variant="body2">{plan.scopeText}</Typography>
                    </Box>
                  )}
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}

      <Dialog
        open={openDialog}
        onClose={() => {
          setOpenDialog(false);
          setEditingPlan(null);
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 600 }}>
          {editingPlan ? 'Edit' : 'Add'} Billing Plan
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 2 }}>
            <TextField
              label="Type"
              select
              fullWidth
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value as BillingPlan['type'] })}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            >
              <MenuItem value="RETAINER">Monthly Retainer</MenuItem>
              <MenuItem value="HOURLY">Hourly / Extra Work</MenuItem>
              <MenuItem value="PROJECT">Project / Milestone</MenuItem>
              <MenuItem value="PASS_THROUGH">Pass-through Costs</MenuItem>
            </TextField>

            {formData.type === 'RETAINER' || formData.type === 'PROJECT' ? (
              <TextField
                label={`Amount (${company?.currency || 'USD'})`}
                type="number"
                fullWidth
                value={formData.amountCents}
                onChange={(e) => setFormData({ ...formData, amountCents: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            ) : formData.type === 'HOURLY' ? (
              <TextField
                label={`Rate per hour (${company?.currency || 'USD'})`}
                type="number"
                fullWidth
                value={formData.rateCents}
                onChange={(e) => setFormData({ ...formData, rateCents: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            ) : null}

            <TextField
              label="Start Date"
              type="date"
              fullWidth
              value={formData.startDate}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              InputLabelProps={{ shrink: true }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />

            <TextField
              label="Billing Frequency"
              select
              fullWidth
              value={formData.frequency}
              onChange={(e) => setFormData({ ...formData, frequency: e.target.value as BillingPlan['frequency'] })}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            >
              <MenuItem value="ONE_TIME">One Time</MenuItem>
              <MenuItem value="WEEKLY">Weekly</MenuItem>
              <MenuItem value="MONTHLY">Monthly</MenuItem>
              <MenuItem value="YEARLY">Yearly</MenuItem>
            </TextField>

            <TextField
              label="Scope / What it covers"
              multiline
              rows={3}
              fullWidth
              value={formData.scopeText}
              onChange={(e) => setFormData({ ...formData, scopeText: e.target.value })}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />

            <TextField
              label="Overage Rules (optional)"
              multiline
              rows={2}
              fullWidth
              value={formData.overageRules}
              onChange={(e) => setFormData({ ...formData, overageRules: e.target.value })}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              placeholder="e.g., Additional hours billed at 1.5x rate"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2.5 }}>
          <Button onClick={() => {
            setOpenDialog(false);
            setEditingPlan(null);
          }} sx={{ borderRadius: 2 }}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            sx={{
              borderRadius: 2,
              background: 'var(--flow-gradient)',
              '&:hover': {
                background: 'var(--flow-gradient-hover)',
              },
            }}
          >
            {editingPlan ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

