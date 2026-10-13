"""Step 5 - merge the written profiles and produce the cockpit import file.

Takes the rule-based lead list from step 2, lays every notes file in the notes
folder on top of it (later files win), and writes the single file that the
Sales cockpit's "Import source" button accepts.

Usage:  python -I finalize.py <work_dir> <notes_dir> <config.json> <output.json>
"""
import sys, json, os, glob, collections

sys.stdout.reconfigure(encoding='utf-8')
WORK, NOTES, CONFIG, OUT = sys.argv[1:5]
cfg = json.load(open(CONFIG, encoding='utf-8'))
leads = json.load(open(WORK + '/leads_base.json', encoding='utf-8'))
by_email = {p['email']: p for p in leads}

TEXT = ('businessName', 'businessType', 'website', 'location', 'kind', 'ownerNote', 'summary', 'opener', 'watchOut', 'bestTime')
KINDS = ('BUSINESS', 'PERSONAL', 'UNKNOWN')
SERVICES = ('Website', 'Local search', 'Social', 'Ads', 'Branding')
PRESENCE = ('web', 'google', 'ads', 'insta')

reviewed, problems = set(), []
for path in sorted(glob.glob(os.path.join(NOTES, '*.json'))):
    for email, note in json.load(open(path, encoding='utf-8')).items():
        p = by_email.get(email.lower())
        if not p:
            problems.append('%s: %s is not in the lead list' % (os.path.basename(path), email))
            continue
        for k in TEXT:
            if k in note:
                p[k] = note[k]
        if p['kind'] not in KINDS:
            problems.append('%s: kind "%s" is not one of %s' % (email, p['kind'], KINDS))
        if 'score' in note:
            p['score'] = max(0, min(100, int(note['score'])))
        if 'needs' in note:
            bad = [n for n in note['needs'] if n not in SERVICES]
            if bad:
                problems.append('%s: unknown service %s (use %s)' % (email, bad, SERVICES))
            p['needs'] = [n for n in note['needs'] if n in SERVICES]
        if 'why' in note:
            p['why'] = note['why']
        for k, v in (note.get('presence') or {}).items():
            if k in PRESENCE and isinstance(v, bool):
                p['presence'][k] = v
        p['details']['basis'] = note.get('basis', 'Hand-reviewed: written from reading the full conversation and the attached files.')
        reviewed.add(p['email'])

if problems:
    print('PROBLEMS (fix the notes files and run again):')
    for line in problems:
        print('  -', line)
    sys.exit(1)

leads.sort(key=lambda r: -r['score'])
out = {'source': {'name': cfg['source_name'], 'kind': cfg.get('source_kind', ''), 'notes': cfg.get('source_notes', '')}, 'prospects': leads}
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('written:', OUT, '(%.2f MB)' % (os.path.getsize(OUT) / 1e6))
print('leads:', len(leads), '| hand-reviewed:', len(reviewed), '| with a service match:', sum(bool(p['needs']) for p in leads),
      '| with an opener:', sum(bool(p['opener']) for p in leads))
print('next to review (strongest unreviewed businesses):')
for p in [p for p in leads if p['email'] not in reviewed and p['kind'] == 'BUSINESS'][:5]:
    print('  %d  %s  <%s>' % (p['score'], p['name'], p['email']))
