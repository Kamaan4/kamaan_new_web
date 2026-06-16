export const fmt = (cents: number) => (cents / 100).toFixed(2);

export const CURRENCY_DETAILS: Record<string, { label: string; symbol: string; market: string }> = {
  PKR: { label: 'Pakistani Rupee (PKR Rs)', symbol: 'Rs', market: 'Pakistan' },
  USD: { label: 'US Dollar (USD $)', symbol: '$', market: 'United States' },
  EUR: { label: 'Euro (EUR €)', symbol: '€', market: 'European Union' },
  GBP: { label: 'British Pound (GBP £)', symbol: '£', market: 'United Kingdom' },
  CAD: { label: 'Canadian Dollar (CAD $)', symbol: '$', market: 'Canada' },
  AUD: { label: 'Australian Dollar (AUD $)', symbol: '$', market: 'Australia' },
  INR: { label: 'Indian Rupee (INR ₹)', symbol: '₹', market: 'India' },
  AED: { label: 'UAE Dirham (AED د.إ)', symbol: 'د.إ', market: 'United Arab Emirates' },
};

export function formatMoney(cents: number, currencyCode: string): string {
  const sym = CURRENCY_DETAILS[currencyCode]?.symbol ?? currencyCode;
  return `${sym} ${fmt(cents)}`;
}
