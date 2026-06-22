const STORAGE_KEY = 'kamaan_preview';
const CODE = 'meowmeow';

const path = window.location.pathname || '/';
const isAdmin = path === '/admin' || path.startsWith('/admin/');
const unlocked = sessionStorage.getItem(STORAGE_KEY) === '1';
const host = window.location.hostname.toLowerCase();
/** Public production domain — must not gate crawlers or first-time visitors (SEO). */
const isPublicProduction =
  host === 'www.kamaansolutions.com' || host === 'kamaansolutions.com';
const previewGateEnabled =
  !isPublicProduction && import.meta.env.VITE_PREVIEW_GATE !== '0';

function removeGate() {
  document.getElementById('preview-gate')?.remove();
}

function bindGateForm() {
  const gate = document.getElementById('preview-gate');
  const form = document.getElementById('preview-gate-form');
  const input = document.getElementById('preview-gate-code') as HTMLInputElement | null;
  const errorEl = document.getElementById('preview-gate-error');

  if (gate) {
    gate.classList.add('is-visible');
    gate.setAttribute('aria-hidden', 'false');
  }

  if (!form || !input) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (errorEl) errorEl.textContent = '';
    if (input.value === CODE) {
      sessionStorage.setItem(STORAGE_KEY, '1');
      window.location.reload();
      return;
    }
    if (errorEl) errorEl.textContent = 'Nice try. No catnip.';
    input.classList.remove('is-shake');
    void input.offsetWidth;
    input.classList.add('is-shake');
    input.focus();
  });

  window.setTimeout(() => input.focus(), 80);
}

if (isAdmin || unlocked || !previewGateEnabled) {
  removeGate();
  void import('./main.tsx');
} else {
  bindGateForm();
}
