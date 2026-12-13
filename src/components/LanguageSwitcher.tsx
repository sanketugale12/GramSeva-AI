import { useAuth } from '../context/AuthContext';
import type { AppLanguage } from '../types';

const LANGS: Array<{ code: AppLanguage; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'mr', label: 'मराठी' },
  { code: 'hi', label: 'हिन्दी' },
];

export function LanguageSwitcher({ dark = false }: { dark?: boolean }) {
  const { language, setLanguage } = useAuth();

  return (
    <div
      className={`inline-flex items-center gap-1 p-1 rounded-lg border ${
        dark ? 'bg-slate-900/60 border-slate-700' : 'bg-slate-100 border-slate-200'
      }`}
      role="group"
      aria-label="Interface language"
    >
      {LANGS.map((l) => {
        const active = language === l.code;
        return (
          <button
            key={l.code}
            type="button"
            onClick={() => setLanguage(l.code)}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              active
                ? dark
                  ? 'bg-white text-slate-900'
                  : 'bg-white text-slate-900 shadow-sm'
                : dark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {l.label}
          </button>
        );
      })}
    </div>
  );
}
