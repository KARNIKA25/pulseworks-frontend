import { useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import api, { getErrorMessage } from './api.js';
import { Avatar, useRefreshOnLive } from './components/Workspace.jsx';
import { Pill, TaskDetails, TaskEditor, Field } from './components/TaskModal.jsx';
import { useAuth, useToast } from './App.jsx';

const dateLabel = (date, options = { month: 'short', day: 'numeric' }) => date ? new Date(date).toLocaleDateString(undefined, options) : 'No date';
const dueLabel = (date) => {
  if (!date) return 'No due date';
  const parsed = new Date(date);
  const today = new Date();
  const diff = Math.ceil((new Date(parsed.toDateString()) - new Date(today.toDateString())) / 86400000);
  if (diff < 0) return `${Math.abs(diff)}d overdue`;
  if (diff === 0) return 'Due today';
  if (diff === 1) return 'Due tomorrow';
  return `Due ${dateLabel(date)}`;
};

function PageTitle({ eyebrow, title, description, children }) {
  return <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-[.17em] text-brand">{eyebrow}</p><h1 className="mt-1.5 text-[26px] font-semibold tracking-tight text-ink">{title}</h1>{description && <p className="mt-1.5 text-sm text-slate-500">{description}</p>}</div>{children}</div>;
}

function Loading({ label = 'Loading workspace…' }) {
  return <div className="flex items-center justify-center py-16 text-sm text-slate-400"><span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-violet-200 border-t-brand" />{label}</div>;
}

function FetchError({ message, onRetry }) {
  return <div className="rounded-2xl border border-rose-100 bg-white px-6 py-10 text-center"><p className="text-sm font-semibold text-rose-700">We couldn’t load this workspace data.</p><p className="mt-2 text-xs text-slate-500">{message}</p><button onClick={onRetry} className="mt-4 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Try again</button></div>;
}

function Empty({ title, text, action }) {
  return <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f0efff] text-xl text-brand">✳</span><h3 className="mt-4 text-sm font-semibold text-ink">{title}</h3><p className="mt-1 max-w-xs text-xs leading-5 text-slate-400">{text}</p>{action}</div>;
}

function TaskRow({ task, onClick }) {
  const overdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'completed';
  return <button onClick={onClick} className="group grid w-full grid-cols-[minmax(0,1.5fr)_minmax(110px,.75fr)_95px_104px] items-center gap-3 border-b border-slate-50 px-5 py-3.5 text-left last:border-0 hover:bg-slate-50/80 max-sm:grid-cols-[minmax(0,1fr)_92px]">
    <span className="flex min-w-0 items-center gap-3"><span className={`h-2 w-2 shrink-0 rounded-full ${task.status === 'completed' ? 'bg-emerald-400' : task.priority === 'high' ? 'bg-rose-400' : 'bg-brand'}`} /><span className="min-w-0"><span className="block truncate text-[13px] font-medium text-ink group-hover:text-brand">{task.title}</span><span className="mt-1 block truncate text-[10px] text-slate-400">{task.assignee?.name || 'Unassigned'}{task.attachment?.url ? ' · 📎 attachment' : ''}</span></span></span>
    <span className="max-sm:hidden"><Pill value={task.status} /></span>
    <span className="max-sm:hidden"><Pill value={task.priority} /></span>
    <span className={`text-right text-[11px] ${overdue ? 'font-semibold text-rose-600' : 'text-slate-400'}`}>{task.dueDate ? dateLabel(task.dueDate) : 'No due date'}</span>
  </button>;
}

function ActivityLine({ item }) {
  return <div className="flex gap-3 py-3"><Avatar name={item.actor?.name || 'PulseWorks'} size="h-8 w-8" /><div className="min-w-0 flex-1"><p className="text-xs leading-5 text-slate-600">{item.detail}</p><p className="mt-0.5 text-[10px] text-slate-400">{dateLabel(item.createdAt, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p></div></div>;
}

export function Dashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const [tasks, setTasks] = useState(null);
  const [activity, setActivity] = useState([]);
  const [users, setUsers] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [editor, setEditor] = useState(false);
  const [selected, setSelected] = useState(null);
  useRefreshOnLive(setVersion);

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/tasks'), api.get('/activity'), user.role === 'admin' ? api.get('/users') : Promise.resolve({ data: { users: [] } })])
      .then(([taskResponse, activityResponse, userResponse]) => {
        if (!active) return;
        setTasks(taskResponse.data.tasks);
        setActivity(activityResponse.data.activity.slice(0, 5));
        setUsers(userResponse.data.users);
        setLoadError('');
      })
      .catch((error) => { if (active) { setLoadError(getErrorMessage(error)); toast(getErrorMessage(error), true); } });
    return () => { active = false; };
  }, [version, user.role, toast]);

  const stats = useMemo(() => {
    const list = tasks || [];
    return [
      { label: user.role === 'admin' ? 'Workspace tasks' : 'Your tasks', value: list.length, icon: '▤', color: 'bg-[#f0efff] text-brand', note: 'Across this workspace' },
      { label: 'In progress', value: list.filter((task) => task.status === 'in-progress').length, icon: '◷', color: 'bg-blue-50 text-blue-600', note: 'Work in motion' },
      { label: 'Completed', value: list.filter((task) => task.status === 'completed').length, icon: '✓', color: 'bg-emerald-50 text-emerald-600', note: 'Nice work, team' },
      { label: 'Due soon', value: list.filter((task) => task.dueDate && new Date(task.dueDate) >= new Date() && new Date(task.dueDate) < new Date(Date.now() + 7 * 86400000) && task.status !== 'completed').length, icon: '◷', color: 'bg-orange-50 text-orange-600', note: 'In the next 7 days' },
    ];
  }, [tasks, user.role]);

  if (!tasks && !loadError) return <Loading />;
  if (loadError) return <div className="page-enter"><PageTitle eyebrow="Workspace overview" title="Welcome back" description="Your workspace data is temporarily unavailable." /><FetchError message={loadError} onRetry={() => setVersion((value) => value + 1)} /></div>;
  const completion = tasks.length ? Math.round(tasks.filter((task) => task.status === 'completed').length / tasks.length * 100) : 0;
  const firstName = user.name.split(' ')[0];
  return <div className="page-enter">
    <PageTitle eyebrow={new Date().toLocaleDateString(undefined, { weekday: 'long' })} title={`A good day to make progress, ${firstName}.`} description="Here’s a little snapshot of what your team is working on."><span className="rounded-full border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</span></PageTitle>
    <div className="mb-6 grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:gap-2">
      {stats.map((stat) => <div key={stat.label} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-[0_3px_15px_rgba(27,44,75,.025)] sm:p-5"><div className="flex items-start justify-between"><div><p className="text-[11px] font-medium text-slate-500">{stat.label}</p><p className="mt-2 text-2xl font-semibold tracking-tight text-ink">{stat.value}</p></div><span className={`flex h-9 w-9 items-center justify-center rounded-xl text-lg ${stat.color}`}>{stat.icon}</span></div><p className="mt-3 text-[10px] text-slate-400">{stat.note}</p></div>)}
    </div>
    <div className="grid grid-cols-[minmax(0,1.65fr)_minmax(260px,.85fr)] gap-5 max-xl:grid-cols-1">
      <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-semibold text-ink">Recent tasks</h2><p className="mt-1 text-[11px] text-slate-400">A quick look at the work moving forward</p></div><a href="/tasks" className="text-[11px] font-semibold text-brand hover:underline">View all →</a></div>
        {tasks.length ? <><div className="grid grid-cols-[minmax(0,1.5fr)_minmax(110px,.75fr)_95px_104px] gap-3 bg-slate-50/70 px-5 py-2.5 text-[9px] font-semibold uppercase tracking-wider text-slate-400 max-sm:grid-cols-[minmax(0,1fr)_92px]"><span>Task</span><span className="max-sm:hidden">Status</span><span className="max-sm:hidden">Priority</span><span className="text-right">Due date</span></div>{tasks.slice(0, 5).map((task) => <TaskRow key={task._id} task={task} onClick={() => setSelected(task)} />)}</> : <Empty title="Your task list starts here" text="Add a task to give your team a clear next step." action={<button onClick={() => setEditor(true)} className="mt-4 rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white">Create a task</button>} />}
      </section>
      <div className="space-y-5">
        <section className="rounded-2xl border border-slate-100 bg-white p-5"><div className="flex items-center justify-between"><div><h2 className="text-sm font-semibold text-ink">Team progress</h2><p className="mt-1 text-[11px] text-slate-400">A steady rhythm makes a difference</p></div><span className="text-lg text-brand">◌</span></div><div className="mt-6 flex items-end justify-between"><span className="text-3xl font-semibold tracking-tight text-ink">{completion}<span className="text-base text-slate-400">%</span></span><span className="text-[10px] text-slate-400">{tasks.filter((task) => task.status === 'completed').length} of {tasks.length} tasks complete</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${completion}%` }} /></div><div className="mt-5 grid grid-cols-3 gap-2 text-center"><div><div className="text-sm font-semibold text-ink">{tasks.filter((task) => task.status === 'pending').length}</div><div className="mt-1 text-[9px] text-slate-400">To do</div></div><div className="border-x border-slate-100"><div className="text-sm font-semibold text-ink">{tasks.filter((task) => task.status === 'in-progress').length}</div><div className="mt-1 text-[9px] text-slate-400">In progress</div></div><div><div className="text-sm font-semibold text-ink">{tasks.filter((task) => task.status === 'completed').length}</div><div className="mt-1 text-[9px] text-slate-400">Done</div></div></div></section>
        <section className="rounded-2xl border border-slate-100 bg-white p-5"><div className="mb-1 flex items-center justify-between"><h2 className="text-sm font-semibold text-ink">Workspace activity</h2><a href="/updates" className="text-[10px] font-semibold text-brand">See all</a></div>{activity.length ? activity.slice(0, 4).map((item) => <ActivityLine key={item._id} item={item} />) : <p className="py-7 text-center text-xs text-slate-400">The workspace is ready for its first update.</p>}</section>
        {user.role === 'admin' && users.length > 0 && <section className="rounded-2xl border border-slate-100 bg-white p-5"><h2 className="text-sm font-semibold text-ink">Your people <span className="ml-1 text-xs font-normal text-slate-400">{users.length}</span></h2><div className="mt-4 flex -space-x-2">{users.slice(0, 6).map((member) => <Avatar key={member._id} name={member.name} size="h-9 w-9" className="border-2 border-white" />)}{users.length > 6 && <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-slate-100 text-[10px] text-slate-500">+{users.length - 6}</span>}</div><a href="/team" className="mt-3 block text-[11px] font-semibold text-brand">Manage team →</a></section>}
      </div>
    </div>
    {editor && <TaskEditor users={users} onClose={() => setEditor(false)} onSaved={() => { setEditor(false); setVersion((value) => value + 1); }} />}
    {selected && <TaskDetails task={selected} users={users} onClose={() => setSelected(null)} onChanged={() => { setSelected(null); setVersion((value) => value + 1); }} />}
  </div>;
}

export function Tasks() {
  const { user } = useAuth();
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const [tasks, setTasks] = useState(null);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [searchValue, setSearchValue] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('updatedAt');
  const [selected, setSelected] = useState(null);
  const [editor, setEditor] = useState(null);
  const [loadError, setLoadError] = useState('');
  useRefreshOnLive(setVersion);
  useEffect(() => { const timer = setTimeout(() => setSearchValue(search), 250); return () => clearTimeout(timer); }, [search]);
  useEffect(() => {
    let active = true;
    const query = new URLSearchParams();
    if (status) query.set('status', status);
    if (searchValue.trim()) query.set('search', searchValue.trim());
    if (sort !== 'updatedAt') query.set('sort', sort);
    Promise.all([api.get(`/tasks?${query}`), user.role === 'admin' ? api.get('/users') : Promise.resolve({ data: { users: [] } })])
      .then(([taskResponse, userResponse]) => { if (active) { setTasks(taskResponse.data.tasks); setUsers(userResponse.data.users); setLoadError(''); } })
      .catch((error) => { if (active) { setLoadError(getErrorMessage(error)); toast(getErrorMessage(error), true); } });
    return () => { active = false; };
  }, [version, status, sort, searchValue, user.role, toast]);

  return <div className="page-enter">
    <PageTitle eyebrow="Keep the momentum" title="Tasks" description="Everything your team is moving forward, all in one place."><button onClick={() => setEditor({})} className="rounded-xl bg-brand px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#554dcc]">＋ New task</button></PageTitle>
    <div className="mb-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-100 bg-white p-3">
      <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl bg-slate-50 px-3 py-2"><span className="text-slate-400">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a task…" className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400" /></label>
      <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border border-slate-100 bg-white px-3 py-2.5 text-xs text-slate-600 outline-none"><option value="">All statuses</option><option value="pending">To do</option><option value="in-progress">In progress</option><option value="completed">Completed</option></select>
      <select value={sort} onChange={(event) => setSort(event.target.value)} className="rounded-xl border border-slate-100 bg-white px-3 py-2.5 text-xs text-slate-600 outline-none"><option value="updatedAt">Recently updated</option><option value="dueDate">Due date</option><option value="priority">Priority</option></select>
    </div>
    <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(110px,.75fr)_95px_104px] gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3 text-[9px] font-semibold uppercase tracking-wider text-slate-400 max-sm:grid-cols-[minmax(0,1fr)_92px]"><span>Task</span><span className="max-sm:hidden">Status</span><span className="max-sm:hidden">Priority</span><span className="text-right">Due date</span></div>
      {loadError ? <div className="p-5"><FetchError message={loadError} onRetry={() => setVersion((value) => value + 1)} /></div> : !tasks ? <Loading /> : tasks.length ? tasks.map((task) => <TaskRow key={task._id} task={task} onClick={() => setSelected(task)} />) : <Empty title="No matching tasks" text={search || status ? 'Try adjusting your search or filters.' : 'Create the first task to get the work moving.'} action={!search && !status && <button onClick={() => setEditor({})} className="mt-4 rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white">Create a task</button>} />}
    </section>
    {editor && <TaskEditor task={editor._id ? editor : null} users={users} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); setVersion((value) => value + 1); }} />}
    {selected && <TaskDetails task={selected} users={users} onClose={() => setSelected(null)} onChanged={() => { setSelected(null); setVersion((value) => value + 1); }} />}
  </div>;
}

export function Team() {
  const { user } = useAuth();
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const [users, setUsers] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loadError, setLoadError] = useState('');
  useRefreshOnLive(setVersion);
  useEffect(() => {
    if (user.role !== 'admin') { setUsers([user]); return; }
    api.get('/users').then(({ data }) => { setUsers(data.users); setLoadError(''); }).catch((error) => { setUsers([]); setLoadError(getErrorMessage(error)); toast(getErrorMessage(error), true); });
  }, [version, user, toast]);

  async function update(member, change) {
    try {
      const { data } = await api.patch(`/users/${member._id}`, change);
      setUsers((current) => current.map((item) => item._id === member._id ? data.user : item));
      toast('Team access updated.');
    } catch (error) {
      toast(getErrorMessage(error), true);
    }
  }

  return <div className="page-enter">
    <PageTitle eyebrow="Better together" title={user.role === 'admin' ? 'Your team' : 'Your profile'} description={user.role === 'admin' ? 'Meet the people making things happen.' : 'Your PulseWorks workspace profile.'}>{user.role === 'admin' && <span className="rounded-full bg-violet-50 px-3 py-2 text-[11px] font-medium text-brand">{users?.length || 0} teammates</span>}</PageTitle>
    {loadError ? <FetchError message={loadError} onRetry={() => setVersion((value) => value + 1)} /> : !users ? <Loading /> : user.role !== 'admin' ? <div className="max-w-xl rounded-2xl border border-slate-100 bg-white p-6"><div className="flex items-center gap-4"><Avatar name={user.name} size="h-14 w-14" /><div><h2 className="font-semibold text-ink">{user.name}</h2><p className="mt-1 text-xs text-slate-400">{user.email}</p><Pill value={user.role} /></div></div></div> : <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
      <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_100px_110px_170px] gap-4 border-b border-slate-100 bg-slate-50/70 px-5 py-3 text-[9px] font-semibold uppercase tracking-wider text-slate-400 max-lg:grid-cols-[minmax(0,1fr)_90px_110px]"><span>Member</span><span className="max-md:hidden">Email</span><span>Role</span><span>Status</span><span className="max-lg:hidden">Workspace access</span></div>
      {users.map((member) => <div key={member._id} className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_100px_110px_170px] items-center gap-4 border-b border-slate-50 px-5 py-4 last:border-0 max-lg:grid-cols-[minmax(0,1fr)_90px_110px]">
        <button onClick={() => setSelected(member)} className="flex min-w-0 items-center gap-3 text-left"><Avatar name={member.name} /><span className="min-w-0"><span className="block truncate text-xs font-semibold text-ink">{member.name} {member._id === user._id && <span className="font-normal text-slate-400">(you)</span>}</span><span className="mt-1 block truncate text-[10px] text-slate-400 md:hidden">{member.email}</span></span></button>
        <span className="truncate text-xs text-slate-500 max-md:hidden">{member.email}</span>
        <select disabled={member._id === user._id} value={member.role} onChange={(event) => update(member, { role: event.target.value })} className="rounded-lg border border-slate-100 bg-white px-2 py-2 text-[11px] capitalize text-slate-600 outline-none focus:border-brand"><option value="member">Member</option><option value="admin">Admin</option></select>
        <span className={`w-fit rounded-full px-2.5 py-1 text-[10px] font-medium ${member.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>{member.active ? 'Active' : 'Inactive'}</span>
        <button disabled={member._id === user._id} onClick={() => update(member, { active: !member.active })} className={`text-left text-[11px] font-semibold max-lg:hidden ${member.active ? 'text-rose-500 hover:text-rose-700' : 'text-brand hover:underline'}`}>{member.active ? 'Deactivate access' : 'Reactivate access'}</button>
      </div>)}
      {!users.length && <Empty title="Your team starts here" text="When teammates register, they’ll show up here." />}
    </section>}
    {selected && <MemberDetails member={selected} onClose={() => setSelected(null)} />}
  </div>;
}

function MemberDetails({ member, onClose }) {
  const [tasks, setTasks] = useState(null);
  useEffect(() => { api.get(`/users/${member._id}`).then(({ data }) => setTasks(data.tasks)).catch(() => setTasks([])); }, [member._id]);
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className="w-full max-w-[500px] rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-center gap-4"><Avatar name={member.name} size="h-12 w-12" /><div><h2 className="font-semibold text-ink">{member.name}</h2><p className="mt-1 text-xs text-slate-400">{member.email}</p></div><button onClick={onClose} className="ml-auto text-xl text-slate-400">×</button></div><h3 className="mb-2 mt-7 text-xs font-semibold uppercase tracking-wider text-slate-400">Assigned tasks</h3>{tasks === null ? <Loading /> : tasks.length ? tasks.map((task) => <div key={task._id} className="flex items-center justify-between border-t border-slate-100 py-3"><span className="truncate pr-3 text-xs text-ink">{task.title}</span><Pill value={task.status} /></div>) : <p className="py-5 text-xs text-slate-400">No tasks assigned just yet.</p>}</div></div>;
}

export function Chat() {
  const { user } = useAuth();
  const { presence = {} } = useOutletContext() || {};
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState('');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [directoryError, setDirectoryError] = useState('');
  const [directoryVersion, setDirectoryVersion] = useState(0);
  const bottom = useRef(null);
  useRefreshOnLive(setVersion);

  useEffect(() => {
    api.get('/directory').then(({ data }) => {
      setUsers(data.users.filter((member) => member._id !== user._id));
      if (!selected) setSelected(data.users.find((member) => member._id !== user._id)?._id || '');
    }).catch((error) => { setDirectoryError(getErrorMessage(error)); toast(getErrorMessage(error), true); });
  }, [user._id, directoryVersion, toast]);
  useEffect(() => {
    if (!selected) return;
    api.get(`/messages/${selected}`).then(({ data }) => setMessages(data.messages)).catch((error) => toast(getErrorMessage(error), true));
  }, [selected, version, toast]);
  useEffect(() => bottom.current?.scrollIntoView({ behavior: 'smooth' }), [messages]);

  async function send(event) {
    event.preventDefault();
    if (!text.trim() || !selected || busy) return;
    setBusy(true);
    try {
      const { data } = await api.post('/messages', { recipient: selected, body: text.trim() });
      setMessages((current) => current.some((message) => message._id === data.message._id) ? current : [...current, data.message]);
      setText('');
    } catch (error) {
      toast(getErrorMessage(error), true);
    } finally {
      setBusy(false);
    }
  }

  const activeContact = users.find((member) => member._id === selected);
  return <div className="page-enter">
    <PageTitle eyebrow="Say hello" title="Messages" description="A little conversation can go a long way." />
    <div className="grid h-[min(650px,calc(100vh-235px))] min-h-[440px] grid-cols-[260px_minmax(0,1fr)] overflow-hidden rounded-2xl border border-slate-100 bg-white max-sm:grid-cols-[82px_minmax(0,1fr)]">
      <aside className="border-r border-slate-100">
        <div className="border-b border-slate-100 px-4 py-4 max-sm:px-2"><h2 className="text-xs font-semibold text-ink max-sm:text-center">Teammates</h2><p className="mt-1 text-[10px] text-slate-400 max-sm:hidden">Private conversations</p></div>
        <div className="scrollbar-thin overflow-y-auto p-2">{users.map((member) => <button key={member._id} onClick={() => setSelected(member._id)} className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left ${selected === member._id ? 'bg-[#f3f2ff]' : 'hover:bg-slate-50'} max-sm:justify-center max-sm:px-1`}><span className="relative"><Avatar name={member.name} /><i className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white ${presence[member._id] ? 'bg-emerald-500' : 'bg-slate-300'}`} /></span><span className="min-w-0 max-sm:hidden"><span className="block truncate text-xs font-medium text-ink">{member.name}</span><span className="mt-1 block text-[10px] text-slate-400">{presence[member._id] ? 'Online now' : member.active ? 'Workspace member' : 'Offline'}</span></span></button>)}</div>
      </aside>
      <section className="flex min-w-0 flex-col">
        {directoryError ? <div className="m-auto max-w-xs p-6"><FetchError message={directoryError} onRetry={() => { setDirectoryError(''); setDirectoryVersion((value) => value + 1); }} /></div> : activeContact ? <>
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3"><Avatar name={activeContact.name} /><div><p className="text-xs font-semibold text-ink">{activeContact.name}</p><p className="mt-0.5 text-[10px] text-slate-400">{presence[activeContact._id] ? 'Online now' : 'Direct message'}</p></div></div>
          <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto bg-[#fcfcfe] p-5">{messages.length ? messages.map((message) => { const mine = message.sender?._id === user._id; return <div key={message._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 ${mine ? 'rounded-br-md bg-brand text-white' : 'rounded-bl-md border border-slate-100 bg-white text-slate-600'}`}><p className="whitespace-pre-wrap text-xs leading-5">{message.body}</p><p className={`mt-1 text-right text-[9px] ${mine ? 'text-violet-200' : 'text-slate-400'}`}>{new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</p></div></div>; }) : <div className="flex h-full flex-col items-center justify-center text-center"><span className="text-2xl text-violet-300">✉</span><p className="mt-3 text-xs font-medium text-slate-500">Start a conversation</p><p className="mt-1 text-[10px] text-slate-400">Send a note to {activeContact.name.split(' ')[0]}.</p></div>}<div ref={bottom} /></div>
          <form onSubmit={send} className="flex items-center gap-2 border-t border-slate-100 p-3"><input value={text} onChange={(event) => setText(event.target.value)} maxLength={2000} placeholder={`Message ${activeContact.name.split(' ')[0]}…`} className="min-w-0 flex-1 rounded-xl bg-slate-50 px-4 py-3 text-xs outline-none focus:ring-2 focus:ring-violet-100" /><button disabled={!text.trim() || busy} className="rounded-xl bg-brand px-4 py-3 text-xs font-semibold text-white hover:bg-[#554dcc]">{busy ? '…' : 'Send'}</button></form>
        </> : <div className="flex flex-1 flex-col items-center justify-center px-6 text-center"><span className="text-3xl text-violet-300">◌</span><p className="mt-3 text-sm font-semibold text-ink">Your team conversations live here</p><p className="mt-1 max-w-xs text-xs leading-5 text-slate-400">{users.length ? 'Choose a teammate on the left to get started.' : 'When teammates join your workspace, you can message them here.'}</p></div>}
      </section>
    </div>
  </div>;
}

export function Updates() {
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const [notifications, setNotifications] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loadError, setLoadError] = useState('');
  useRefreshOnLive(setVersion);
  useEffect(() => {
    Promise.all([api.get('/notifications'), api.get('/activity')]).then(([notificationResponse, activityResponse]) => {
      setNotifications(notificationResponse.data.notifications);
      setActivity(activityResponse.data.activity);
      setLoadError('');
    }).catch((error) => { setLoadError(getErrorMessage(error)); toast(getErrorMessage(error), true); });
  }, [version, toast]);

  async function markAllRead() {
    try {
      await api.patch('/notifications/read');
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
    } catch (error) {
      toast(getErrorMessage(error), true);
    }
  }

  return <div className="page-enter">
    <PageTitle eyebrow="The little things that move work forward" title="Activity & alerts" description="Catch up on the latest happenings in your workspace.">{notifications?.some((item) => !item.readAt) && <button onClick={markAllRead} className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">Mark all as read</button>}</PageTitle>
    {loadError ? <FetchError message={loadError} onRetry={() => setVersion((value) => value + 1)} /> : <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-5 max-lg:grid-cols-1">
      <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white"><div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-ink">Notifications</h2><p className="mt-1 text-[11px] text-slate-400">Task assignments and updates for you</p></div>{!notifications ? <Loading /> : notifications.length ? notifications.map((item) => <div key={item._id} className={`flex gap-3 border-b border-slate-50 px-5 py-4 last:border-0 ${!item.readAt ? 'bg-violet-50/40' : ''}`}><span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#f0efff] text-sm text-brand">♧</span><div className="min-w-0 flex-1"><p className="text-xs leading-5 text-slate-600">{item.text}</p>{item.task?.title && <p className="mt-1 truncate text-[10px] font-medium text-brand">{item.task.title}</p>}<p className="mt-1 text-[10px] text-slate-400">{dateLabel(item.createdAt, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p></div>{!item.readAt && <span className="mt-2 h-2 w-2 rounded-full bg-brand" />}</div>) : <Empty title="All caught up" text="New task updates and assignments will appear here." />}</section>
      <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white"><div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-ink">Workspace activity</h2><p className="mt-1 text-[11px] text-slate-400">A shared timeline of what’s happening</p></div>{!notifications ? <Loading /> : activity.length ? <div className="divide-y divide-slate-50 px-5">{activity.map((item) => <ActivityLine key={item._id} item={item} />)}</div> : <Empty title="A fresh start" text="When your team gets going, you’ll find a timeline of updates here." />}</section>
    </div>}
  </div>;
}

export function Settings() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.patch('/auth/me', { name });
      setUser(data.user);
      toast('Your profile has been updated.');
    } catch (error) {
      toast(getErrorMessage(error), true);
    } finally {
      setBusy(false);
    }
  }
  return <div className="page-enter">
    <PageTitle eyebrow="Make yourself at home" title="Settings" description="Manage your profile and workspace preferences." />
    <div className="max-w-2xl space-y-5">
      <section className="rounded-2xl border border-slate-100 bg-white p-6"><div className="flex items-center gap-3 border-b border-slate-100 pb-5"><Avatar name={user.name} size="h-12 w-12" /><div><h2 className="text-sm font-semibold text-ink">Your profile</h2><p className="mt-1 text-[11px] text-slate-400">The details your teammates see</p></div></div>
        <form onSubmit={save} className="mt-5 space-y-4"><Field label="Full name"><input required minLength={2} maxLength={70} value={name} onChange={(event) => setName(event.target.value)} className="field" /></Field><Field label="Email address"><input disabled value={user.email} className="field bg-slate-50 text-slate-400" /></Field><Field label="Workspace role"><input disabled value={user.role === 'admin' ? 'Administrator' : 'Member'} className="field bg-slate-50 capitalize text-slate-400" /></Field><button disabled={busy || name.trim() === user.name} className="rounded-xl bg-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#554dcc]">{busy ? 'Saving…' : 'Save changes'}</button></form>
      </section>
      <section className="rounded-2xl border border-slate-100 bg-white p-6"><h2 className="text-sm font-semibold text-ink">About PulseWorks</h2><p className="mt-2 text-xs leading-6 text-slate-500">A secure place for your team’s tasks, conversations, files, and progress. Your workspace administrator manages member access.</p><div className="mt-4 flex items-center gap-2 text-[10px] text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Your session is protected with a secure HttpOnly cookie.</div></section>
    </div>
  </div>;
}
