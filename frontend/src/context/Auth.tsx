import { createContext, useContext, useState, ReactNode } from 'react'; import { Navigate } from 'react-router-dom';
type Ctx = { token: string | null; role: string | null; login: (t: string) => void; logout: () => void };
const C = createContext<Ctx>({ token: null, role: null, login: () => {}, logout: () => {} });
export const useAuth = () => useContext(C);
// Role is decoded only to choose routes/UI; the server enforces real authorization.
const roleOf = (t: string | null) => { try { return t ? JSON.parse(atob(t.split('.')[1])).role as string : null; } catch { return null; } };
export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(localStorage.getItem('ua_token'));
  const login = (t: string) => { localStorage.setItem('ua_token', t); setToken(t); };
  const logout = () => { localStorage.removeItem('ua_token'); setToken(null); };
  return <C.Provider value={{ token, role: roleOf(token), login, logout }}>{children}</C.Provider>;
}
export const Protected = ({ children, role = 'DONOR' }: { children: ReactNode; role?: string }) => {
  const a = useAuth(); return a.role === role ? <>{children}</> : <Navigate to={role === 'ADMIN' ? '/admin/login' : role === 'HOSPITAL' ? '/hospital/login' : role === 'BANK' ? '/bank/login' : '/donor/login'} replace />;
};
