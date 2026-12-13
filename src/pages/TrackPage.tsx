import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Clock, CheckCircle2, XCircle, FileCheck2 } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { TRANSLATIONS } from '../i18n/translations';
import { api, extractApiError } from '../services/api';
import type { ApplicationItem, StatusHistoryItem } from '../types';

export function TrackPage() {
  const { language } = useAuth();
  const t = TRANSLATIONS[language];
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get('id') || '';

  const [trackingId, setTrackingId] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ application: ApplicationItem; history: StatusHistoryItem[] } | null>(null);

  const lookup = useCallback(async (idToFetch: string) => {
    const clean = idToFetch.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ application: ApplicationItem; history: StatusHistoryItem[] }>(
        `/tracking/${encodeURIComponent(clean)}`
      );
      setResult(res.data);
    } catch (err) {
      setResult(null);
      setError(extractApiError(err, 'अर्जाचा क्रमांक सापडला नाही. कृपया पुन्हा तपासा.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialId) lookup(initialId);
  }, [initialId, lookup]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = trackingId.trim().toUpperCase();
    if (!clean) return;
    setSearchParams({ id: clean });
    lookup(clean);
  };

  const fourStates = [
    { key: 'Pending', label: t.statusPending, active: result && (result.application.status === 'Submitted' || result.application.status === 'Under Review'), icon: <Clock className="w-4 h-4" /> },
    { key: 'Approved', label: t.statusApproved, active: result?.application.status === 'Approved', icon: <CheckCircle2 className="w-4 h-4" /> },
    { key: 'Rejected', label: t.statusRejected, active: result?.application.status === 'Rejected', icon: <XCircle className="w-4 h-4" /> },
    { key: 'Completed', label: t.statusCompleted, active: result?.application.status === 'Completed', icon: <FileCheck2 className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col">
      <TopNav />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8">
        <div className="bg-white border border-slate-300 rounded-lg p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-[#0B3B6E]">
            {t.serviceCards.tracking.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.serviceCards.tracking.desc}</p>

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={trackingId}
                onChange={(e) => setTrackingId(e.target.value)}
                placeholder={t.trackPlaceholder}
                className="w-full pl-11 pr-4 py-3 text-base font-mono bg-[#FAFBFD] border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 text-base font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600] whitespace-nowrap"
            >
              {loading ? '...' : t.trackBtn}
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span>{language === 'mr' ? 'उदाहरण क्रमांक:' : 'Sample IDs:'}</span>
            {['GS-2026-0001', 'GS-2026-0002', 'GS-2026-0003', 'GS-2026-0004', 'GS-2026-0005'].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setTrackingId(sample);
                  setSearchParams({ id: sample });
                  lookup(sample);
                }}
                className="px-2 py-1 font-mono bg-slate-100 border border-slate-300 rounded hover:border-[#0B3B6E]"
              >
                {sample}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-6 p-4 rounded-md bg-red-50 border border-red-300 text-sm text-red-800" role="alert">
              {error}
            </div>
          )}

          {result && (
            <div className="mt-8 pt-6 border-t border-slate-200 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs text-slate-500 tabular-nums">
                    {result.application.tracking_id} · {result.application.ward_number} · {result.application.submitted_at.slice(0, 10)}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-slate-900">
                    {result.application.subject}
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    {language === 'mr'
                      ? result.application.category_name_mr || result.application.category_name
                      : language === 'hi'
                        ? result.application.category_name_hi || result.application.category_name
                        : result.application.category_name}
                  </p>
                </div>
                <StatusBadge status={result.application.status} language={language} />
              </div>

              {/* Clear 4-Status Visual Grid: Pending, Approved, Rejected, Completed */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {fourStates.map((st) => (
                  <div
                    key={st.key}
                    className={`p-3 rounded-md border text-xs font-semibold flex items-center gap-2 ${
                      st.active
                        ? 'bg-[#0B3B6E] text-white border-[#0B3B6E]'
                        : 'bg-[#FAFBFD] text-slate-500 border-slate-200'
                    }`}
                  >
                    {st.icon}
                    <span>{st.label}</span>
                  </div>
                ))}
              </div>

              <div className="bg-[#EAF1F8] border border-blue-200 rounded-md p-4">
                <p className="text-xs font-bold text-[#0B3B6E]">
                  {language === 'mr' ? 'ग्रामपंचायत कार्यालयाचा शेरा' : language === 'hi' ? 'ग्राम पंचायत कार्यालय की टिप्पणी' : 'Gram Panchayat Office Remarks'}
                </p>
                <p className="mt-1 text-sm text-slate-800">
                  {result.application.staff_remarks || 'तपासणी सुरू आहे.'}
                </p>
              </div>

              <div>
                <h3 className="font-display text-base font-bold text-[#0B3B6E] mb-3">
                  {language === 'mr' ? 'अर्जाचा टप्पेनिहाय इतिहास' : language === 'hi' ? 'आवेदन इतिहास' : 'Application History'}
                </h3>
                <ol className="space-y-2.5">
                  {result.history.map((h) => (
                    <li key={h.id} className="p-3.5 rounded-md border border-slate-200 bg-[#FAFBFD] flex flex-wrap justify-between gap-2">
                      <div>
                        <StatusBadge status={h.new_status} language={language} />
                        {h.remarks && <p className="mt-1.5 text-sm text-slate-700">{h.remarks}</p>}
                      </div>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">{h.changed_at}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
