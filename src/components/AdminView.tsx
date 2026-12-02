import React, { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Bot, CheckCircle2, CircleAlert, Cpu, Database, Gauge, KeyRound, LayoutDashboard, RefreshCw, ShieldCheck, Users, Workflow, Sliders } from 'lucide-react';
import { ScreenType, SystemHealth, UserProfile } from '../types';
import { supabase } from '../lib/supabase';

interface AdminViewProps {
  onNavigate: (screen: ScreenType) => void;
  systemHealth: SystemHealth;
  currentUser: UserProfile;
}
type LiveUser = { id: string; name: string; email: string; role: string; plan: string; joined_at: string; last_seen_at: string | null; is_active: boolean };
type LiveMetrics = { total_users: number; active_users: number; users: LiveUser[] };
type Tab = 'overview' | 'users' | 'logs' | 'interface';
type AdminEvent = { id: number; actor_id: string | null; action: string; details: Record<string, unknown>; created_at: string };
const count = (value: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value || 0);
const date = (value?: string | null) => value ? new Date(value).toLocaleString() : '—';

export const AdminView: React.FC<AdminViewProps> = ({ onNavigate, systemHealth, currentUser }) => {
  const [tab, setTab] = useState<Tab>('overview');
  const [metrics, setMetrics] = useState<LiveMetrics>({ total_users: 0, active_users: 0, users: [] });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState('');
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [activityError, setActivityError] = useState('');
  const [activityLoading, setActivityLoading] = useState(false);
  const [menuButtonSize, setMenuButtonSize] = useState(() => Number(localStorage.getItem('sayai:menu-button-size')) || 26);
  const [menuIconSize, setMenuIconSize] = useState(() => Number(localStorage.getItem('sayai:menu-icon-size')) || 10);
  const [menuLeft, setMenuLeft] = useState(() => Number(localStorage.getItem('sayai:menu-left')) || 16);
  const [menuTop, setMenuTop] = useState(() => Number(localStorage.getItem('sayai:menu-top')) || 16);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--sayai-menu-button-size', menuButtonSize + 'px');
    root.style.setProperty('--sayai-menu-icon-size', menuIconSize + 'px');
    root.style.setProperty('--sayai-menu-left', menuLeft + 'px');
    root.style.setProperty('--sayai-menu-top', menuTop + 'px');
    localStorage.setItem('sayai:menu-button-size', String(menuButtonSize));
    localStorage.setItem('sayai:menu-icon-size', String(menuIconSize));
    localStorage.setItem('sayai:menu-left', String(menuLeft));
    localStorage.setItem('sayai:menu-top', String(menuTop));
  }, [menuButtonSize, menuIconSize, menuLeft, menuTop]);

  const loadMetrics = async () => {
    if (!supabase || currentUser.role !== 'admin') return;
    setLoading(true);
    const { data, error: requestError } = await supabase.rpc('say_ai_admin_user_metrics');
    if (requestError) setError(requestError.message || 'Live account metrics are not available.');
    else {
      setError('');
      setMetrics({ total_users: Number(data?.total_users || 0), active_users: Number(data?.active_users || 0), users: Array.isArray(data?.users) ? data.users : [] });
      setLastUpdated(new Date().toLocaleTimeString());
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!supabase || currentUser.role !== 'admin') return;
    let alive = true;
    const run = async () => {
      const { data, error: requestError } = await supabase.rpc('say_ai_admin_user_metrics');
      if (!alive) return;
      if (requestError) setError(requestError.message || 'Live account metrics are not available.');
      else {
        setError('');
        setMetrics({ total_users: Number(data?.total_users || 0), active_users: Number(data?.active_users || 0), users: Array.isArray(data?.users) ? data.users : [] });
        setLastUpdated(new Date().toLocaleTimeString());
      }
      setLoading(false);
    };
    void run();
    const timer = window.setInterval(() => { void run(); }, 30000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [currentUser.role]);

  const loadActivity = async () => {
    if (!supabase || currentUser.role !== 'admin') return;
    setActivityLoading(true);
    const { data, error: requestError } = await supabase.rpc('say_ai_admin_activity');
    if (requestError) setActivityError(requestError.message || 'Could not load admin activity.');
    else {
      setActivityError('');
      setEvents(Array.isArray(data?.items) ? data.items : []);
    }
    setActivityLoading(false);
  };

  useEffect(() => {
    if (tab !== 'logs') return;
    void loadActivity();
  }, [tab, currentUser.role]);

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={16}/> },
    { id: 'users', label: 'Users', icon: <Users size={16}/> },
    { id: 'logs', label: 'Activity', icon: <Activity size={16}/> },
    { id: 'interface', label: 'Interface', icon: <Sliders size={16}/> }
  ];
  const statCards = [
    { label: 'Total accounts', value: count(metrics.total_users), note: 'Registered profiles', icon: <Users size={18}/>, status: 'neutral' },
    { label: 'Active now', value: count(metrics.active_users), note: 'Seen in the last 5 minutes', icon: <Activity size={18}/>, status: 'good' },
    { label: 'Edge latency', value: systemHealth.latencyMs + ' ms', note: 'Latest app health reading', icon: <Gauge size={18}/>, status: 'neutral' },
    { label: 'Configured APIs', value: count(systemHealth.activeApis), note: 'Reported by backend', icon: <Workflow size={18}/>, status: 'neutral' }
  ];

  return (
    <div className="sayai-admin min-h-full w-full max-w-7xl mx-auto px-3 py-5 sm:px-6 sm:py-8 space-y-6">
      <section className="admin-hero rounded-[26px] p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <div className="admin-mark"><ShieldCheck size={25}/></div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-[10px] tracking-[.2em] uppercase admin-muted font-bold">SAY AI Control Center</span>
                <span className="admin-pill">Private Admin</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Admin Dashboard</h1>
              <p className="admin-muted text-sm mt-1">Manage your platform, users and AI services from one place.</p>
              <p className="text-xs admin-muted mt-3">Signed in as <span className="admin-strong">{currentUser.email || currentUser.name}</span></p>
            </div>
          </div>
          <button onClick={() => void loadMetrics()} className="admin-secondary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"><RefreshCw size={15}/> Refresh data</button>
        </div>
      </section>

      <nav className="admin-tabs flex items-center gap-1 p-1.5 rounded-2xl overflow-x-auto" aria-label="Admin sections">
        {tabs.map(item => <button key={item.id} onClick={() => setTab(item.id)} className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${tab === item.id ? 'is-active' : ''}`}>{item.icon}{item.label}{item.id === 'users' ? <span className="admin-count">{count(metrics.total_users)}</span> : null}</button>)}
      </nav>

      {tab === 'overview' && <>
        <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {statCards.map(item => <article key={item.label} className="admin-stat rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between"><span className="admin-muted text-xs font-medium">{item.label}</span><span className="admin-stat-icon">{item.icon}</span></div>
            <div className="text-2xl sm:text-3xl font-bold tracking-tight mt-3 tabular-nums">{item.value}</div>
            <p className="admin-muted text-[11px] mt-1">{item.note}</p>
          </article>)}
        </section>

        <section className="grid lg:grid-cols-[1.25fr_.75fr] gap-4">
          <article className="admin-panel rounded-2xl p-5">
            <div className="flex items-center justify-between gap-3 mb-4"><div><h2 className="font-bold text-base">System health</h2><p className="admin-muted text-xs mt-1">Current status reported by the app</p></div><span className="admin-pill inline-flex items-center gap-1.5"><span className="admin-dot"/> Live status</span></div>
            {[
              ['Backend service', systemHealth.backend],
              ['Cloudflare edge', systemHealth.edge],
              ['Database connection', systemHealth.database]
            ].map(([label, ok]) => <div key={String(label)} className="admin-health-row flex items-center justify-between py-3 border-t"><span className="text-sm">{label}</span><span className={`inline-flex items-center gap-2 text-xs font-semibold ${ok ? 'admin-ok' : 'admin-warning'}`}>{ok ? <CheckCircle2 size={15}/> : <CircleAlert size={15}/ >}{ok ? 'Reported healthy' : 'Needs attention'}</span></div>)}
            <p className="admin-muted text-[11px] mt-3">Uptime: {systemHealth.uptime} · Environment: {systemHealth.environment}</p>
          </article>
          <article className="admin-panel rounded-2xl p-5">
            <h2 className="font-bold text-base">Admin shortcuts</h2><p className="admin-muted text-xs mt-1 mb-4">Open platform configuration areas.</p>
            <button onClick={() => onNavigate('api')} className="admin-action w-full flex items-center gap-3 rounded-xl p-3 text-left mb-2"><span className="admin-action-icon"><Bot size={18}/></span><span className="flex-1"><b className="block text-sm">AI Brain & API settings</b><small className="admin-muted">Chat, image and video providers</small></span><ArrowUpRight size={16}/></button>
            <button onClick={() => onNavigate('settings')} className="admin-action w-full flex items-center gap-3 rounded-xl p-3 text-left"><span className="admin-action-icon"><KeyRound size={18}/></span><span className="flex-1"><b className="block text-sm">Account settings</b><small className="admin-muted">Profile and preferences</small></span><ArrowUpRight size={16}/></button>
          </article>
        </section>
        <div className="admin-muted text-[11px] px-1">{loading ? 'Updating live metrics…' : lastUpdated ? 'Metrics last updated at ' + lastUpdated : 'Metrics have not loaded yet.'}</div>
        {error && <div className="admin-alert rounded-xl p-3 text-sm"><CircleAlert size={16} className="inline mr-2"/>{error}</div>}
      </>}

      {tab === 'interface' && <section className="admin-panel rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="font-bold text-base">Chat menu button controls</h2>
          <p className="admin-muted text-xs mt-1">Change the ☰ circle size, icon size and its position. Changes save automatically and apply to the chat screen.</p>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between text-sm"><label htmlFor="menu-circle-size">Circle size</label><b>{menuButtonSize}px</b></div>
          <input id="menu-circle-size" type="range" min="1" max="90" value={menuButtonSize} onChange={e=>setMenuButtonSize(Number(e.target.value))} className="w-full accent-indigo-500"/>
          <div className="flex justify-between text-[10px] admin-muted"><span>1px</span><span>90px</span></div>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between text-sm"><label htmlFor="menu-icon-size">☰ icon size</label><b>{menuIconSize}px</b></div>
          <input id="menu-icon-size" type="range" min="1" max="90" value={menuIconSize} onChange={e=>setMenuIconSize(Number(e.target.value))} className="w-full accent-indigo-500"/>
          <div className="flex justify-between text-[10px] admin-muted"><span>1px</span><span>90px</span></div>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between text-sm"><label htmlFor="menu-left">Horizontal position (left)</label><b>{menuLeft}px</b></div>
          <input id="menu-left" type="range" min="1" max="90" value={menuLeft} onChange={e=>setMenuLeft(Number(e.target.value))} className="w-full accent-indigo-500"/>
          <div className="flex justify-between text-[10px] admin-muted"><span>1px</span><span>90px</span></div>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between text-sm"><label htmlFor="menu-top">Vertical position (top)</label><b>{menuTop}px</b></div>
          <input id="menu-top" type="range" min="1" max="90" value={menuTop} onChange={e=>setMenuTop(Number(e.target.value))} className="w-full accent-indigo-500"/>
          <div className="flex justify-between text-[10px] admin-muted"><span>1px</span><span>90px</span></div>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl border border-current/10 p-3">
          <div className="flex items-center gap-3">
            <div style={{width:menuButtonSize,height:menuButtonSize}} className="rounded-full bg-white text-black flex items-center justify-center shadow-sm"><span style={{fontSize:menuIconSize,lineHeight:1}}>☰</span></div>
            <span className="admin-muted text-xs">Live preview</span>
          </div>
          <button type="button" onClick={()=>{setMenuButtonSize(26);setMenuIconSize(10);setMenuLeft(16);setMenuTop(16);}} className="admin-secondary rounded-lg px-3 py-2 text-xs font-semibold">Reset position & size</button>
        </div>
      </section>}

      {tab === 'users' && <section className="admin-panel rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 flex items-center justify-between gap-3 border-b"><div><h2 className="font-bold">User accounts</h2><p className="admin-muted text-xs mt-1">Live records returned by the protected admin metrics function.</p></div><span className="admin-pill">{metrics.users.length} loaded</span></div>
        {error && <div className="admin-alert m-4 rounded-xl p-3 text-sm">{error}</div>}
        <div className="overflow-x-auto"><table className="w-full text-left text-xs min-w-[620px]"><thead><tr className="admin-table-head"><th className="p-4">Account</th><th className="p-4">Role</th><th className="p-4">Plan</th><th className="p-4">Joined</th><th className="p-4">Last seen</th></tr></thead><tbody>
          {metrics.users.map(user => <tr key={user.id} className="admin-table-row"><td className="p-4"><b className="block">{user.name || 'SAY AI User'}</b><span className="admin-muted">{user.email}</span></td><td className="p-4"><span className="admin-pill">{user.role}</span></td><td className="p-4">{user.plan || 'Free'}</td><td className="p-4 admin-muted">{date(user.joined_at)}</td><td className="p-4 admin-muted">{date(user.last_seen_at)}</td></tr>)}
          {!metrics.users.length && <tr><td colSpan={5} className="p-8 text-center admin-muted">{loading ? 'Loading accounts…' : 'No user records returned.'}</td></tr>}
        </tbody></table></div>
      </section>}

      {tab === 'logs' && <section className="admin-panel rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="admin-stat-icon"><Database size={19}/></div><div><h2 className="font-bold">Activity & audit feed</h2><p className="admin-muted text-xs mt-1">Persisted administrator events</p></div></div><button onClick={() => void loadActivity()} className="admin-secondary rounded-xl px-3 py-2 text-xs font-semibold" disabled={activityLoading}><RefreshCw size={14} className={activityLoading?'inline mr-1 animate-spin':'inline mr-1'}/>Refresh</button></div>
        {activityError && <div className="admin-alert rounded-xl p-3 mt-4 text-sm"><CircleAlert size={16} className="inline mr-2"/>{activityError}</div>}
        <div className="mt-4 space-y-2">
          {events.map(event => <article key={event.id} className="admin-health-row rounded-xl border p-3"><div className="flex items-center justify-between gap-3"><b className="text-sm">{event.action}</b><span className="admin-muted text-[11px]">{date(event.created_at)}</span></div><p className="admin-muted text-[11px] mt-1">Admin ID: {event.actor_id || 'Account removed'}</p>{Object.keys(event.details || {}).length > 0 && <pre className="admin-muted mt-2 whitespace-pre-wrap break-words text-[11px]">{JSON.stringify(event.details, null, 2)}</pre>}</article>)}
          {!events.length && <p className="admin-muted rounded-xl border p-6 text-center text-sm">{activityLoading ? 'Loading audit events…' : 'No administrator events recorded yet.'}</p>}
        </div>
      </section>}
    </div>
  );
};
