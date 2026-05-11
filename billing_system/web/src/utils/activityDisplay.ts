export function statusLabel(s: string) {
  switch (s) {
    case 'PROSPECT':
      return 'Prospect';
    case 'ACTIVE':
      return 'Active';
    case 'INACTIVE':
      return 'Inactive';
    default:
      return s;
  }
}

export function activityRecordHref(row: {
  invoiceId?: string | null;
  quoteId?: string | null;
  clientId?: string | null;
}): string | null {
  if (row.invoiceId) return `/app/invoices/${row.invoiceId}`;
  if (row.quoteId) return `/app/quotes/${row.quoteId}`;
  if (row.clientId) return `/app/clients/${row.clientId}`;
  return null;
}

export function activityRecordText(row: {
  kind: string;
  summary?: string | null;
  fromStatus?: string | null;
  toStatus?: string | null;
  metadata?: unknown;
}): string {
  if (row.summary) return row.summary;
  const kind = row.kind;
  if (kind === 'CLIENT_STATUS_CHANGED' || kind === 'STATUS_CHANGE') {
    if (row.toStatus) {
      const from = row.fromStatus ? `${statusLabel(row.fromStatus)} → ` : '';
      return `Status changed (${from}${statusLabel(row.toStatus)})`;
    }
  }
  return kind.replace(/_/g, ' ');
}
