import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, LogOut, Megaphone, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getLocalizedAnnouncement, translatePriority, TRANSLATIONS } from '../i18n/translations';
import { api } from '../services/api';
import type { AnnouncementItem, AppLanguage } from '../types';

const LANGS: Array<{ code: AppLanguage; label: string }> = [
  { code: 'mr', label: 'मराठी' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'en', label: 'English' },
];

const AUTH_NAV_LABELS = {
  mr: { signUp: 'नोंदणी करा', signIn: 'लॉगिन', logout: 'बाहेर पडा' },
  hi: { signUp: 'पंजीकरण', signIn: 'लॉगिन', logout: 'लॉगआउट' },
  en: { signUp: 'Sign Up', signIn: 'Sign In', logout: 'Sign Out' },
} as const;

export function TopNav() {
  const { user, language, setLanguage, logout } = useAuth();
  const t = TRANSLATIONS[language];
  const authCopy = AUTH_NAV_LABELS[language] || AUTH_NAV_LABELS.mr;
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [noticeIdx, setNoticeIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!user) {
      setAnnouncements([]);
      return;
    }
    let active = true;
    api
      .get('/announcements')
      .then((res) => {
        if (active) {
          setAnnouncements(res.data.announcements || []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (announcements.length <= 1 || paused) return;
    const timer = setInterval(() => {
      setNoticeIdx((prev) => (prev + 1) % announcements.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [announcements.length, paused]);

  const currentNotice = user && announcements.length > 0 ? announcements[noticeIdx % announcements.length] : null;
  const localizedNotice = currentNotice ? getLocalizedAnnouncement(currentNotice, language) : null;

  const dashboardHref =
    user?.role === 'admin' ? '/admin' : user?.role === 'staff' ? '/staff' : '/citizen';

  const navLinks = user
    ? [
        { to: '/', label: t.navHome },
        { to: dashboardHref, label: t.navApply },
        { to: '/track', label: t.navTrack },
        { to: '/schemes', label: t.navSchemes },
        { to: '/assistant', label: t.navAssistant },
        { to: '/profile', label: t.navProfile },
      ]
    : [];

  return (
    <header className="sticky top-0 z-30 shadow-sm">
      {/* Top Saffron Maharashtra Government Strip */}
      <div className="bg-[#E86100] text-white text-xs py-1.5 px-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <span className="font-medium truncate">{t.govBanner}</span>
          <div className="flex items-center gap-1.5 shrink-0" role="group" aria-label="Language switcher">
            {LANGS.map((l, idx) => (
              <span key={l.code} className="inline-flex items-center gap-1.5">
                {idx > 0 && <span aria-hidden="true" className="opacity-70">|</span>}
                <button
                  type="button"
                  onClick={() => setLanguage(l.code)}
                  className={`px-1.5 py-0.5 rounded text-xs transition-colors whitespace-nowrap ${
                    language === l.code ? 'bg-white text-[#0B3B6E] font-bold' : 'text-white hover:underline'
                  }`}
                >
                  {l.label}
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Main Dark Blue Government Portal Header */}
      <div className="bg-[#0B3B6E] text-white border-b border-blue-950">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <Link to={user ? '/' : '/register'} className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-white text-[#0B3B6E] flex items-center justify-center shrink-0 border-2 border-[#E86100]">
              <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="font-display text-lg font-bold leading-tight truncate">{t.brand}</p>
              <p className="text-xs text-blue-100 truncate">{t.portalSubtitle}</p>
            </div>
          </Link>

          {/* Simple Single-Row Nav (Only shown to registered, signed-in users) */}
          {user && (
            <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
              {navLinks.map((link) => {
                const active = location.pathname === link.to;
                return (
                  <Link
                    key={link.label}
                    to={link.to}
                    className={`py-1 whitespace-nowrap shrink-0 transition-colors ${
                      active ? 'text-amber-300 underline underline-offset-4 font-semibold' : 'text-white hover:text-amber-200'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <Link
                  to={dashboardHref}
                  className="px-3.5 py-2 text-sm font-semibold bg-[#E86100] text-white rounded-md hover:bg-[#cf5600] transition-colors whitespace-nowrap"
                >
                  {t.ctaPortal}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/login');
                  }}
                  title={authCopy.logout}
                  aria-label={authCopy.logout}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-blue-900 text-blue-100 border border-blue-700 rounded-md hover:bg-blue-800 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{authCopy.logout}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpen(!menuOpen)}
                  className="md:hidden p-2 rounded-md border border-blue-700 text-white hover:bg-blue-900"
                  aria-label="Menu"
                >
                  {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/register"
                  className={`px-3.5 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                    location.pathname === '/register'
                      ? 'bg-[#E86100] text-white'
                      : 'bg-blue-900 text-white border border-blue-700 hover:bg-blue-800'
                  }`}
                >
                  {authCopy.signUp}
                </Link>
                <Link
                  to="/login"
                  className={`px-3.5 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                    location.pathname === '/login'
                      ? 'bg-[#E86100] text-white'
                      : 'bg-white text-[#0B3B6E] hover:bg-blue-50'
                  }`}
                >
                  {authCopy.signIn}
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile Simple Menu */}
        {user && menuOpen && (
          <nav className="md:hidden bg-[#082D54] border-t border-blue-900 px-4 py-3 space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                onClick={() => setMenuOpen(false)}
                className="block px-3 py-2.5 rounded-md text-sm font-medium text-white hover:bg-blue-900"
              >
                {link.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                logout();
                navigate('/login');
              }}
              className="w-full text-left px-3 py-2.5 rounded-md text-sm font-medium text-amber-300 hover:bg-blue-900"
            >
              {authCopy.logout}
            </button>
          </nav>
        )}
      </div>

      {/* Top Header Important Announcement Bar (Signed-in Users Only) */}
      {currentNotice && localizedNotice && (
        <div
          className="bg-[#FFF8EE] border-b border-amber-300 text-slate-900 text-xs sm:text-sm"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="max-w-6xl mx-auto px-4 py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E86100] text-white text-xs font-bold shrink-0">
                <Megaphone className="w-3.5 h-3.5" />
                <span>{t.headerNoticeLabel}</span>
              </span>
              {currentNotice.priority !== 'Normal' && (
                <span className="hidden sm:inline font-bold text-red-700 shrink-0">
                  [{translatePriority(currentNotice.priority, language)}]
                </span>
              )}
              <Link
                to="/#announcements"
                className="truncate font-medium text-[#0B3B6E] hover:underline"
                title={localizedNotice.title}
              >
                {localizedNotice.title}
              </Link>
            </div>

            {announcements.length > 1 && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setNoticeIdx((prev) => (prev - 1 + announcements.length) % announcements.length)
                  }
                  aria-label="Previous announcement"
                  className="p-1 rounded border border-amber-300 bg-white text-[#0B3B6E] hover:bg-amber-50"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono text-slate-600 px-1 tabular-nums">
                  {(noticeIdx % announcements.length) + 1}/{announcements.length}
                </span>
                <button
                  type="button"
                  onClick={() => setNoticeIdx((prev) => (prev + 1) % announcements.length)}
                  aria-label="Next announcement"
                  className="p-1 rounded border border-amber-300 bg-white text-[#0B3B6E] hover:bg-amber-50"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
