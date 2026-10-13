"""Step 3 - pull a batch of leads for reading.

Prints the full conversation for the next leads that have no written profile
yet (businesses first, then by fit score; vendors skipped) and saves the files
they attached (logos, artwork, PDFs) so they can be opened and looked at.

Usage:  python -I extract_threads.py <mailbox.mbox> <work_dir> <notes_dir> <count> [skip]
        count  how many leads to pull (a block is 50)
        skip   leave this many unreviewed leads for someone else first
               (e.g. a second assistant uses skip 50 to take the block after yours)
Output: conversation text on screen; attachments in <work_dir>/attachments/
        named <lead number>_<email number>_<n>.<ext>
"""
import sys, json, re, os, glob, email, email.policy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scan_mbox import messages  # noqa: E402

sys.stdout.reconfigure(encoding='utf-8')
MBOX, WORK, NOTES, COUNT = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
START = int(sys.argv[5]) if len(sys.argv) > 5 else 0
PER_LEAD = 2      # emails with attachments to save per lead
PER_EMAIL = 2     # files to save per email
MIN_BYTES = 15000  # skips signature icons and tracking pixels

reviewed = set()
for path in glob.glob(os.path.join(NOTES, '*.json')):
    reviewed.update(e.lower() for e in json.load(open(path, encoding='utf-8')))
leads = [d for d in json.load(open(WORK + '/threads.json', encoding='utf-8')) if not d['vendor'] and d['email'] not in reviewed]
leads.sort(key=lambda d: (d['kind'] != 'BUSINESS', -d['score'], d['email']))
print('unreviewed leads left:', len(leads), '| of which likely businesses:', sum(d['kind'] == 'BUSINESS' for d in leads))
want = {}
for i, d in enumerate(leads[START:START + COUNT]):
    idx = START + i
    print('\n######## [%d] %s <%s> %s score %d' % (idx, d['name'], d['email'], d['kind'], d['score']))
    taken = 0
    for m in d['thread']:
        limit = 220 if m['who'] == 'US' else 600
        print('  %s %s: %s' % (m['d'], m['who'], re.sub(r'\n+', ' / ', m['text'])[:limit]))
        if m['who'] != 'US' and m['atts'] and taken < PER_LEAD:
            want[m['n']] = idx
            taken += 1
            print('     files:', [a[0] for a in m['atts']][:5])

out = WORK + '/attachments'
os.makedirs(out, exist_ok=True)


def extension(data, name, ctype):
    if data[:4] == b'\x89PNG':
        return 'png'
    if data[:2] == b'\xff\xd8':
        return 'jpg'
    if data[:4] == b'%PDF' or ctype == 'application/pdf':
        return 'pdf'
    ext = name.rsplit('.', 1)[-1].lower() if '.' in name else ''
    return ext if ext in ('png', 'jpg', 'jpeg', 'pdf', 'gif', 'webp') else ''


for n, raw in messages(MBOX):
    if n not in want:
        continue
    msg = email.message_from_bytes(raw, policy=email.policy.compat32)
    k = 0
    for part in msg.walk():
        if part.is_multipart() or k >= PER_EMAIL:
            continue
        data = part.get_payload(decode=True) or b''
        ext = extension(data, str(part.get_filename() or ''), part.get_content_type())
        if len(data) < MIN_BYTES or not ext:
            continue
        open(os.path.join(out, '%03d_%d_%d.%s' % (want[n], n, k, ext)), 'wb').write(data)
        k += 1
print('\nattachments saved in', out, ':', len(os.listdir(out)), 'files')
