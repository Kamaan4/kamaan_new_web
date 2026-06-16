import { FormEvent, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { adminAuthApi } from '../api';
import { useAdminAuth } from '../AdminAuthContext';
import { AdminAlert, AdminButton, AdminField } from '../components/ui';

export function AdminLoginPage() {
  const { auth, login } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/admin/works';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');

  if (auth.status === 'authenticated') {
    return <Navigate to={from} replace />;
  }

  if (auth.status === 'loading') {
    return (
      <div className="k-admin">
        <p className="k-admin__loading k-admin__login">Checking session…</p>
      </div>
    );
  }

  const onLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Please enter username and password.');
      return;
    }
    setBusy(true);
    try {
      await login(username.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setBusy(false);
    }
  };

  const onReset = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!recoveryCode.trim() || !newUsername.trim() || !newPassword) {
      setError('Recovery code, new username, and new password are required.');
      return;
    }
    setBusy(true);
    try {
      await adminAuthApi.resetPassword({
        recovery_code: recoveryCode.trim(),
        new_username: newUsername.trim(),
        new_password: newPassword,
      });
      setShowForgot(false);
      setError('');
      window.alert('Login reset successful. Sign in with your new credentials.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset login.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="k-admin">
      <section className="k-admin__login">
        <h1>Admin sign in</h1>
        {error ? <AdminAlert variant="error">{error}</AdminAlert> : null}

        {!showForgot ? (
          <form onSubmit={(e) => void onLogin(e)}>
            <AdminField label="Username">
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
              />
            </AdminField>
            <AdminField label="Password">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </AdminField>
            <AdminButton type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </AdminButton>
          </form>
        ) : (
          <form onSubmit={(e) => void onReset(e)}>
            <AdminField label="Recovery code">
              <input
                type="password"
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value)}
                autoComplete="off"
                required
              />
            </AdminField>
            <AdminField label="New username">
              <input
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                autoComplete="username"
                required
              />
            </AdminField>
            <AdminField label="New password">
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </AdminField>
            <AdminButton type="submit" disabled={busy}>
              Reset login
            </AdminButton>
          </form>
        )}

        <p style={{ marginTop: '1rem' }}>
          <AdminButton variant="ghost" onClick={() => setShowForgot((v) => !v)}>
            {showForgot ? 'Back to sign in' : 'Forgot password?'}
          </AdminButton>
        </p>
      </section>
    </div>
  );
}
