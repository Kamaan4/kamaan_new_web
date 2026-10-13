"""Step 2 - turn the scan into a scored lead list.

Finds the website-form enquiries, merges repeats by email address, gathers each
person's whole conversation and works out the mechanical facts: business or
personal, what they wanted, quotes, order signals, a fit score and the reasons
behind it. Everything here is rule-based; no judgement calls.

Writes two files into the work folder:
  leads_base.json  one record per person, in the cockpit import layout
  threads.json     each person's conversation, for the reading step

Usage:  python -I build_leads.py <work_dir>/scan.jsonl <config.json> <work_dir>
"""
import sys, json, re, collections
from datetime import datetime, timedelta, timezone
from email.utils import getaddresses

sys.stdout.reconfigure(encoding='utf-8')
C = collections.Counter
SCAN, CONFIG, WORK = sys.argv[1], sys.argv[2], sys.argv[3]
cfg = json.load(open(CONFIG, encoding='utf-8'))
SOURCE = cfg['source_name']
OWN = [a.lower() for a in cfg['own_addresses']]
FORM_SENDER = cfg['form_sender'].lower()
FIELDS = cfg.get('form_fields', {'name': 'Name', 'email': 'Email', 'phone': 'Phone', 'product': 'Product', 'has_design': 'Has Design', 'message': 'Message'})
UTC_OFFSET = cfg.get('utc_offset_hours', -5)
TODAY = cfg.get('as_of') or datetime.now().strftime('%Y-%m-%d')

FREE = set('gmail.com yahoo.com hotmail.com icloud.com outlook.com aol.com live.com me.com msn.com comcast.net att.net sbcglobal.net ymail.com googlemail.com bellsouth.net flash.net jmailservice.com verizon.net protonmail.com mail.com'.split())
AREA = {'713': 'Houston, TX area', '832': 'Houston, TX area', '281': 'Houston, TX area', '346': 'Houston, TX area', '409': 'Beaumont / Galveston, TX area',
        '979': 'Brazoria / College Station, TX area', '936': 'Conroe / East Texas area', '210': 'San Antonio, TX area', '512': 'Austin, TX area',
        '214': 'Dallas, TX area', '469': 'Dallas, TX area', '972': 'Dallas, TX area', '817': 'Fort Worth, TX area', '361': 'Corpus Christi, TX area'}
# What they asked for, most specific first. Adjust per source if it sells something else.
CATS = [('Retractable banner', r'retract|roll.?up|pull.?up'), ('Backdrop', r'backdrop|step.?and.?repeat|step & repeat'), ('Banner', r'banner'),
        ('Business cards', r'business.?card'), ('Stickers / decals', r'sticker|decal|label'), ('Flyers / print', r'fl[yi]er|brochure|pamphlet|door.?hanger|postcard|menu'),
        ('Yard signs', r'yard'), ('Vehicle graphics', r'wrap|vehicle|truck|magnet'), ('Storefront / window signs', r'window|storefront|channel|light.?box|building sign|door sign'),
        ('Posters / boards', r'poster|foam|board|canvas'), ('Apparel', r'shirt|apparel|hoodie|embroid'), ('Signs', r'sign'), ('Design', r'logo|design')]
BIZ = re.compile(r'(?i)\b(business|company|llc|l\.l\.c|inc\b|store|shop|restaurant|salon|barber|office|clinic|church|school|grand opening|storefront|our logo|my logo|brand|clients?|customers?|trade ?show|expo|booth|vendor|food truck|menu|realt|real estate|boutique|agency|firm|non-?profit|foundation|organization|ministr|a-frame|vehicle wrap|channel letter|door hangers?|brochure|franchise|employees|conference|corporate|daycare|bakery|catering|cleaning|roofing|construction|law|dental|medical|insurance|tax|gym|fitness|studio|spa\b|lash|nail|market)\b')
PER = re.compile(r'(?i)\b(birthday|bday|baby shower|graduat|funeral|memorial|wedding|anniversary|quincea|sweet 16|gender reveal|retirement|homecoming|prom\b|class of|celebration of life|bridal|family reunion|repass|in loving memory|party|personal)\b')
VEND = re.compile(r'(?i)(virtual assistant|virtual support|vas4hire|helpdesk|\bseo\b|outsourc|we offer|our services include|i can help you|website (?:re)?design|lead generation|guest post|backlink|increase your (?:sales|traffic)|partnership opportunit|cleaning quote)')
MONEY = re.compile(r'\$\s?(\d[\d,]*(?:\.\d\d)?)')
SIG = re.compile(r'(?i)\b(invoice|paid|payment received|payment link|zelle|cash ?app|deposit|ready for pick ?up|picked up|order is ready|order has been)\b')
FOREIGN = re.compile(r'\.(fi|nz|uk|ca|au|de|in|pk|ng|za)$')


def addr(v):
    return [a.lower() for _, a in getaddresses([v]) if '@' in a]


def top(body):
    """The new text of an email, without the quoted earlier messages."""
    body = re.split(r'\n(?:On .{8,90}(?:wrote:?|\n)|-{2,} ?Forwarded|From: )', body)[0]
    # Phone mail apps put the quoted reply on the same line as the signature.
    body = re.split(r'\s+On (?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), )?(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}, \d{4}|\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}),? at ', body)[0]
    body = re.split(r'_{20,}|Get Outlook for |Sent from my ', body)[0]
    return body.strip()


def clean(s):
    return re.sub(r'\s+', ' ', s or '').strip()


def days_ago(day):
    return (datetime.strptime(TODAY, '%Y-%m-%d') - datetime.strptime(day, '%Y-%m-%d')).days if day else 99999


def best_time(msgs):
    """When they usually write, in the source's local time. Needs 2+ of their own emails."""
    hours = []
    for r in msgs:
        try:
            dt = datetime.fromisoformat(r['date'])
        except ValueError:
            continue
        if dt.tzinfo:
            dt = dt.astimezone(timezone(timedelta(hours=UTC_OFFSET)))
        hours.append(dt.hour)
    if len(hours) < 2:
        return ''
    buckets = C('Mornings' if 6 <= h < 12 else 'Afternoons' if 12 <= h < 17 else 'Evenings' if 17 <= h < 22 else 'Late' for h in hours)
    name, n = buckets.most_common(1)[0]
    return '' if name == 'Late' or n / len(hours) < 0.6 else '%s (when they usually write)' % name


R = [json.loads(l) for l in open(SCAN, encoding='utf-8')]
R = [r for r in R if 'error' not in r]
by_thread = collections.defaultdict(list)
for r in R:
    by_thread[r['thread']].append(r)

# Group form submissions by the email address the person typed in.
people = {}
for r in R:
    if FORM_SENDER not in r['from'].lower():
        continue
    body = top(r['body'])
    f = {}
    for key, label in FIELDS.items():
        if key == 'message':
            m = re.search(r'(?s)%s:\*?\s*(.*)' % re.escape(label), body)
        else:
            m = re.search(r'(?m)^\s*\*?%s:\*?[ \t]*(.*)$' % re.escape(label), body)
        f[key] = m.group(1).strip() if m else ''
    e = (f.get('email') or (addr(r['reply_to']) or [''])[0]).lower().strip()
    if e:
        people.setdefault(e, []).append((r, f))

leads, threads = [], []
for e, subs in people.items():
    subs.sort(key=lambda x: x[0]['date'])
    names = C(f['name'] for _, f in subs if f.get('name'))
    name = names.most_common(1)[0][0] if names else e
    name = ' '.join(w.capitalize() if (w.islower() or w.isupper()) else w for w in name.split())
    ph = next((re.sub(r'\D', '', f['phone'])[-10:] for _, f in subs if len(re.sub(r'\D', '', f.get('phone', ''))) >= 10), '')
    phone = '(%s) %s-%s' % (ph[:3], ph[3:6], ph[6:]) if ph else ''

    T = sorted({r['n']: r for s, _ in subs for r in by_thread[s['thread']]}.values(), key=lambda r: r['date'])
    is_own = lambda r: any(o in r['from'].lower() for o in OWN)
    is_form = lambda r: FORM_SENDER in r['from'].lower()
    ours = [r for r in T if is_own(r) and not is_form(r)]
    theirs = [r for r in T if not is_own(r) and not is_form(r) and 'mailsuite' not in r['from'] and 'mailer-daemon' not in r['from'].lower()]
    forms = [r for r, _ in subs]

    msgs = [clean(f['message']) for _, f in subs if f.get('message')]
    their_text = ' \n'.join(msgs + [top(r['body']) for r in theirs])
    asked = ' / '.join(dict.fromkeys(clean(f['product']) for _, f in subs if f.get('product')))
    hay = asked + ' ' + ' '.join(msgs)
    cats = [label for label, rx in CATS if re.search(rx, hay, re.I)]
    for generic in ('Signs', 'Design'):
        if generic in cats and len(cats) > 1:
            cats.remove(generic)
    if cats[:2] in (['Retractable banner', 'Banner'], ['Backdrop', 'Banner']):
        cats.pop(1)
    interest = ', '.join(cats[:3]) or asked[:60]

    dom = e.split('@')[-1]
    bizdom = '' if dom in FREE else dom
    vendor = bool(VEND.search(their_text + ' ' + asked)) or bool(re.search(r'virtual|vas4hire|helpdesk', dom))
    foreign = bool(FOREIGN.search(dom))
    b = bool(bizdom) or bool(BIZ.search(asked + ' ' + their_text))
    p = bool(PER.search(asked + ' ' + their_text))
    kind = 'UNKNOWN' if vendor else 'BUSINESS' if b and not p else 'PERSONAL' if p and not b else 'UNKNOWN'

    quotes = [float(m.replace(',', '')) for r in ours for m in MONEY.findall(top(r['body']))]
    quotes = [q for q in quotes if 0 < q < 20000]
    signals = sorted({m.lower() for r in T for m in SIG.findall(top(r['body']))})
    atts = [a for r in T if not (is_own(r) and not is_form(r)) for a in r['atts'] if a['size'] > 15000]
    days = [s['date'][:10] for s, _ in subs if s['date']]
    first, last = (min(days), max(days)) if days else ('', '')
    has_design = any(f.get('has_design', '').lower().startswith('y') for _, f in subs)
    recent = days_ago(last)

    score = 40 if kind == 'BUSINESS' else 15 if kind == 'UNKNOWN' else 0
    score += 15 if bizdom else 0
    score += 10 if theirs else 0
    score += 5 if len(theirs) >= 2 else 0
    score += 10 if signals else 0
    score += 5 if atts else 0
    score += 10 if recent <= 200 else 5 if recent <= 290 else 0
    score += 5 if quotes and max(quotes) >= 300 else 0
    if vendor or foreign:
        score = 0
    if kind == 'PERSONAL':
        score = min(score, 10)

    n = len(subs)
    summary = ['%s through the %s website form%s%s.' % (
        'Enquired' if n == 1 else 'Enquired %d times' % n, SOURCE,
        ' on %s' % first if first == last else ' between %s and %s' % (first, last),
        ' about: %s' % asked[:80] if asked else '')]
    if 'has_design' in FIELDS:
        summary.append('Already had a design.' if has_design else 'Did not have a design ready.')
    if ours:
        summary.append('The business emailed back %d time%s; they replied %d time%s.' % (len(ours), '' if len(ours) == 1 else 's', len(theirs), '' if len(theirs) == 1 else 's'))
    else:
        summary.append('No emailed reply from the business was found in this file (they may have been phoned).')
    if quotes:
        summary.append('Highest price mentioned: $%s.' % format(max(quotes), ',.2f'))
    if signals:
        summary.append('Looks like an order went ahead (mentions of %s).' % ', '.join(signals))
    if vendor:
        summary.append('This looks like a vendor pitching their own services through the form, not a customer.')
    if foreign:
        summary.append('Email address looks to be outside the US; left out of outreach.')

    why = ['Looks like a vendor pitching, not a customer' if vendor else
           'Looks like a real business' if kind == 'BUSINESS' else
           'Looks like a personal order, not a business' if kind == 'PERSONAL' else
           'Not clear yet whether this is a business']
    if bizdom and not vendor:
        why.append('Uses a company email address')
    if signals:
        why.append('An order went ahead')
    elif quotes:
        why.append('Was quoted $%s' % format(max(quotes), ',.0f'))
    if len(theirs) >= 2:
        why.append('Replied %d times, an active conversation' % len(theirs))
    elif len(theirs) == 1:
        why.append('Replied once')
    if n > 1:
        why.append('Enquired %d times' % n)
    if recent <= 200:
        why.append('Active in the last six months')
    elif recent > 380:
        why.append('Last heard from over a year ago')

    leads.append({
        'externalKey': e, 'name': name, 'email': e, 'phone': phone, 'businessName': '', 'businessType': '', 'website': bizdom,
        'location': AREA.get(ph[:3], ''), 'kind': kind, 'score': min(score, 100), 'interest': interest,
        'summary': ' '.join(summary), 'ownerNote': '', 'opener': '', 'watchOut': '',
        'why': why[:5], 'needs': [], 'presence': {'web': True} if bizdom else {},
        'bestTime': '' if kind == 'PERSONAL' or vendor else best_time(theirs + forms),
        'firstSeen': first, 'lastSeen': last,
        'details': {'originalMessage': (msgs[0] if msgs else '')[:1500], 'hasDesign': has_design, 'submissions': n,
                    'sourceReplies': len(ours), 'theirReplies': len(theirs), 'topQuote': max(quotes) if quotes else None,
                    'orderSignals': signals, 'attachments': len(atts),
                    'attachmentNames': [a['name'] for a in atts if a['name'] != '(inline)'][:8],
                    'basis': 'Automatic summary from the emails. Not yet hand-reviewed.'}})
    threads.append({'email': e, 'name': name, 'score': min(score, 100), 'kind': kind, 'vendor': vendor,
                    'thread': [{'d': r['date'][:10], 'who': 'FORM' if is_form(r) else 'US' if is_own(r) else 'THEM' if r in theirs else 'OTHER', 'n': r['n'],
                                'text': top(r['body'])[:1500], 'atts': [(a['name'], a['type'], a['size']) for a in r['atts'] if a['size'] > 15000]} for r in T]})

leads.sort(key=lambda r: -r['score'])
json.dump(leads, open(WORK + '/leads_base.json', 'w', encoding='utf-8'), ensure_ascii=False)
json.dump(threads, open(WORK + '/threads.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('people:', len(leads), '|', dict(C(r['kind'] for r in leads)), '| vendors:', sum(t['vendor'] for t in threads))
print('strong business leads (score 70+):', sum(r['kind'] == 'BUSINESS' and r['score'] >= 70 for r in leads))
print('with phone:', sum(bool(r['phone']) for r in leads), '| with best time:', sum(bool(r['bestTime']) for r in leads))
