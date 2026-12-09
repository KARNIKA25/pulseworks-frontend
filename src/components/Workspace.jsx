import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import api, { getErrorMessage } from '../api.js';
import { useAuth, useToast } from '../App.jsx';

const paths = [
  { to: '/', label: 'Overview', icon: '⌂', end: true },
  { to: '/tasks', label: 'My tasks', icon: '▤' },
  { to: '/messages', label: 'Messages', icon: '◌' },
  { to: '/updates', label: 'Activity & alerts', icon: '◉' },
];

export function useRefreshOnLive(setter) {
  useEffect(() => {
    const refresh = () => setter((version) => version + 1);
    window.addEventListener('pulse:refresh', refresh);
    return () => window.removeEventListener('pulse:refresh', refresh);
  }, [setter]);
}

export default function Workspace() {
  const { user, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [online, setOnline] = useState(false);
  const [unread, setUnread] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [presence, setPresence] = useState({});

  useEffect(() => {
    const socket = io({ withCredentials: true, reconnection: true });
    socket.on('connect', () => setOnline(true));
    socket.on('disconnect', () => setOnline(false));
    socket.on('notification:new', (notification) => {
      setUnread((count) => count + 1);
      toast(notification.text);
      window.dispatchEvent(new Event('pulse:refresh'));
    });
    socket.on('workspace:task', () => window.dispatchEvent(new Event('pulse:refresh')));
    socket.on('workspace:activity', () => window.dispatchEvent(new Event('pulse:refresh')));
    socket.on('presence:update', (update) => setPresence((current) => ({ ...current, [update.userId]: update.online })));
    socket.on('message:new', () => window.dispatchEvent(new Event('pulse:refresh')));
    api.get('/notifications').then(({ data }) => setUnread(data.notifications.filter((item) => !item.readAt).length)).catch(() => {});
    return () => socket.disconnect();
  }, [toast]);

  useEffect(() => setMobileOpen(false), [location.pathname]);

  async function logout() {
    try {
      await signOut();
      navigate('/login');
    } catch (error) {
      toast(getErrorMessage(error), true);
    }
  }

  return (
    <div className="min-h-screen bg-canvas">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[250px] flex-col border-r border-slate-100 bg-white px-5 pb-5 pt-6 transition-transform max-md:w-[min(290px,84vw)] ${mobileOpen ? 'max-md:translate-x-0' : 'max-md:-translate-x-full'}`}>
        <a href="/" className="mb-9 flex items-center gap-3 px-1 text-[19px] font-bold tracking-tight text-ink"><Brand /> pulseworks<span className="-ml-3 text-brand">.</span></a>
        <div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">Workspace</div>
        <nav className="space-y-1">
          {paths.map((item) => <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${isActive ? 'bg-[#f0efff] text-brand' : 'text-slate-500 hover:bg-slate-50 hover:text-ink'}`}><span className="w-5 text-center text-lg leading-4">{item.icon}</span>{item.label}{item.to === '/updates' && unread > 0 && <span className="ml-auto rounded-full bg-brand px-2 py-0.5 text-[10px] text-white">{unread}</span>}</NavLink>)}
        </nav>
        {user.role === 'admin' && <><div className="mb-3 mt-8 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">Manage</div><NavLink to="/team" className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium ${isActive ? 'bg-[#f0efff] text-brand' : 'text-slate-500 hover:bg-slate-50 hover:text-ink'}`}><span className="w-5 text-center text-lg">♧</span>Team members</NavLink></>}
        <div className="mt-auto rounded-2xl bg-[#f7f6ff] p-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-lg shadow-sm">✦</span>
          <p className="mt-3 text-xs font-semibold text-ink">A clearer kind of teamwork</p>
          <p className="mt-1 text-[11px] leading-5 text-slate-500">One calm place to make good things happen.</p>
        </div>
        <NavLink to="/settings" className="mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-slate-500 hover:bg-slate-50"><span className="w-5 text-center text-lg">⚙</span>Settings</NavLink>
        <button onClick={logout} className="mt-1 flex items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600"><span className="w-5 text-center text-lg">↪</span>Sign out</button>
      </aside>
      {mobileOpen && <button aria-label="Close menu" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-30 bg-slate-900/30 md:hidden" />}
      <div className="min-h-screen md:pl-[250px]">
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-100 bg-white/90 px-9 backdrop-blur max-md:px-5">
          <div className="flex items-center gap-3">
            <button aria-label="Open menu" onClick={() => setMobileOpen(true)} className="hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-lg max-md:flex">☰</button>
            <div className="hidden items-center gap-2 text-xs text-slate-400 sm:flex"><span>Workspace</span><span>/</span><span className="font-medium capitalize text-slate-600">{location.pathname === '/' ? 'Overview' : location.pathname.slice(1).replace('-', ' ')}</span></div>
            <div className="flex items-center gap-2 text-xs text-slate-400 sm:hidden"><Brand small /><span className="font-semibold text-ink">pulseworks</span></div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-full bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-500"><span className={`h-1.5 w-1.5 rounded-full ${online ? 'bg-emerald-500' : 'bg-slate-300'}`} />{online ? 'Live updates on' : 'Reconnecting'}</div>
            <button onClick={() => { setUnread(0); navigate('/updates'); }} className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-100 text-lg text-slate-500 hover:bg-slate-50" aria-label="Notifications">♧{unread > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full border-2 border-white bg-rose-500" />}</button>
            <button onClick={() => navigate('/settings')} className="flex items-center gap-2.5 text-left">
              <Avatar name={user.name} size="h-9 w-9" />
              <span className="hidden text-left sm:block"><span className="block text-xs font-semibold text-ink">{user.name}</span><span className="block text-[10px] capitalize text-slate-400">{user.role}</span></span>
            </button>
          </div>
        </header>
        <main className="workspace-main mx-auto max-w-[1500px] px-9 py-8"><Outlet context={{ presence }} /></main>
      </div>
    </div>
  );
}

export function Avatar({ name = 'Teammate', size = 'h-9 w-9', className = '' }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const colors = ['bg-[#eeeaff] text-[#6156c9]', 'bg-[#e2f5ee] text-[#278160]', 'bg-[#fff0e3] text-[#bb6b29]', 'bg-[#e6f0ff] text-[#4277b8]'];
  const color = colors[(name.charCodeAt(0) || 0) % colors.length];
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${size} ${color} ${className}`}>{initials}</span>;
}

function Brand({ small = false }) {
  return <span className={`flex items-center justify-center rounded-xl bg-brand text-white ${small ? 'h-7 w-7 rounded-lg' : 'h-9 w-9'}`}><svg viewBox="0 0 24 24" fill="none" className={small ? 'h-4 w-4' : 'h-5 w-5'}><path d="M4 13.2 9.1 8l3.2 3.2L20 4.7M14.4 4.7H20v5.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M4 18.5h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity=".6"/></svg></span>;
}
