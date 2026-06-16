import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../AdminAuthContext';
import { ADMIN_TABS } from '../types';
import { AdminButton } from './ui';

export function AdminShell() {
  const { auth, logout } = useAdminAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="k-admin">
      <div className="k-admin__shell">
        <header className="k-admin__header">
          <h1>Kamaan CMS</h1>
          <div className="k-admin__user">
            {auth.status === 'authenticated' ? (
              <>
                <span>
                  Signed in as <strong>{auth.username}</strong>
                </span>
                <AdminButton variant="secondary" size="sm" onClick={() => void handleLogout()}>
                  Log out
                </AdminButton>
              </>
            ) : null}
          </div>
        </header>

        <nav className="k-admin__tabs" aria-label="CMS sections">
          {ADMIN_TABS.map((tab) => (
            <NavLink
              key={tab.id}
              to={tab.path}
              className={({ isActive }) => `k-admin__tab${isActive ? ' is-active' : ''}`}
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>

        <Outlet />
      </div>
    </div>
  );
}
