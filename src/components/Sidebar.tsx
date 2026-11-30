import React from 'react';
import { MessageSquare, Plus, PanelLeftClose } from 'lucide-react';
import { SayAiLogo } from './Logo';
import { ChatSession, ScreenType } from '../types';
interface SidebarProps { currentScreen: ScreenType; currentSessionId: string; sessions: ChatSession[]; onNavigate: (screen: ScreenType) => void; onNewChat: () => void; onSelectSession: (session: ChatSession) => void; onCloseMobileDrawer?: () => void; className?: string; }
export const Sidebar: React.FC<SidebarProps> = ({ currentScreen, currentSessionId, sessions, onNavigate, onNewChat, onSelectSession, onCloseMobileDrawer, className = '' }) => {
  const close = () => onCloseMobileDrawer?.();
  const startNewChat = () => { onNewChat(); onNavigate('chat'); close(); };
  return (
    <aside className={`w-64 h-full min-h-0 flex-shrink-0 flex flex-col bg-[#080d17] text-slate-100 border-r border-white/[0.07] p-3 select-none ${className}`}>
      <div className="flex items-center justify-between px-2 pt-2 pb-5"><button onClick={() => { onNavigate('chat'); close(); }} className="flex items-center text-left hover:opacity-90 transition-opacity" aria-label="SAY AI home"><SayAiLogo size="md" showSubtitle={false} /></button>{onCloseMobileDrawer && <button onClick={close} className="h-9 w-9 grid place-items-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10" aria-label="Close history"><PanelLeftClose className="h-5 w-5" /></button>}</div>
      <button onClick={startNewChat} className="w-full flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.055] hover:bg-white/[0.10] px-3 py-3 text-sm font-medium transition-colors"><Plus className="h-4 w-4" /><span>New chat</span></button>
      <div className="mt-6 mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Recent</div>
      <div className="min-h-0 flex-1 overflow-y-auto space-y-1 pr-1">
        {sessions.length === 0 ? <div className="px-3 py-4 text-xs leading-5 text-slate-500">Your conversations will appear here.</div> : sessions.slice(0, 60).map(session => {
          const active = currentScreen === 'chat' && currentSessionId === session.id;
          return <button key={session.id} onClick={() => { onSelectSession(session); onNavigate('chat'); close(); }} className={`w-full flex items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${active ? 'bg-white/[0.12] text-white' : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'}`}><MessageSquare className="mt-0.5 h-4 w-4 flex-shrink-0 text-slate-400" /><span className="min-w-0 flex-1"><span className="block truncate text-[13px]">{session.title || 'New conversation'}</span><span className="mt-0.5 block truncate text-[11px] text-slate-500">{session.lastMessage || 'No messages yet'}</span></span></button>;
        })}
      </div>
      <div className="mt-3 border-t border-white/[0.07] px-2 pt-3 text-[11px] text-slate-500">SAY AI</div>
    </aside>
  );
};