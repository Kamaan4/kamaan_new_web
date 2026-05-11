import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Typography,
  Button,
  Card,
  CardContent,
  TextField,
  Alert,
  CircularProgress,
  Stack,
  Divider,
} from '@mui/material';
import { Save, Business, Person, Image, CloudUpload } from '@mui/icons-material';
import { agentApi, apiRequest, getApiBase } from '../utils/api';

interface CompanySettings {
  id: string;
  name: string;
  logoUrl: string | null;
  address: string | null;
  email: string | null;
  phone: string | null;
  taxId: string | null;
  currency: string;
  timezone: string;
  contactPersonName: string | null;
  contactPersonPosition: string | null;
  signatureUrl: string | null;
}

export default function Settings() {
  const [company, setCompany] = useState<CompanySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingSignature, setUploadingSignature] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [pairingExpiresAt, setPairingExpiresAt] = useState<string | null>(null);
  const [creatingPairCode, setCreatingPairCode] = useState(false);
  const [devices, setDevices] = useState<
    Array<{
      id: string;
      machineName?: string | null;
      platform?: string | null;
      appVersion?: string | null;
      lastSeenAt?: string | null;
      lastActivity?: { type: string; createdAt: string } | null;
    }>
  >([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    name: '',
    logoUrl: '',
    address: '',
    email: '',
    phone: '',
    taxId: '',
    currency: 'USD',
    timezone: 'UTC',
    contactPersonName: '',
    contactPersonPosition: '',
    signatureUrl: '',
  });

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    try {
      setLoading(true);
      const data = await apiRequest<CompanySettings>('/company');
      setCompany(data);
      setForm({
        name: data.name || '',
        logoUrl: data.logoUrl || '',
        address: data.address || '',
        email: data.email || '',
        phone: data.phone || '',
        taxId: data.taxId || '',
        currency: data.currency || 'USD',
        timezone: data.timezone || 'UTC',
        contactPersonName: data.contactPersonName || '',
        contactPersonPosition: data.contactPersonPosition || '',
        signatureUrl: data.signatureUrl || '',
      });
      const linked = await agentApi.listDevices();
      setDevices(linked);
    } catch (e: any) {
      setError(e.message || 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const createPairingCode = async () => {
    try {
      setCreatingPairCode(true);
      setError(null);
      const code = await agentApi.createPairingCode(10);
      setPairingCode(code.code);
      setPairingExpiresAt(code.expiresAt);
      const linked = await agentApi.listDevices();
      setDevices(linked);
    } catch (e: any) {
      setError(e.message || 'Failed to create pairing code');
    } finally {
      setCreatingPairCode(false);
    }
  };

  const refreshDevices = async () => {
    try {
      setDevicesLoading(true);
      const linked = await agentApi.listDevices();
      setDevices(linked);
    } catch (e: any) {
      setError(e.message || 'Failed to load linked devices');
    } finally {
      setDevicesLoading(false);
    }
  };

  const uploadFile = async (type: 'logo' | 'signature', file: File) => {
    const token = localStorage.getItem('token');
    const fd = new FormData();
    fd.append('file', file);
    const endpoint = type === 'logo' ? '/company/upload-logo' : '/company/upload-signature';
    if (type === 'logo') setUploadingLogo(true); else setUploadingSignature(true);
    setError(null);
    try {
      const res = await fetch(`${getApiBase()}${endpoint}`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Upload failed');
      if (type === 'logo') {
        setForm((f) => ({ ...f, logoUrl: data.url }));
        setCompany((c) => c ? { ...c, logoUrl: data.url } : null);
      } else {
        setForm((f) => ({ ...f, signatureUrl: data.url }));
        setCompany((c) => c ? { ...c, signatureUrl: data.url } : null);
      }
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (e: any) {
      setError(e.message || 'Upload failed');
    } finally {
      if (type === 'logo') setUploadingLogo(false); else setUploadingSignature(false);
      if (type === 'logo') logoInputRef.current!.value = ''; else signatureInputRef.current!.value = '';
    }
  };

  const save = async () => {
    try {
      setSaving(true);
      setError(null);
      setSuccess(false);
      const payload = {
        name: form.name || undefined,
        logoUrl: form.logoUrl || null,
        address: form.address || null,
        email: form.email || null,
        phone: form.phone || null,
        taxId: form.taxId || null,
        currency: form.currency,
        timezone: form.timezone,
        contactPersonName: form.contactPersonName || null,
        contactPersonPosition: form.contactPersonPosition || null,
        signatureUrl: form.signatureUrl || null,
      };
      const data = await apiRequest<CompanySettings>('/company', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setCompany(data);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (e: any) {
      setError(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !company) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ overflowY: 'auto', minHeight: 0 }}>
      <Typography variant="h4" fontWeight={700} gutterBottom>
        Settings
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Company details, logo, and signature — used on your invoices
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 3 }} onClose={() => setSuccess(false)}>
          Settings saved.
        </Alert>
      )}

      <Stack spacing={3}>
        <Card>
          <CardContent>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Business /> Company details
            </Typography>
            <Stack spacing={2} sx={{ mt: 2 }}>
              <TextField fullWidth label="Company name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <TextField fullWidth label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <TextField fullWidth label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              <TextField fullWidth label="Address" multiline rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              <TextField fullWidth label="Tax ID" value={form.taxId} onChange={(e) => setForm({ ...form, taxId: e.target.value })} />
              <Stack direction="row" spacing={2}>
                <TextField label="Currency" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} sx={{ width: 120 }} />
                <TextField label="Timezone" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} sx={{ width: 180 }} />
              </Stack>
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>
              Desktop Agent Pairing (Python EXE)
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Generate a one-time code here. On the desktop app, the employee enters this code plus the same{' '}
              <strong>email and password</strong> as their company user account (create users under Team). Optional:
              Google or legacy pairing in the app for special cases.
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
              <Button variant="contained" onClick={createPairingCode} disabled={creatingPairCode}>
                {creatingPairCode ? 'Generating...' : 'Generate 10-min code'}
              </Button>
              <Button variant="outlined" onClick={refreshDevices} disabled={devicesLoading}>
                {devicesLoading ? 'Refreshing...' : 'Refresh linked devices'}
              </Button>
            </Stack>
            {pairingCode && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Pairing code: <strong>{pairingCode}</strong>
                {pairingExpiresAt ? ` (expires ${new Date(pairingExpiresAt).toLocaleString()})` : ''}
              </Alert>
            )}
            <Divider sx={{ my: 2 }} />
            <Typography variant="body2" fontWeight={600} sx={{ mb: 1 }}>
              Linked devices
            </Typography>
            {!devices.length ? (
              <Typography variant="body2" color="text.secondary">
                No EXE devices linked yet.
              </Typography>
            ) : (
              <Stack spacing={1.25}>
                {devices.map((device) => (
                  <Box key={device.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, p: 1.5 }}>
                    <Typography variant="body2" fontWeight={600}>
                      {device.machineName || 'Unknown machine'} {device.platform ? `(${device.platform})` : ''}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      Last seen: {device.lastSeenAt ? new Date(device.lastSeenAt).toLocaleString() : 'Never'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      Version: {device.appVersion || '-'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      Last activity: {device.lastActivity ? `${device.lastActivity.type} at ${new Date(device.lastActivity.createdAt).toLocaleString()}` : 'No activity yet'}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Image /> Logo & signature (upload images)
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Upload your company logo and digital signature. They are stored on the server and appear on invoices.
            </Typography>
            <Stack spacing={2}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Logo</Typography>
                <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                  <Button variant="outlined" component="label" startIcon={<CloudUpload />} disabled={uploadingLogo}>
                    {uploadingLogo ? 'Uploading…' : 'Upload logo'}
                    <input ref={logoInputRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadFile('logo', f); }} />
                  </Button>
                  {form.logoUrl && (
                    <Box sx={{ maxWidth: 120, maxHeight: 80, border: 1, borderColor: 'divider', borderRadius: 1, p: 0.5 }}>
                      <img src={form.logoUrl} alt="Logo" style={{ maxWidth: '100%', maxHeight: 72, objectFit: 'contain' }} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                    </Box>
                  )}
                </Stack>
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Digital signature</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Recommended: at least 400×120 px for best quality on PDF.</Typography>
                <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                  <Button variant="outlined" component="label" startIcon={<CloudUpload />} disabled={uploadingSignature}>
                    {uploadingSignature ? 'Uploading…' : 'Upload signature'}
                    <input ref={signatureInputRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadFile('signature', f); }} />
                  </Button>
                  {form.signatureUrl && (
                    <Box sx={{ maxWidth: 200, maxHeight: 60, border: 1, borderColor: 'divider', borderRadius: 1, p: 0.5 }}>
                      <img src={form.signatureUrl} alt="Signature" style={{ maxWidth: '100%', maxHeight: 52, objectFit: 'contain' }} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                    </Box>
                  )}
                </Stack>
              </Box>
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Person /> Person responsible (on invoice)
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Name and position shown below the signature on invoices.
            </Typography>
            <Stack spacing={2} direction={{ xs: 'column', sm: 'row' }} sx={{ mt: 2 }}>
              <TextField fullWidth label="Name" placeholder="e.g. Aubi Khan" value={form.contactPersonName} onChange={(e) => setForm({ ...form, contactPersonName: e.target.value })} />
              <TextField fullWidth label="Position" placeholder="e.g. Chief Executive Officer" value={form.contactPersonPosition} onChange={(e) => setForm({ ...form, contactPersonPosition: e.target.value })} />
            </Stack>
          </CardContent>
        </Card>

        <Button variant="contained" startIcon={<Save />} onClick={save} disabled={saving || !form.name}>
          Save settings
        </Button>
      </Stack>
    </Box>
  );
}
