import React from 'react';
import {
  LayoutDashboard,
  MessageSquare,
  Image as ImageIcon,
  Mic,
  Sliders,
  History,
  Settings,
  User,
  Crown,
  LogOut,
  Video,
  ArrowRight,
  Sparkles,
  Download,
  ShieldCheck
} from 'lucide-react';
import { SayAiLogo } from './Logo';
import { ScreenType } from '../types';

interface SidebarProps {
  currentScreen: ScreenType;
  onNavigate: (screen: ScreenType) => void;
  onOpenPro: () => void;
  onLogout: () => void;
  onDownloadProjectZip: () => void;
  className?: string;
  onCloseMobileDrawer?: () => void;
  isAdmin?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentScreen,
  onNavigate,
  onOpenPro,
  onLogout,
  onDownloadProjectZip,
  className = '',
  onCloseMobileDrawer,
  isAdmin = false
}) => {
  const navItems = [
    { id: 'chat' as ScreenType, label: 'Chat', icon: MessageSquare },
  ];

  const handleSelect = (id: ScreenType) => {
    onNavigate(id);
    if (onCloseMobileDrawer) onCloseMobileDrawer();
  };

  return (
    <aside className={`w-64 flex-shrink-0 flex flex-col justify-between bg-[#07091e]/90 border-r border-purple-900/30 p-4 select-none ${className}`}>
      {/* Brand Logo Header */}
      <div>
        <div className="pt-2 pb-6 px-2 border-b border-purple-900/20 mb-4">
          <button
            onClick={() => handleSelect('dashboard')}
            className="flex items-center text-left w-full cursor-pointer hover:opacity-95 transition-opacity"
          >
            <SayAiLogo size="md" showSubtitle={true} />
          </button>
        </div>

        {/* Navigation list */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentScreen === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 text-white shadow-[0_0_20px_rgba(147,51,234,0.4)] border border-purple-400/40 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-purple-950/30 hover:border hover:border-purple-800/30'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-purple-300'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}


        </nav>
      </div>

      <div className="pt-4 text-center text-[11px] text-slate-500">Version 1.0.8</div>
    </aside>
  );
};
