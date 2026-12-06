import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
type T = 'dark' | 'light'; const C = createContext<{ theme: T; toggle: () => void }>({ theme: 'dark', toggle: () => {} });
export const useTheme = () => useContext(C);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<T>(() => (localStorage.getItem('ua_theme') === 'light' ? 'light' : 'dark'));
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('ua_theme', theme); } catch { /* ignore */ } }, [theme]);
  return <C.Provider value={{ theme, toggle: () => setTheme(t => (t === 'dark' ? 'light' : 'dark')) }}>{children}</C.Provider>;
}
