import { useAuth } from '../context/AuthContext';
import { useNavigation } from '../context/NavigationContext';
import Dashboard from '../screens/Dashboard';
import InvoiceScreen from '../screens/InvoiceScreen';
import LetterScreen from '../screens/LetterScreen';
import ClientsScreen from '../screens/ClientsScreen';
import SettingsScreen from '../screens/SettingsScreen';
import './NavShell.css';

const TABS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: (
      <svg viewBox="0 0 24 24"><path d="M12 3 2 11h3v9h6v-6h2v6h6v-9h3z" /></svg>
    ),
  },
  {
    id: 'invoice',
    label: 'Invoice',
    icon: (
      <svg viewBox="0 0 24 24"><path d="M6 2h9l5 5v15H6zm8 1.5V8h4.5zM8 12h8v2H8zm0 4h8v2H8z" /></svg>
    ),
  },
  {
    id: 'letter',
    label: 'Letter',
    icon: (
      <svg viewBox="0 0 24 24"><path d="M3 5h18c.6 0 1 .4 1 1v12c0 .6-.4 1-1 1H3c-.6 0-1-.4-1-1V6c0-.6.4-1 1-1zm9 7L4 6.8V7l8 5 8-5v-.2L12 12z" /></svg>
    ),
  },
  {
    id: 'clients',
    label: 'Clients',
    icon: (
      <svg viewBox="0 0 24 24"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4 0-8 2-8 5v2h16v-2c0-3-4-5-8-5z" /></svg>
    ),
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: (
      <svg viewBox="0 0 24 24"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm9 4a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L16 3h-4l-.5 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7.4 7.4 0 0 0 3 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1c.6.5 1.3.9 2 1.2L8 21h4l.5-2.6c.7-.3 1.4-.7 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z" /></svg>
    ),
  },
];

function ScreenFor({ tab }) {
  switch (tab) {
    case 'invoice':
      return <InvoiceScreen />;
    case 'letter':
      return <LetterScreen />;
    case 'clients':
      return <ClientsScreen />;
    case 'settings':
      return <SettingsScreen />;
    case 'dashboard':
    default:
      return <Dashboard />;
  }
}

export default function NavShell() {
  const { route, navigate } = useNavigation();
  const { signOut } = useAuth();

  return (
    <div className="nav-shell">
      <nav className="nav-side">
        <div className="nav-brand">
          <img src="/cva-logo.png" alt="" />
          <span>CVA Painting</span>
        </div>
        <div className="nav-tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`nav-tab ${route.tab === t.id ? 'active' : ''}`}
              onClick={() => navigate({ tab: t.id })}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
        <button type="button" className="nav-logout" onClick={signOut}>
          Log Out
        </button>
      </nav>

      <main className="nav-content">
        <ScreenFor tab={route.tab} />
      </main>

      <nav className="nav-bottom">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`nav-bottom-tab ${route.tab === t.id ? 'active' : ''}`}
            onClick={() => navigate({ tab: t.id })}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
