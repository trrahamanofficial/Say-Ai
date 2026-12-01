import React from 'react';
import { MessageSquare, PanelLeftClose, Plus, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { SayAiLogo } from './Logo';
import { ChatSession, ScreenType } from '../types';
interface SidebarProps { isAdmin?: boolean; currentScreen: ScreenType; currentSessionId: string; sessions: ChatSession[]; onNavigate: (screen: ScreenType) => void; onNewChat: () => void; onSelectSession: (session: ChatSession) => void; onCloseMobileDrawer?: () => void; className?: string; }
export const Sidebar: React.FC<SidebarProps> = ({ isAdmin = false, currentScreen, currentSessionId, sessions, onNavigate, onNewChat, onSelectSession, onCloseMobileDrawer, className = '' }) => {
  const close = () => onCloseMobileDrawer?.();
  const startNewChat = () => { onNewChat(); onNavigate('chat'); close(); };
  return (
    <aside className={`w-64 h-full min-h-0 flex-shrink-0 flex flex-col bg-[#111111] text-white border-r border-white/10 p-3 select-none ${className}`}>
      <div className="flex items-center justify-between px-2 pt-2 pb-5"><button onClick={() => { onNavigate('chat'); close(); }} className="flex items-center text-left hover:opacity-90 transition-opacity" aria-label="SAY AI home"><SayAiLogo size="md" showSubtitle={false} /></button>{onCloseMobileDrawer && <button onClick={close} className="h-9 w-9 grid place-items-center rounded-lg text-[#a3a3a3] hover:text-white hover:bg-white/10" aria-label="Close history"><PanelLeftClose className="h-5 w-5" /></button>}</div>
      <button onClick={startNewChat} className="w-full flex items-center gap-3 rounded-xl border border-white/15 bg-[#252525] hover:bg-[#333333] px-3 py-3 text-sm font-medium text-white transition-colors"><Plus className="h-4 w-4 text-white" /><span>New chat</span></button>
      {isAdmin && <div className="mt-5 space-y-1 border-y border-white/10 py-3">\n        <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#a3a3a3]">Private admin</div>\n        <button onClick={() => { onNavigate('admin'); close(); }} className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${currentScreen === 'admin' ? 'bg-[#3a3a3a] text-white' : 'text-[#d4d4d4] hover:bg-[#292929]'}`}><ShieldCheck className="h-4 w-4"/>Admin Dashboard</button>\n        <button onClick={() => { onNavigate('api'); close(); }} className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${currentScreen === 'api' ? 'bg-[#3a3a3a] text-white' : 'text-[#d4d4d4] hover:bg-[#292929]'}`}><SlidersHorizontal className="h-4 w-4"/>API Management</button>\n      </div>}\n      <div className="mt-6 mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-[#a3a3a3]">Recent</div>
      <div className="min-h-0 flex-1 overflow-y-auto space-y-1 pr-1">
        {sessions.length === 0 ? <div className="px-3 py-4 text-xs leading-5 text-[#888888]">Your conversations will appear here.</div> : sessions.slice(0, 60).map(session => {
          const active = currentScreen === 'chat' && currentSessionId === session.id;
          return <button key={session.id} onClick={() => { onSelectSession(session); onNavigate('chat'); close(); }} className={`w-full flex items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${active ? 'bg-[#3a3a3a] text-white' : 'text-[#d4d4d4] hover:bg-[#292929] hover:text-white'}`}><MessageSquare className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#a3a3a3]" /><span className="min-w-0 flex-1"><span className="block truncate text-[13px]">{session.title || 'New conversation'}</span><span className="mt-0.5 block truncate text-[11px] text-[#888888]">{session.lastMessage || 'No messages yet'}</span></span></button>;
        })}
      </div>
      <div className="mt-3 border-t border-white/10 px-2 pt-3 text-[11px] text-[#888888]">SAY AI</div>
    </aside>
  );
};
