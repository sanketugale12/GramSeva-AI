import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { TopNav } from './TopNav';
import { useAuth } from '../context/AuthContext';

export interface SidebarItem {
  id: string;
  label: string;
  icon: React.ReactNode;
}

export function DashboardShell({
  title,
  breadcrumb,
  items,
  activeTab,
  onSelectTab,
  actions,
  children,
}: {
  title: string;
  breadcrumb: string;
  items: SidebarItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, language, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 flex flex-col">
      <TopNav />

      {/* Consistent Government Portal Sub-Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">{breadcrumb}</p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0B3B6E] mt-0.5 tracking-tight">{title}</h1>
            <p className="text-xs text-slate-600 mt-0.5">
              {user?.full_name} · {user?.role.toUpperCase()}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {actions}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span>{language === 'mr' ? 'बाहेर पडा' : language === 'hi' ? 'लॉग आउट' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        {/* Clean Accessible Tab Navigation Bar */}
        <div className="max-w-6xl mx-auto px-4">
          <nav className="flex flex-wrap gap-1.5 pb-3" aria-label="Portal sections">
            {items.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0B3B6E] text-white border-[#0B3B6E]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
