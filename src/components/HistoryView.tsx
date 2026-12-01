import React, { useState, useRef } from 'react';
import { History, Search, Trash2, ArrowRight, MessageSquare, Calendar, Pencil, Settings, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { ChatSession, ScreenType } from '../types';

interface HistoryViewProps {
  onNewChat: () => void;
  onNavigate: (screen: ScreenType) => void;
  sessions: ChatSession[];
  onSelectSession: (session: ChatSession) => void;
  onDeleteSession: (sessionId: string) => void;
  onSwipeProgress?: (progress: number) => void;
  onSwipeFinish?: (openHistory: boolean) => void;
  isAdmin?: boolean;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  onNewChat,
  onNavigate,
  sessions,
  onSelectSession,
  onDeleteSession,
  onSwipeProgress,
  onSwipeFinish,
  isAdmin = false
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const swipeStartRef = useRef<{ x: number; y: number; pointerId: number; horizontal: boolean } | null>(null);

  const handleHistoryPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, button, a, [contenteditable="true"]')) return;
    if (event.clientX < window.innerWidth * 0.58) return;
    swipeStartRef.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, horizontal: false };
  };

  const handleHistoryPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - start.x;
    const deltaY = Math.abs(event.clientY - start.y);
    if (!start.horizontal && deltaY > 10 && deltaY > Math.abs(deltaX) * 1.05) {
      swipeStartRef.current = null;
      return;
    }
    if (!start.horizontal && deltaX < -6 && Math.abs(deltaX) > deltaY * 1.1) {
      start.horizontal = true;
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
    }
    if (start.horizontal) {
      if (event.cancelable) event.preventDefault();
      onSwipeProgress?.(Math.max(0, Math.min(1, 1 + deltaX / Math.max(1, window.innerWidth))));
    }
  };

  const handleHistoryPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || start.pointerId !== event.pointerId || !start.horizontal) return;
    const deltaX = event.clientX - start.x;
    const deltaY = Math.abs(event.clientY - start.y);
    const closeHistory = deltaX <= -Math.max(48, Math.min(64, window.innerWidth * 0.14)) && deltaY <= Math.max(56, Math.abs(deltaX) * 0.65);
    onSwipeFinish?.(!closeHistory);
  };

  const handleHistoryPointerCancel = () => {
    swipeStartRef.current = null;
    onSwipeFinish?.(true);
  };

  const filteredSessions = sessions.filter((session) => {
    const title = String(session.title || '');
    const lastMessage = String(session.lastMessage || '');
    const query = searchTerm.trim().toLowerCase();
    return !query || title.toLowerCase().includes(query) || lastMessage.toLowerCase().includes(query);
  });

  return (
    <div onPointerDownCapture={handleHistoryPointerDown} onPointerMoveCapture={handleHistoryPointerMove} onPointerUpCapture={handleHistoryPointerUp} onPointerCancelCapture={handleHistoryPointerCancel} style={{ touchAction: 'pan-y', overscrollBehavior: 'contain' }} className="sayai-history sayai-screen relative flex min-h-full flex-col flex-1 max-w-4xl mx-auto w-full p-3 sm:p-6 space-y-6">
      {/* Header Banner */}
      <div className="relative rounded-3xl p-5 bg-gradient-to-r from-purple-900/80 via-indigo-900/80 to-blue-950/80 border border-purple-500/30 overflow-hidden shadow-[0_0_25px_rgba(147,51,234,0.3)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-purple-600/30 border border-purple-400/40 flex items-center justify-center text-purple-300 shadow-[0_0_15px_rgba(168,85,247,0.5)]">
              <History className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">Chat History</h2>
              <p className="text-xs text-purple-200/80">Review, resume, and manage all your past AI conversations</p>
            </div>
          </div>

          <button
            onClick={() => { onNewChat(); onNavigate('chat'); }}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs transition-all shadow-md cursor-pointer"
          >
            <span>New Chat</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search previous conversations..."
          className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#0a0e2a]/80 text-white placeholder-slate-400 border border-purple-900/30 focus:border-purple-500 focus:outline-none text-sm transition-all"
        />
      </div>

      {/* Sessions List */}
      <div className="flex-1 space-y-3">
        {filteredSessions.length === 0 ? (
          <div className="rounded-2xl p-8 bg-[#0a0e2a]/60 border border-purple-900/20 text-center space-y-3">
            <MessageSquare className="w-10 h-10 text-purple-400/50 mx-auto" />
            <h3 className="text-sm font-semibold text-white">No conversations found</h3>
            <p className="text-xs text-slate-400">Start a new chat to build your SAY AI history</p>
            <button
              onClick={() => onNavigate('chat')}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer"
            >
              Start Chat
            </button>
          </div>
        ) : (
          filteredSessions.map((session) => (
            <div
              key={session.id}
              className="flex items-center justify-between p-4 rounded-2xl bg-[#0c102f]/80 hover:bg-[#121745] border border-purple-900/25 hover:border-purple-600/40 transition-all cursor-pointer group"
              onClick={() => {
                onSelectSession(session);
                onNavigate('chat');
              }}
            >
              <div className="flex items-center gap-3.5 flex-1 min-w-0 pr-3">
                <div className="w-10 h-10 rounded-xl bg-purple-950/70 border border-purple-700/40 flex items-center justify-center text-purple-300 flex-shrink-0 group-hover:bg-purple-600 group-hover:text-white transition-all shadow-sm">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-white group-hover:text-purple-300 transition-colors truncate">
                      {session.title}
                    </h4>
                    {session.category && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-900/60 text-purple-200 border border-purple-700/30 flex-shrink-0">
                        {session.category}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">
                    {session.lastMessage}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 flex-shrink-0">
                <span className="text-xs text-slate-400 flex items-center gap-1 font-medium">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{session.timeAgo}</span>
                </span>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSession(session.id);
                  }}
                  title="Delete chat"
                  className="p-2 text-slate-500 hover:text-red-400 rounded-lg hover:bg-red-950/20 transition-all cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Fixed bottom actions: New Chat on the left, Settings on the right */}
      <div className="sticky bottom-0 z-30 mt-auto -mx-3 sm:-mx-6 border-t border-white/10 bg-[#111111]/95 px-4 py-3 backdrop-blur-xl">
        {isSettingsMenuOpen && (
          <div className="absolute bottom-[calc(100%+8px)] right-3 sm:right-6 w-64 rounded-2xl border border-white/15 bg-[#191919] p-2 shadow-2xl">
            <div className="flex items-center justify-between px-2 py-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#a3a3a3]">Settings & Admin</span>
              <button onClick={() => setIsSettingsMenuOpen(false)} className="rounded-lg p-1.5 text-[#a3a3a3] hover:bg-white/10 hover:text-white" aria-label="Close settings menu"><X className="h-4 w-4" /></button>
            </div>
            {isAdmin ? (
              <>
                <button onClick={() => { setIsSettingsMenuOpen(false); onNavigate('admin'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-white hover:bg-white/10"><ShieldCheck className="h-4 w-4 text-[#c4b5fd]" />Admin Dashboard</button>
                <button onClick={() => { setIsSettingsMenuOpen(false); onNavigate('api'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-white hover:bg-white/10"><SlidersHorizontal className="h-4 w-4 text-[#c4b5fd]" />API Management</button>
                <button onClick={() => { setIsSettingsMenuOpen(false); onNavigate('settings'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-white hover:bg-white/10"><Settings className="h-4 w-4 text-[#c4b5fd]" />App Settings</button>
              </>
            ) : (
              <button onClick={() => { setIsSettingsMenuOpen(false); onNavigate('settings'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-white hover:bg-white/10"><Settings className="h-4 w-4 text-[#c4b5fd]" />Settings</button>
            )}
          </div>
        )}
        <div className="flex items-center justify-between">
          <button onClick={() => { setIsSettingsMenuOpen(false); onNewChat(); onNavigate('chat'); }} aria-label="New chat" title="New chat" className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white text-black transition-colors hover:bg-[#e5e5e5]">
            <Pencil className="h-5 w-5" />
          </button>
          <button onClick={() => setIsSettingsMenuOpen(open => !open)} aria-label="Settings" title="Settings" aria-expanded={isSettingsMenuOpen} className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 transition-colors ${isSettingsMenuOpen ? 'bg-white/15 text-white' : 'bg-[#252525] text-[#d4d4d4] hover:bg-[#333333] hover:text-white'}`}>
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
