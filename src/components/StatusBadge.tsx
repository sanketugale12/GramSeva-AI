import { CheckCircle2, Clock, FileCheck2, XCircle } from 'lucide-react';
import { translateStatus } from '../i18n/translations';
import type { AppLanguage } from '../types';

export function StatusBadge({ status, language = 'mr' }: { status: string; language?: AppLanguage }) {
  const label = translateStatus(status, language);

  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }

  if (status === 'Completed' || status === 'Resolved') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold bg-sky-50 text-[#0B3B6E] border border-sky-300 whitespace-nowrap">
        <FileCheck2 className="w-3.5 h-3.5 text-[#0B3B6E] shrink-0" />
        <span>{label}</span>
      </span>
    );
  }

  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold bg-red-50 text-red-800 border border-red-300 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 text-red-700 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }

  // Submitted, Under Review, Open, In Progress -> Clear Pending / In Progress visual state
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-300 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
