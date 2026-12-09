import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api.js';
import { useAuth, useToast } from '../App.jsx';
import { Avatar } from './Workspace.jsx';

const priorities = ['low', 'medium', 'high'];
const statuses = ['pending', 'in-progress', 'completed'];
const formatDate = (date) => date ? new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'No due date';

export function TaskEditor({ task, users, onClose, onSaved }) {
  const { user } = useAuth();
  const toast = useToast();
  const [values, setValues] = useState({
    title: task?.title || '',
    description: task?.description || '',
    priority: task?.priority || 'medium',
    status: task?.status || 'pending',
    dueDate: task?.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : '',
    assignee: task?.assignee?._id || '',
  });
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const payload = { ...values, dueDate: values.dueDate || null, assignee: values.assignee || null };
      if (user.role !== 'admin') delete payload.assignee;
      const { data } = task
        ? await api.patch(`/tasks/${task._id}`, payload)
        : await api.post('/tasks', payload);
      toast(task ? 'Task updated.' : 'Task created.');
      onSaved(data.task);
    } catch (error) {
      toast(getErrorMessage(error), true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Overlay onClose={onClose}>
      <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
        <div><p className="text-[11px] font-semibold uppercase tracking-[.15em] text-brand">{task ? 'Task details' : 'New task'}</p><h2 className="mt-1 text-xl font-semibold text-ink">{task ? 'Keep the work moving' : 'Make it happen'}</h2></div>
        <CloseButton onClick={onClose} />
      </div>
      <form onSubmit={submit} className="max-h-[calc(90vh-85px)] space-y-4 overflow-y-auto px-6 py-5">
        <Field label="Task title"><input required maxLength={140} value={values.title} onChange={(event) => setValues({ ...values, title: event.target.value })} placeholder="What needs to get done?" className="field" /></Field>
        <Field label="Description"><textarea maxLength={6000} rows="4" value={values.description} onChange={(event) => setValues({ ...values, description: event.target.value })} placeholder="Add a few helpful details…" className="field resize-y" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Priority"><select value={values.priority} onChange={(event) => setValues({ ...values, priority: event.target.value })} className="field capitalize">{priorities.map((value) => <option key={value} value={value}>{value}</option>)}</select></Field>
          <Field label="Status"><select value={values.status} onChange={(event) => setValues({ ...values, status: event.target.value })} className="field">{statuses.map((value) => <option key={value} value={value}>{value.replace('-', ' ')}</option>)}</select></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Due date"><input type="date" value={values.dueDate} onChange={(event) => setValues({ ...values, dueDate: event.target.value })} className="field" /></Field>
          {user.role === 'admin' && <Field label="Assign to"><select value={values.assignee} onChange={(event) => setValues({ ...values, assignee: event.target.value })} className="field"><option value="">Unassigned</option>{users.filter((member) => member.active).map((member) => <option key={member._id} value={member._id}>{member.name}</option>)}</select></Field>}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-500 hover:bg-slate-50">Cancel</button>
          <button disabled={busy} className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#554dcc]">{busy ? 'Saving…' : task ? 'Save changes' : 'Create task'}</button>
        </div>
      </form>
    </Overlay>
  );
}

export function TaskDetails({ task, users, onClose, onChanged }) {
  const { user } = useAuth();
  const toast = useToast();
  const [current, setCurrent] = useState(task);
  const [editing, setEditing] = useState(false);
  const [summary, setSummary] = useState(task.summary || '');
  const [busy, setBusy] = useState(false);
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    api.get(`/tasks/${task._id}`).then(({ data }) => { setCurrent(data.task); setSummary(data.task.summary || ''); }).catch((error) => toast(getErrorMessage(error), true));
  }, [task._id, refresh, toast]);

  async function summarize() {
    setSummaryBusy(true);
    try {
      const { data } = await api.post(`/tasks/${current._id}/summary`);
      setSummary(data.summary);
    } catch (error) {
      toast(getErrorMessage(error), true);
    } finally {
      setSummaryBusy(false);
    }
  }

  async function uploadFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    setBusy(true);
    try {
      const { data } = await api.post(`/tasks/${current._id}/attachment`, formData);
      setCurrent(data.task);
      onChanged(data.task);
      toast('Attachment uploaded.');
    } catch (error) {
      toast(getErrorMessage(error), true);
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  }

  async function deleteTask() {
    if (!window.confirm('Delete this task? This cannot be undone.')) return;
    try {
      await api.delete(`/tasks/${current._id}`);
      toast('Task deleted.');
      onChanged(null);
    } catch (error) {
      toast(getErrorMessage(error), true);
    }
  }

  if (editing) return <TaskEditor task={current} users={users} onClose={() => setEditing(false)} onSaved={(updated) => { setCurrent(updated); setEditing(false); onChanged(updated); }} />;
  const due = current.dueDate ? new Date(current.dueDate) : null;
  const overdue = due && due < new Date() && current.status !== 'completed';
  return (
    <Overlay onClose={onClose}>
      <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
        <div><p className="text-[11px] font-semibold uppercase tracking-[.15em] text-brand">Task overview</p><h2 className="mt-1 max-w-[500px] text-xl font-semibold text-ink">{current.title}</h2></div>
        <CloseButton onClick={onClose} />
      </div>
      <div className="max-h-[calc(90vh-85px)] space-y-5 overflow-y-auto px-6 py-5">
        <div className="flex flex-wrap gap-2"><Pill value={current.status} /><Pill value={current.priority} /><span className={`rounded-full px-3 py-1 text-[11px] ${overdue ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-500'}`}>{due ? `Due ${formatDate(due)}` : 'No due date'}</span></div>
        <div><h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Description</h3><p className="whitespace-pre-wrap text-sm leading-6 text-slate-600">{current.description || 'No description has been added.'}</p></div>
        <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
          <div className="flex items-center gap-3"><Avatar name={current.assignee?.name || 'Unassigned'} /><div><p className="text-xs font-medium text-ink">{current.assignee?.name || 'Unassigned'}</p><p className="mt-0.5 text-[10px] text-slate-400">Assignee</p></div></div>
          <span className="text-right text-[10px] leading-5 text-slate-400">Created by<br /><strong className="font-medium text-slate-600">{current.createdBy?.name || 'Workspace member'}</strong></span>
        </div>
        {current.attachment?.url && <a href={current.attachment.url} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm hover:border-violet-200"><span><span className="mr-2">↗</span>{current.attachment.name}</span><span className="text-[11px] text-brand">Open file</span></a>}
        {summary && <div className="rounded-2xl border border-violet-100 bg-[#f7f6ff] p-4"><p className="mb-2 flex items-center gap-2 text-xs font-semibold text-brand"><span>✦</span>AI task summary</p><p className="text-sm leading-6 text-slate-600">{summary}</p></div>}
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          <button disabled={summaryBusy} onClick={summarize} className="rounded-xl bg-[#f0efff] px-3.5 py-2.5 text-xs font-semibold text-brand hover:bg-violet-100">{summaryBusy ? 'Thinking…' : '✦  Generate AI summary'}</button>
          <label className={`cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 ${busy ? 'opacity-50' : ''}`}>{busy ? 'Uploading…' : '＋  Add attachment'}<input type="file" accept=".pdf,.png,.jpg,.jpeg,.txt,application/pdf,image/png,image/jpeg,text/plain" disabled={busy} onChange={uploadFile} className="hidden" /></label>
          <button onClick={() => setEditing(true)} className="ml-auto rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">Edit task</button>
          {user.role === 'admin' && <button onClick={deleteTask} className="rounded-xl border border-rose-100 px-3.5 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50">Delete</button>}
        </div>
        <p className="text-[10px] text-slate-400">Uploads accept PDF, PNG, JPG, and TXT files up to 5 MB.</p>
      </div>
    </Overlay>
  );
}

export function Overlay({ children, onClose }) {
  useEffect(() => {
    const closeOnEscape = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[2px]" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div role="dialog" aria-modal="true" className="w-full max-w-[610px] overflow-hidden rounded-2xl bg-white shadow-2xl">{children}</div></div>;
}

export function Field({ label, children }) {
  return <label className="block text-xs font-semibold text-slate-600">{label}<span className="mt-2 block">{children}</span></label>;
}

export function Pill({ value }) {
  const styles = {
    completed: 'bg-emerald-50 text-emerald-700',
    'in-progress': 'bg-blue-50 text-blue-700',
    pending: 'bg-amber-50 text-amber-700',
    high: 'bg-rose-50 text-rose-600',
    medium: 'bg-orange-50 text-orange-700',
    low: 'bg-slate-100 text-slate-500',
  };
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${styles[value] || 'bg-slate-100 text-slate-500'}`}>{value?.replace('-', ' ') || '—'}</span>;
}

export function CloseButton({ onClick }) {
  return <button aria-label="Close dialog" onClick={onClick} className="flex h-8 w-8 items-center justify-center rounded-full text-lg text-slate-400 hover:bg-slate-100">×</button>;
}
