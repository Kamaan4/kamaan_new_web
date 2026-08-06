import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { AdminButton, AdminCard, AdminPageHeader } from '../components/ui';

type Lead = {
  id: number;
  email: string;
  name: string;
  source: string;
  whatsapp: string;
  website_url: string;
  page_path: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  created_at: string;
};

const SOURCE_LABELS: Record<string, string> = {
  launch_checklist: 'Launch checklist',
  free_audit: 'Free audit (billboard)',
};

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function downloadCsv(leads: Lead[]): void {
  const header = [
    'Email',
    'Name',
    'Source',
    'WhatsApp',
    'Website',
    'Signed up',
    'Page',
    'UTM source',
    'UTM medium',
    'UTM campaign',
  ];
  const rows = leads.map((l) => [
    l.email,
    l.name,
    SOURCE_LABELS[l.source] ?? l.source,
    l.whatsapp,
    l.website_url,
    new Date(l.created_at).toLocaleString(),
    l.page_path,
    l.utm_source,
    l.utm_medium,
    l.utm_campaign,
  ]);
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'kamaan-leads.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export function LeadsAdminPage() {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ leads: Lead[] }>('/api/leads.php', { credentials: 'include' })
      .then((data) => setLeads(data.leads))
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load leads.'));
  }, []);

  return (
    <div className="k-admin__page">
      <AdminPageHeader
        title="Leads"
        hint="Emails captured from the free Website Launch Checklist. Export as CSV to use in any email tool."
      />
      <AdminCard>
        {error ? <p role="alert">{error}</p> : null}
        {!error && leads === null ? <p>Loading leads…</p> : null}
        {leads !== null && leads.length === 0 ? (
          <p>No leads yet. Share the checklist page to start collecting emails.</p>
        ) : null}
        {leads !== null && leads.length > 0 ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong>
                {leads.length} lead{leads.length === 1 ? '' : 's'}
              </strong>
              <AdminButton variant="secondary" size="sm" onClick={() => downloadCsv(leads)}>
                Download CSV
              </AdminButton>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead>
                  <tr>
                    {['Email', 'Name', 'Source', 'WhatsApp', 'Website', 'Signed up', 'Came from'].map((h) => (
                      <th
                        key={h}
                        style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '2px solid rgba(0,0,0,0.15)' }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {leads.map((l) => (
                    <tr key={l.id}>
                      <td style={{ padding: '8px 10px', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>{l.email}</td>
                      <td style={{ padding: '8px 10px', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>{l.name || '—'}</td>
                      <td style={{ padding: '8px 10px', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                        {SOURCE_LABELS[l.source] ?? l.source}
                      </td>
                      <td style={{ padding: '8px 10px', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                        {l.whatsapp || '—'}
                      </td>
                      <td style={{ padding: '8px 10px', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                        {l.website_url ? (
                          <a href={l.website_url} target="_blank" rel="noreferrer">
                            {l.website_url.replace(/^https?:\/\//i, '')}
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td style={{ padding: '8px 10px', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                        {new Date(l.created_at).toLocaleDateString()}
                      </td>
                      <td style={{ padding: '8px 10px', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                        {l.utm_source ? `${l.utm_source}${l.utm_medium ? ` / ${l.utm_medium}` : ''}` : 'Direct'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </AdminCard>
    </div>
  );
}
