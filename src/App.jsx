import { useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ConfirmProvider } from './context/ConfirmContext';
import { NavigationProvider } from './context/NavigationContext';
import LoginScreen from './components/LoginScreen';
import NavShell from './components/NavShell';
import { startBackgroundSync } from './lib/sync';

function AppShell() {
  const { user, initializing } = useAuth();

  useEffect(() => {
    if (!user) return;
    return startBackgroundSync();
  }, [user]);

  if (initializing) {
    return null;
  }

  if (!user) {
    return <LoginScreen />;
  }

  return (
    <ToastProvider>
      <ConfirmProvider>
        <NavigationProvider>
          <NavShell />
        </NavigationProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

export default App;
