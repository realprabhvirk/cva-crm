import { createContext, useCallback, useContext, useState } from 'react';

const NavigationContext = createContext(undefined);

export function NavigationProvider({ children }) {
  const [route, setRoute] = useState({ tab: 'dashboard' });

  const navigate = useCallback((nextRoute) => setRoute(nextRoute), []);

  return <NavigationContext.Provider value={{ route, navigate }}>{children}</NavigationContext.Provider>;
}

export function useNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error('useNavigation must be used within NavigationProvider');
  return ctx;
}
