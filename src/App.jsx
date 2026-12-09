import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from './api.js';
import Workspace from './components/Workspace.jsx';
import { Dashboard, Tasks, Team, Chat, Updates, Settings } from './pages.jsx';

const AuthContext = createContext(null);
const ToastContext = createContext(() => {});
export const useAuth = () => useContext(AuthContext);
export const useToast = () => useContext(ToastContext);

function Toasts({ items, dismiss }) {
  return (
    <div className="fixed bottom-5 right-5 z-[80] flex w-[min(360px,calc(100vw-40px))] flex-col gap-2">
      {items.map((item) => (
        <button key={item.id} onClick={() => dismiss(item.id)} className={`rounded-2xl border px-4 py-3 text-left text-sm font-medium shadow-soft ${item.error ? 'border-rose-100 bg-white text-rose-700' : 'border-violet-100 bg-white text-ink'}`}>
          <span className="mr-2">{item.error ? '!' : '✓'}</span>{item.text}
        </button>
      ))}
    </div>
  );
}

function AuthPage({ register = false }) {
  const { user, loading, signIn, signUp } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  if (!loading && user) return <Navigate to="/" replace />;
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await (register ? signUp(values) : signIn(values));
      navigate('/');
    } catch (error) {
      toast(getErrorMessage(error), true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="flex min-h-screen items-stretch bg-white">
      <div className="hidden w-[48%] flex-col justify-between overflow-hidden bg-[#17243c] p-12 text-white lg:flex">
        <a href="/" className="flex items-center gap-3 text-xl font-bold tracking-tight"><BrandMark light /> pulseworks<span className="text-violet-300">.</span></a>
        <div className="relative max-w-lg">
          <div className="absolute -left-20 -top-20 h-56 w-56 rounded-full bg-violet-500/20 blur-3xl" />
          <div className="relative mb-7 flex -space-x-3">
            {['AM', 'JR', 'SK', '＋'].map((initial, index) => <span key={initial} className={`flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-[#17243c] text-sm font-bold ${index === 3 ? 'bg-white/15' : ['bg-[#f4bd99]', 'bg-[#c6b8ff]', 'bg-[#94d8c6]'][index]}`}>{initial}</span>)}
          </div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">Make good work<br />feel effortless.</h1>
          <p className="mt-5 max-w-sm text-base leading-7 text-slate-300">A thoughtful space for your team to plan, share progress, and keep the important things moving.</p>
        </div>
        <p className="text-xs text-slate-400">A little more clarity. A lot more momentum.</p>
        <div className="absolute left-[27%] top-[15%] h-72 w-72 rounded-full border border-white/10" />
      </div>
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-[410px]">
          <a href="/" className="mb-12 flex items-center gap-3 text-lg font-bold tracking-tight lg:hidden"><BrandMark /> pulseworks<span className="text-violet-500">.</span></a>
          <p className="text-sm font-semibold uppercase tracking-[.15em] text-brand">Your team, in sync</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink">{register ? 'Create your account' : 'Welcome back'}</h2>
          <p className="mt-2 text-sm leading-6 text-muted">{register ? 'Set up your profile to join the workspace.' : 'Sign in to pick up right where you left off.'}</p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            {register && <Field label="Your name" value={values.name} onChange={(name) => setValues({ ...values, name })} placeholder="Alex Morgan" autoComplete="name" />}
            <Field label="Work email" type="email" value={values.email} onChange={(email) => setValues({ ...values, email })} placeholder="you@company.com" autoComplete="email" />
            <Field label="Password" type="password" value={values.password} onChange={(password) => setValues({ ...values, password })} placeholder={register ? 'At least 8 characters' : 'Enter your password'} autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} />
            <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3.5 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(99,91,219,.2)] transition hover:bg-[#554dcc]">{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <span aria-hidden>→</span></button>
          </form>
          <p className="mt-7 text-center text-sm text-muted">{register ? 'Already have an account?' : 'New to PulseWorks?'} <a className="font-semibold text-brand hover:underline" href={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</a></p>
          {register && <p className="mt-8 rounded-xl bg-violet-50 px-4 py-3 text-xs leading-5 text-violet-800">The first account registered in an empty workspace becomes its administrator. New accounts are members.</p>}
        </div>
      </div>
    </main>
  );
}

function Field({ label, value, onChange, ...props }) {
  return <label className="block text-sm font-medium text-ink">{label}<input required value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-normal outline-none transition placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-violet-100" {...props} /></label>;
}

function BrandMark({ light = false }) {
  return <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${light ? 'bg-white text-brand' : 'bg-brand text-white'}`}><svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden><path d="M4 13.2 9.1 8l3.2 3.2L20 4.7M14.4 4.7H20v5.6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/><path d="M4 18.5h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity=".6"/></svg></span>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState([]);
  const location = useLocation();

  useEffect(() => {
    api.get('/auth/me').then(({ data }) => setUser(data.user)).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);

  const authValue = useMemo(() => ({
    user, loading, setUser,
    async signIn(values) {
      const { data } = await api.post('/auth/login', values);
      setUser(data.user);
    },
    async signUp(values) {
      const { data } = await api.post('/auth/register', values);
      setUser(data.user);
    },
    async signOut() {
      await api.post('/auth/logout');
      setUser(null);
    },
  }), [user, loading]);

  const toast = (text, error = false) => {
    const id = Date.now() + Math.random();
    setToasts((items) => [...items, { id, text, error }]);
    window.setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 4000);
  };
  const toastValue = useMemo(() => toast, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  return (
    <AuthContext.Provider value={authValue}>
      <ToastContext.Provider value={toastValue}>
        {loading ? <div className="flex min-h-screen items-center justify-center text-sm text-muted"><span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-violet-200 border-t-brand" /> Loading your workspace…</div> : (
          <Routes>
            <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage />} />
            <Route path="/register" element={user ? <Navigate to="/" replace /> : <AuthPage register />} />
            <Route path="/" element={user ? <Workspace /> : <Navigate to="/login" replace />}>
              <Route index element={<Dashboard />} />
              <Route path="tasks" element={<Tasks />} />
              <Route path="team" element={<Team />} />
              <Route path="messages" element={<Chat />} />
              <Route path="updates" element={<Updates />} />
              <Route path="settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        )}
        <Toasts items={toasts} dismiss={(id) => setToasts((items) => items.filter((item) => item.id !== id))} />
      </ToastContext.Provider>
    </AuthContext.Provider>
  );
}
