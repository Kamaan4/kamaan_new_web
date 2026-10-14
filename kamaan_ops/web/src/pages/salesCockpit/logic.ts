import type { LeadSourceRow, ProspectActivityRow, ProspectRow, ProspectStatus } from '../../utils/api';

export const ORANGE = '#ff6a3d';

export const STAGES: { id: ProspectStatus; label: string }[] = [
  { id: 'NEW', label: 'New' },
  { id: 'CONTACTED', label: 'Contacted' },
  { id: 'INTERESTED', label: 'Interested' },
  { id: 'MEETING', label: 'Meeting' },
  { id: 'WON', label: 'Won' },
  { id: 'NOT_INTERESTED', label: 'Not now' },
  { id: 'DO_NOT_CONTACT', label: 'Do not contact' },
];

export const stageLabel = (s: string) => STAGES.find((x) => x.id === s)?.label ?? s;

/** Stages where the lead is finished with, so follow-ups no longer count. */
const CLOSED: ProspectStatus[] = ['WON', 'NOT_INTERESTED', 'DO_NOT_CONTACT'];

export const SERVICES = ['Website', 'Local search', 'Social', 'Ads', 'Branding'];

export const PRESENCE: { key: 'web' | 'google' | 'ads' | 'insta'; label: string }[] = [
  { key: 'web', label: 'Website' },
  { key: 'google', label: 'Google listing' },
  { key: 'ads', label: 'Running ads' },
  { key: 'insta', label: 'Instagram' },
];

export type CallOutcome = 'NO_ANSWER' | 'CALL_BACK' | 'INTERESTED' | 'MEETING' | 'NOT_INTERESTED' | 'DO_NOT_CONTACT';

/** What each call outcome does to the stage and the next follow-up (days from today; null = clear). */
export const OUTCOMES: { id: CallOutcome; label: string; status: ProspectStatus; followDays: number | null; tone?: 'good' | 'best' | 'stop' }[] = [
  { id: 'NO_ANSWER', label: 'No answer', status: 'CONTACTED', followDays: 2 },
  { id: 'CALL_BACK', label: 'Call back later', status: 'CONTACTED', followDays: 3 },
  { id: 'INTERESTED', label: 'Interested', status: 'INTERESTED', followDays: 2, tone: 'good' },
  { id: 'MEETING', label: 'Booked a meeting', status: 'MEETING', followDays: null, tone: 'best' },
  { id: 'NOT_INTERESTED', label: 'Not interested', status: 'NOT_INTERESTED', followDays: null },
  { id: 'DO_NOT_CONTACT', label: 'Do not contact', status: 'DO_NOT_CONTACT', followDays: null, tone: 'stop' },
];

export const outcomeLabel = (o: string) => OUTCOMES.find((x) => x.id === o)?.label ?? '';

function pad(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

/** Local calendar day as YYYY-MM-DD. */
export function dayStr(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return dayStr(d);
}

export function daysBetween(fromDay: string, toDay: string): number {
  const a = new Date(`${fromDay}T00:00:00`).getTime();
  const b = new Date(`${toDay}T00:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

export function shortDay(day: string): string {
  if (!day) return '';
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export type FollowState = 'none' | 'due' | 'overdue' | 'upcoming';

export function followState(p: ProspectRow): FollowState {
  if (!p.followUpAt || CLOSED.includes(p.status)) return 'none';
  const today = dayStr();
  if (p.followUpAt < today) return 'overdue';
  return p.followUpAt === today ? 'due' : 'upcoming';
}

export function followText(p: ProspectRow): string {
  const state = followState(p);
  if (state === 'none') return 'No follow-up set';
  if (state === 'due') return 'Follow up today';
  if (state === 'overdue') {
    const n = daysBetween(p.followUpAt, dayStr());
    return `Overdue by ${n} day${n === 1 ? '' : 's'}`;
  }
  return `Follow up ${shortDay(p.followUpAt)}`;
}

export function lastSeenText(p: ProspectRow): string {
  if (!p.lastSeen) return '';
  const n = daysBetween(p.lastSeen, dayStr());
  if (n <= 0) return 'Active today';
  if (n < 14) return `Active ${n} day${n === 1 ? '' : 's'} ago`;
  if (n < 60) return `Active ${Math.round(n / 7)} weeks ago`;
  return `Active ${Math.round(n / 30)} months ago`;
}

export const fitColor = (score: number) => (score >= 80 ? ORANGE : score >= 60 ? '#ffffff' : '#a3a3a3');

const TAG_COLORS = ['#ffffff', '#ff6a3d', '#ffc7b3', '#9a9a9a', '#ffb020', '#d4d4d4'];

export function sourceColor(source: LeadSourceRow | undefined, index = 0): string {
  if (!source) return '#6a6a6a';
  return source.color || TAG_COLORS[index % TAG_COLORS.length];
}

export function initials(p: ProspectRow): string {
  const words = (p.businessName || p.name).replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || '?';
}

export type LeadType = 'COMPANY' | 'PERSON' | 'UNSURE';

/** A company lead has a business behind it; a person lead is a private enquiry with no company details. */
export const leadType = (p: ProspectRow): LeadType => (p.kind === 'BUSINESS' ? 'COMPANY' : p.kind === 'PERSONAL' ? 'PERSON' : 'UNSURE');

export const LEAD_TYPES: { kind: ProspectRow['kind']; type: LeadType; label: string }[] = [
  { kind: 'BUSINESS', type: 'COMPANY', label: 'Company lead' },
  { kind: 'PERSONAL', type: 'PERSON', label: 'Person lead' },
  { kind: 'UNKNOWN', type: 'UNSURE', label: 'Not sure yet' },
];

export const leadTypeLabel = (p: ProspectRow) => LEAD_TYPES.find((t) => t.kind === p.kind)!.label;

export const displayName = (p: ProspectRow) => (leadType(p) === 'PERSON' ? p.name : p.businessName || p.name);

const SHARED_MAILBOX =
  /^(info|sales|admin|hello|hi|contact|contactus|office|team|support|help|front\.?desk|reception|corporate|purchasing|manager|accounts?|billing|enquir(y|ies)|inquir(y|ies)|orders?|service|services|mail|bookings?|hr|marketing\w*|program\w*)$/i;

/** True for shared company mailboxes (info@, sales@...), which belong to the company, not to one person. */
export function isCompanyMailbox(email: string): boolean {
  const local = (email.split('@')[0] ?? '').replace(/[\d._-]+$/, '');
  return SHARED_MAILBOX.test(local);
}

/** An optional extra fact carried in the import file's `details`, as text. */
export function detailText(p: ProspectRow, key: string): string {
  const v = p.details?.[key];
  return typeof v === 'string' ? v : '';
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

export const isRecent = (p: ProspectRow, days: number) => !!p.lastSeen && daysBetween(p.lastSeen, dayStr()) <= days;

export type SmartListId = 'hot' | 'due' | 'overdue' | 'biz' | 'person' | 'review' | 'out' | 'all';

export const SMART_LISTS: { id: SmartListId; label: string; test: (p: ProspectRow) => boolean }[] = [
  { id: 'hot', label: 'Call today', test: (p) => p.kind === 'BUSINESS' && p.status === 'NEW' && p.score >= 70 },
  { id: 'due', label: 'Follow-ups due', test: (p) => followState(p) === 'due' },
  { id: 'overdue', label: 'Overdue', test: (p) => followState(p) === 'overdue' },
  { id: 'biz', label: 'Company leads', test: (p) => p.kind === 'BUSINESS' && p.status !== 'DO_NOT_CONTACT' },
  { id: 'person', label: 'Person leads', test: (p) => p.kind === 'PERSONAL' && p.status !== 'DO_NOT_CONTACT' },
  { id: 'review', label: 'Not sure yet', test: (p) => p.kind === 'UNKNOWN' && p.status !== 'DO_NOT_CONTACT' },
  { id: 'out', label: 'Do not contact', test: (p) => p.status === 'DO_NOT_CONTACT' },
  { id: 'all', label: 'Everyone', test: () => true },
];

/** The order to work through in call mode: overdue, then due today, then fresh leads by fit. */
export function callQueue(prospects: ProspectRow[]): ProspectRow[] {
  const rank = (p: ProspectRow) => (followState(p) === 'overdue' ? 0 : followState(p) === 'due' ? 1 : 2);
  const hot = SMART_LISTS[0].test;
  return prospects
    .filter((p) => p.status !== 'DO_NOT_CONTACT' && p.kind !== 'PERSONAL' && (rank(p) < 2 || hot(p)))
    .sort((a, b) => rank(a) - rank(b) || b.score - a.score);
}

/** People who appear under more than one source (same email or phone), keyed by prospect id. */
export function otherSources(prospects: ProspectRow[]): Map<string, string[]> {
  const byKey = new Map<string, ProspectRow[]>();
  const add = (key: string, p: ProspectRow) => {
    if (!key) return;
    byKey.set(key, [...(byKey.get(key) ?? []), p]);
  };
  for (const p of prospects) {
    add(p.email.toLowerCase(), p);
    add(p.phone.replace(/\D/g, '').slice(-10), p);
  }
  const out = new Map<string, string[]>();
  byKey.forEach((group) => {
    for (const p of group) {
      const others = group.filter((g) => g.sourceId !== p.sourceId).map((g) => g.sourceId);
      if (others.length) out.set(p.id, Array.from(new Set([...(out.get(p.id) ?? []), ...others])));
    }
  });
  return out;
}

export type Suggestion = { headline: string; detail: string; list: SmartListId } | null;

/** The daily nudge at the top of the queue, worked out from the data (most urgent first). */
export function suggestion(prospects: ProspectRow[]): Suggestion {
  const count = (id: SmartListId) => prospects.filter(SMART_LISTS.find((l) => l.id === id)!.test).length;
  const overdue = count('overdue');
  if (overdue) {
    return {
      headline: `${overdue} follow-up${overdue === 1 ? ' is' : 's are'} overdue.`,
      detail: 'These people were expecting to hear from you. Start with them.',
      list: 'overdue',
    };
  }
  const due = count('due');
  if (due) {
    return { headline: `${due} follow-up${due === 1 ? '' : 's'} due today.`, detail: 'Clear these before starting new calls.', list: 'due' };
  }
  const fresh = prospects.filter((p) => SMART_LISTS[0].test(p) && isRecent(p, 30)).length;
  if (fresh) {
    return {
      headline: `${fresh} business${fresh === 1 ? '' : 'es'} were active in the last 30 days and nobody has called them yet.`,
      detail: 'They are at the top of your queue, strongest fit first.',
      list: 'hot',
    };
  }
  const hot = count('hot');
  if (hot) {
    return { headline: `${hot} strong business lead${hot === 1 ? '' : 's'} not contacted yet.`, detail: 'Sorted by fit, best first.', list: 'hot' };
  }
  return null;
}

export type TemplateKind = 'intro' | 'voicemail' | 'followup';

export const TEMPLATES: { id: TemplateKind; label: string }[] = [
  { id: 'intro', label: 'Intro email' },
  { id: 'voicemail', label: 'Voicemail script' },
  { id: 'followup', label: 'Follow-up email' },
];

/** Starter wording for outreach, filled in with this prospect's details. Meant to be edited before sending. */
export function template(p: ProspectRow, kind: TemplateKind): { subject: string; body: string } {
  const first = p.name.split(/\s+/)[0] || 'there';
  const biz = p.businessName || 'your business';
  const offer = (p.needs ?? []).slice(0, 2).join(' and ').toLowerCase() || 'getting found by more customers online';
  if (kind === 'voicemail') {
    return {
      subject: '',
      body: `Hi ${first}, this is Aubi from Kamaan Solutions. I help local businesses like ${biz} with ${offer}. I have a couple of quick ideas for you. I'll try you again, or you can reach me on [YOUR NUMBER]. Thanks!`,
    };
  }
  if (kind === 'followup') {
    return {
      subject: `Following up - ${biz}`,
      body: `Hi ${first},\n\nGood speaking with you. As promised, here is a quick note on how we could help ${biz} with ${offer}.\n\n[ONE OR TWO SPECIFIC IDEAS]\n\nWould a 15 minute call this week work?\n\nAubi\nKamaan Solutions`,
    };
  }
  return {
    subject: `A quick idea for ${biz}`,
    body: `Hi ${first},\n\nI'm Aubi from Kamaan Solutions. We help local businesses with ${offer}.\n\n${p.opener ?? '[ONE LINE ABOUT WHY YOU ARE WRITING TO THEM]'}\n\nIf it's useful, I can send over two or three specific ideas for ${biz}, no strings attached.\n\nAubi\nKamaan Solutions\nkamaansolutions.com`,
  };
}

/** Monday of the current week, as a local Date at midnight. */
export function weekStart(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export const inWeek = (a: ProspectActivityRow) => new Date(a.createdAt) >= weekStart();
