import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { trackWhatsAppClick } from '@/lib/analytics';
import { localeFromPath } from '@/lib/locale';
import { DE, DE_WHATSAPP_NUMBER } from '@/i18n/de';
import '@/css/whatsappPopup.css';

const WHATSAPP_NUMBER = '923109622844';
const DEFAULT_MESSAGE = 'Hi Aubi, I have a question.';
const AVATAR_SRC = `${import.meta.env.BASE_URL || '/'}team-marketing/images/hero-photo.png`;
const SHOWN_KEY = 'kamaan_wa_popup_shown_v1';
const POPUP_DELAY_MS = 20000;

function isEligiblePath(pathname: string): boolean {
  return pathname === '/' || pathname === '/de' || pathname.startsWith('/white-label');
}

function buildWhatsAppUrl(message: string, de: boolean): string {
  const text = message.trim() || (de ? DE.whatsapp.defaultMessage : DEFAULT_MESSAGE);
  const number = de ? DE_WHATSAPP_NUMBER : WHATSAPP_NUMBER;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

function markShown(): void {
  try {
    sessionStorage.setItem(SHOWN_KEY, '1');
  } catch {
    /* private browsing / storage disabled — popup just won't remember across pages */
  }
}

function hasShown(): boolean {
  try {
    return sessionStorage.getItem(SHOWN_KEY) === '1';
  } catch {
    return false;
  }
}

export function WhatsAppPopup() {
  const { pathname } = useLocation();
  const eligible = isEligiblePath(pathname);
  const de = localeFromPath(pathname) === 'de';
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!eligible || hasShown()) return;
    const timer = window.setTimeout(() => {
      markShown();
      setOpen(true);
    }, POPUP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [eligible]);

  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  if (!eligible) return null;

  const location = pathname === '/' ? 'home_popup' : pathname === '/de' ? 'home_popup_de' : 'white_label_popup';

  const handleToggle = () => {
    markShown();
    setOpen(!open);
  };

  const handleSend = () => {
    trackWhatsAppClick(location);
    window.open(buildWhatsAppUrl(message, de), '_blank', 'noopener,noreferrer');
    setOpen(false);
    setMessage('');
  };

  return (
    <div className="wa-popup-root">
      {open ? (
        <div className="wa-popup-card" role="dialog" aria-modal="false" aria-label={de ? DE.whatsapp.dialog : 'Chat with Aubi Khan on WhatsApp'}>
          <div className="wa-popup-header">
            <img src={AVATAR_SRC} alt="Aubi Khan" className="wa-popup-avatar" width={44} height={44} />
            <div className="wa-popup-identity">
              <span className="wa-popup-name">Aubi Khan</span>
              <span className="wa-popup-status">
                <span className="wa-popup-status-dot" aria-hidden="true" />
                {de ? DE.whatsapp.status : 'Online'}
              </span>
            </div>
            <button type="button" className="wa-popup-close" aria-label={de ? DE.whatsapp.close : 'Close'} onClick={() => setOpen(false)}>
              ×
            </button>
          </div>

          <div className="wa-popup-bubble">
            {de ? DE.whatsapp.bubble : 'Stuck on something or just not sure where to start? Type it below.'}
          </div>

          <textarea
            ref={inputRef}
            className="wa-popup-input"
            placeholder={de ? DE.whatsapp.placeholder : 'Type your message…'}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={2}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />

          <button type="button" className="wa-popup-send" onClick={handleSend}>
            <WhatsAppGlyph />
            {de ? DE.whatsapp.send : 'Chat on WhatsApp'}
          </button>
        </div>
      ) : null}

      <button
        type="button"
        className="wa-popup-fab"
        aria-label={
          open ? (de ? DE.whatsapp.closeChat : 'Close WhatsApp chat') : de ? DE.whatsapp.open : 'Open WhatsApp chat'
        }
        onClick={handleToggle}
      >
        <WhatsAppGlyph />
      </button>
    </div>
  );
}

function WhatsAppGlyph() {
  return (
    <svg viewBox="0 0 32 32" width="20" height="20" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M16.02 3C9.4 3 4.02 8.38 4.02 15c0 2.2.6 4.28 1.63 6.06L4 29l8.12-1.6a11.9 11.9 0 0 0 3.9.66c6.62 0 12-5.38 12-12S22.64 3 16.02 3Zm0 21.8c-1.9 0-3.68-.53-5.2-1.46l-.37-.22-4.6.9.94-4.46-.24-.38A9.72 9.72 0 0 1 5.22 15c0-5.96 4.84-10.8 10.8-10.8S26.82 9.04 26.82 15 21.98 24.8 16.02 24.8Zm5.9-8.1c-.32-.16-1.9-.94-2.2-1.04-.3-.1-.5-.16-.72.16-.2.32-.84 1.04-1.02 1.24-.2.2-.38.24-.7.08-.32-.16-1.36-.5-2.6-1.6-.96-.86-1.6-1.9-1.8-2.22-.18-.32-.02-.5.14-.66.14-.14.32-.38.48-.56.16-.2.2-.32.32-.54.1-.22.06-.4-.02-.56-.08-.16-.72-1.74-1-2.38-.26-.62-.52-.54-.72-.56h-.6c-.2 0-.54.08-.82.4-.28.32-1.08 1.06-1.08 2.58s1.1 2.98 1.26 3.2c.16.2 2.18 3.32 5.28 4.66.74.32 1.32.5 1.76.66.74.24 1.42.2 1.96.12.6-.1 1.9-.78 2.16-1.52.28-.74.28-1.38.2-1.52-.08-.14-.28-.22-.6-.38Z"
      />
    </svg>
  );
}
