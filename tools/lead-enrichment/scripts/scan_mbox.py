"""Step 1 - scan a mailbox export.

Reads an .mbox file (Google Takeout mail export) and writes one compact JSON
line per email: sender, date, thread, plain text and attachment names/sizes.
The mailbox is only read, never changed.

Usage:  python -I scan_mbox.py <mailbox.mbox> <work_dir>/scan.jsonl
"""
import sys, json, re, html, email, email.header, email.policy
from email.utils import parsedate_to_datetime

BODY_LIMIT = 6000


def text_and_attachments(msg):
    plain, rich, atts = [], [], []
    for part in msg.walk():
        if part.is_multipart():
            continue
        ctype = part.get_content_type()
        name = part.get_filename()
        disposition = (part.get('Content-Disposition') or '').lower()
        try:
            data = part.get_payload(decode=True) or b''
        except Exception:
            data = b''
        if name or 'attachment' in disposition:
            atts.append({'name': str(name), 'type': ctype, 'size': len(data)})
        elif ctype in ('text/plain', 'text/html'):
            text = data.decode(part.get_content_charset() or 'utf-8', 'replace')
            (plain if ctype == 'text/plain' else rich).append(text)
        elif ctype.startswith('image/'):
            atts.append({'name': '(inline)', 'type': ctype, 'size': len(data)})
    text = '\n'.join(plain).strip()
    if not text and rich:
        h = '\n'.join(rich)
        h = re.sub(r'(?is)<(script|style)[^>]*>.*?</\1>', '', h)
        h = re.sub(r'(?i)<br\s*/?>|</p>|</div>|</tr>|</li>', '\n', h)
        text = html.unescape(re.sub(r'<[^>]+>', ' ', h))
    text = re.sub(r'[ \t\r]+', ' ', text)
    return re.sub(r'\n\s*\n+', '\n', text).strip(), atts


def header(msg, key):
    try:
        raw = str(msg.get(key) or '')
        return str(email.header.make_header(email.header.decode_header(raw)))
    except Exception:
        return str(msg.get(key) or '')


def record(raw, n):
    try:
        msg = email.message_from_bytes(raw, policy=email.policy.compat32)
        body, atts = text_and_attachments(msg)
        try:
            date = parsedate_to_datetime(header(msg, 'Date')).isoformat()
        except Exception:
            date = ''
        return {'n': n, 'bytes': len(raw), 'date': date, 'from': header(msg, 'From'), 'to': header(msg, 'To'),
                'cc': header(msg, 'Cc'), 'reply_to': header(msg, 'Reply-To'), 'subject': header(msg, 'Subject'),
                'labels': header(msg, 'X-Gmail-Labels'), 'thread': header(msg, 'X-GM-THRID'),
                'list_unsub': bool(msg.get('List-Unsubscribe')), 'body': body[:BODY_LIMIT], 'body_len': len(body), 'atts': atts}
    except Exception as e:
        return {'n': n, 'bytes': len(raw), 'error': repr(e)}


def messages(path):
    """Yield (index, raw bytes) for each message. `n` is the message's position
    in the file and is how later steps find the same email again."""
    n, buf, prev_blank = 0, [], True
    with open(path, 'rb') as f:
        for line in f:
            if line.startswith(b'From ') and prev_blank and buf:
                yield n, b''.join(buf[1:])
                n, buf = n + 1, []
            buf.append(line)
            prev_blank = line in (b'\n', b'\r\n')
    if buf:
        yield n, b''.join(buf[1:])


if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]
    count = errors = 0
    with open(out, 'w', encoding='utf-8') as fo:
        for n, raw in messages(src):
            rec = record(raw, n)
            errors += 'error' in rec
            count += 1
            fo.write(json.dumps(rec, ensure_ascii=False) + '\n')
    print('emails scanned:', count, '| could not be read:', errors)
