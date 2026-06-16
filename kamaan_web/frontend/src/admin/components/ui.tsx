import type { ReactNode } from 'react';

export function AdminAlert({
  variant,
  children,
}: {
  variant: 'error' | 'success';
  children: ReactNode;
}) {
  return <div className={`k-admin__alert k-admin__alert--${variant}`}>{children}</div>;
}

export function AdminHint({ children }: { children: ReactNode }) {
  return <p className="k-admin__hint">{children}</p>;
}

export function AdminCard({
  title,
  children,
  highlight,
}: {
  title?: string;
  children: ReactNode;
  highlight?: boolean;
}) {
  return (
    <div className={`k-admin__card${highlight ? ' k-admin__highlight-card' : ''}`}>
      {title ? <h3>{title}</h3> : null}
      {children}
    </div>
  );
}

export function AdminField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="k-admin__field">
      <span>
        {label}
        {hint ? <span className="k-admin__hint"> — {hint}</span> : null}
      </span>
      {children}
    </label>
  );
}

export function AdminActions({ children }: { children: ReactNode }) {
  return <div className="k-admin__row">{children}</div>;
}

export function AdminButton({
  children,
  variant = 'primary',
  size,
  type = 'button',
  disabled,
  onClick,
}: {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm';
  type?: 'button' | 'submit';
  disabled?: boolean;
  onClick?: () => void;
}) {
  const cls = [
    'k-admin__btn',
    `k-admin__btn--${variant}`,
    size === 'sm' ? 'k-admin__btn--sm' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <button type={type} className={cls} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

export function AdminPageHeader({ title, hint }: { title: string; hint?: ReactNode }) {
  return (
    <>
      <h2 className="k-admin__panel-title">{title}</h2>
      {hint ? <AdminHint>{hint}</AdminHint> : null}
    </>
  );
}

export function useAdminMessage() {
  return {
    showError: (msg: string) => window.alert(msg),
    showSuccess: (msg: string) => window.alert(msg),
    confirm: (msg: string) => window.confirm(msg),
  };
}
