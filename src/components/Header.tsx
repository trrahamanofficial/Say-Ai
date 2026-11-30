import React from 'react';
import { Menu, Bell, Download, Smartphone, Monitor } from 'lucide-react';
import { SayAiLogo } from './Logo';
import { ScreenType } from '../types';

interface HeaderProps {
  currentScreen: ScreenType;
  onNavigate: (screen: ScreenType) => void;
  isMobileFrame: boolean;
  onToggleMobileFrame: () => void;
  onOpenNotifications: () => void;
  onOpenPro: () => void;
  onOpenMobileMenu?: () => void;
  onDownloadProjectZip: () => void;
  unreadCount?: number;
  userName?: string;
}

export const Header: React.FC<HeaderProps> = ({
  onNavigate,
  isMobileFrame,
  onToggleMobileFrame,
  onOpenNotifications,
  onOpenPro,
  onOpenMobileMenu,
  onDownloadProjectZip,
  unreadCount = 2,
  userName = 'Guest User'
}) => {
  return (
    <header className="sticky top-0 z-[200] w-full shrink-0 bg-[#050614]/95 backdrop-blur-xl border-b border-purple-900/30 px-3 sm:px-6 pt-4 pb-2.5 transition-all lg:hidden">
      <div className="flex items-center justify-between gap-2">
        {/* Mobile Left: Menu + Logo */}
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenMobileMenu}
            aria-label="Open Navigation Menu"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-purple-950/40 border border-purple-800/20 active:scale-95 transition-all cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-1.5 text-left cursor-pointer"
          >
            <SayAiLogo size="sm" showSubtitle={true} />
          </button>
        </div>

        {/* Extra dashboard options hidden; only menu and chat remain. */}
      </div>
    </header>
  );
};
