import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileText,
  Megaphone,
  MessageSquareWarning,
  Search,
  Landmark,
  Bot,
  Mic,
  Square,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { useAuth } from '../context/AuthContext';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { getLocalizedAnnouncement, translatePriority, TRANSLATIONS } from '../i18n/translations';
import { api, extractApiError } from '../services/api';
import type { AnnouncementItem } from '../types';

export function LandingPage() {
  const { language, user } = useAuth();
  const t = TRANSLATIONS[language];
  const navigate = useNavigate();

  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [loadingNotices, setLoadingNotices] = useState(true);
  const [trackId, setTrackId] = useState('');

  // Quick inline AI box state
  const [quickQuestion, setQuickQuestion] = useState('');
  const [quickAnswer, setQuickAnswer] = useState('');
  const [askingAi, setAskingAi] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get('/announcements')
      .then((res) => {
        if (active) setAnnouncements(res.data.announcements || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingNotices(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const citizenTarget =
    user?.role === 'admin' ? '/admin' : user?.role === 'staff' ? '/staff' : user ? '/citizen' : '/login';

  const serviceCards = [
    {
      key: 'documents',
      title: t.serviceCards.documents.title,
      desc: t.serviceCards.documents.desc,
      icon: <FileText className="w-7 h-7 text-[#0B3B6E]" />,
      to: user ? `${citizenTarget}?tab=new-request` : '/login',
    },
    {
      key: 'announcements',
      title: t.serviceCards.announcements.title,
      desc: t.serviceCards.announcements.desc,
      icon: <Megaphone className="w-7 h-7 text-[#E86100]" />,
      href: '#announcements',
    },
    {
      key: 'complaints',
      title: t.serviceCards.complaints.title,
      desc: t.serviceCards.complaints.desc,
      icon: <MessageSquareWarning className="w-7 h-7 text-[#0B3B6E]" />,
      to: user ? `${citizenTarget}?tab=grievances` : '/login',
    },
    {
      key: 'tracking',
      title: t.serviceCards.tracking.title,
      desc: t.serviceCards.tracking.desc,
      icon: <Search className="w-7 h-7 text-[#E86100]" />,
      to: '/track',
    },
    {
      key: 'schemes',
      title: t.serviceCards.schemes.title,
      desc: t.serviceCards.schemes.desc,
      icon: <Landmark className="w-7 h-7 text-[#0B3B6E]" />,
      to: '/schemes',
    },
    {
      key: 'assistant',
      title: t.serviceCards.assistant.title,
      desc: t.serviceCards.assistant.desc,
      icon: <Bot className="w-7 h-7 text-[#E86100]" />,
      to: '/assistant',
    },
  ];

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackId.trim().toUpperCase();
    navigate(cleaned ? `/track?id=${encodeURIComponent(cleaned)}` : '/track');
  };

  const handleQuickAsk = async (e?: React.FormEvent, overrideQ?: string) => {
    if (e) e.preventDefault();
    const q = (overrideQ ?? quickQuestion).trim();
    if (!q) return;
    setAskingAi(true);
    try {
      const res = await api.post<{ answer: string }>('/ai/chat', { question: q, language });
      setQuickAnswer(res.data.answer);
    } catch (err) {
      setQuickAnswer(
        extractApiError(
          err,
          language === 'mr'
            ? 'सध्या उत्तर मिळू शकले नाही.'
            : language === 'hi'
              ? 'अभी उत्तर प्राप्त नहीं हो सका।'
              : 'Unable to fetch answer right now.'
        )
      );
    } finally {
      setAskingAi(false);
    }
  };

  const { isRecording, isTranscribing, voiceMessage, voiceError, toggleVoice, clearVoiceMessage } =
    useVoiceInput({
      language,
      onTranscript: (spoken) => {
        setQuickQuestion(spoken);
        void handleQuickAsk(undefined, spoken);
      },
    });

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-slate-900 flex flex-col">
      <TopNav />

      {/* Welcome Government Banner */}
      <section className="bg-[#EAF1F8] border-b border-slate-300">
        <div className="max-w-6xl mx-auto px-4 py-6 sm:py-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-8">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B3B6E] leading-snug">
              {t.welcomeTitle}
            </h1>
            <p className="mt-2 text-base text-slate-700 leading-relaxed">{t.welcomeSubtitle}</p>

            {/* Quick Tracking Lookup */}
            <form onSubmit={handleTrackSubmit} className="mt-5 flex flex-col sm:flex-row gap-2.5 max-w-xl">
              <input
                type="text"
                value={trackId}
                onChange={(e) => setTrackId(e.target.value)}
                placeholder={t.trackPlaceholder}
                className="flex-1 px-4 py-3 text-base bg-white border border-slate-400 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
              />
              <button
                type="submit"
                className="px-6 py-3 text-base font-semibold bg-[#0B3B6E] text-white rounded-md hover:bg-[#082D54] whitespace-nowrap"
              >
                {t.trackBtn}
              </button>
            </form>
          </div>

          <div className="md:col-span-4">
            <div className="rounded-lg overflow-hidden border-2 border-white shadow-sm aspect-[16/10] bg-slate-200">
              <img
                src="/src/assets/images/hero_panchayat_office_1796638700110.jpg"
                alt="ग्रामपंचायत कार्यालय"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 space-y-6">
        {/* 6 Large Service Cards Box */}
        <section className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6">
          <h2 className="font-display text-xl font-bold text-[#0B3B6E] mb-4">
            {t.whichServiceHeading}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {serviceCards.map((card) => {
              const inner = (
                <div className="h-full flex items-start gap-4 p-4 sm:p-5 rounded-lg border-2 border-slate-200 bg-[#FAFBFD] hover:border-[#0B3B6E] hover:bg-white transition-colors">
                  <div className="p-3 rounded-lg bg-white border border-slate-200 shrink-0">{card.icon}</div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-lg font-bold text-[#0B3B6E] leading-snug">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">{card.desc}</p>
                  </div>
                </div>
              );

              if (card.href) {
                return (
                  <a key={card.key} href={card.href} className="block focus:outline-none">
                    {inner}
                  </a>
                );
              }
              return (
                <Link key={card.key} to={card.to!} className="block focus:outline-none">
                  {inner}
                </Link>
              );
            })}
          </div>
        </section>

        {/* Important Announcements */}
        <section id="announcements" className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
            <h2 className="font-display text-xl font-bold text-[#0B3B6E]">
              {t.importantNoticesHeading}
            </h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {announcements.length} {language === 'mr' ? 'सूचना' : language === 'hi' ? 'सूचनाएं' : 'Notices'}
            </span>
          </div>

          {loadingNotices ? (
            <p className="py-6 text-sm text-slate-500">{t.noticesLoading}</p>
          ) : announcements.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">{t.noticesEmpty}</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {announcements.slice(0, 5).map((ann) => {
                const loc = getLocalizedAnnouncement(ann, language);
                return (
                  <li key={ann.id} className="py-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mb-1">
                      <span className="font-semibold text-[#E86100]">• {loc.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{ann.published_at.slice(0, 10)}</span>
                      {ann.priority !== 'Normal' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-red-700">
                            {translatePriority(ann.priority, language)}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{loc.title}</h3>
                    <p className="mt-1 text-sm text-slate-700 leading-relaxed">{loc.content}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Inline AI GramSeva Assistant Card */}
        <section className="bg-[#EAF1F8] border border-blue-200 rounded-lg p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bot className="w-6 h-6 text-[#0B3B6E]" />
              <h2 className="font-display text-lg font-bold text-[#0B3B6E]">{t.aiBoxTitle}</h2>
            </div>
            <Link
              to="/assistant"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#E86100] hover:underline"
            >
              <Mic className="w-4 h-4" />
              <span>
                {t.voicePrompt} / {t.drafterTitle}
              </span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <p className="mt-1.5 text-sm text-slate-700">{t.aiBoxPrompt}</p>

          <form
            onSubmit={(e) => {
              clearVoiceMessage();
              void handleQuickAsk(e);
            }}
            className="mt-4 flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={quickQuestion}
              onChange={(e) => setQuickQuestion(e.target.value)}
              placeholder={t.aiBoxPlaceholder}
              className="flex-1 px-4 py-3 text-base bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void toggleVoice()}
                disabled={isTranscribing || askingAi}
                title={t.voicePrompt}
                aria-label={t.voicePrompt}
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold rounded-md border whitespace-nowrap disabled:opacity-50 ${
                  isRecording
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-white text-[#0B3B6E] border-slate-300 hover:bg-slate-100'
                }`}
              >
                {isTranscribing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isRecording ? (
                  <Square className="w-4 h-4 fill-current" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
                <span>
                  {isTranscribing
                    ? language === 'mr'
                      ? 'ओळखत आहे...'
                      : language === 'hi'
                        ? 'पहचान रहा है...'
                        : 'Recognizing...'
                    : isRecording
                      ? language === 'mr'
                        ? 'थांबवा'
                        : language === 'hi'
                          ? 'रुकें'
                          : 'Stop'
                      : t.voicePrompt}
                </span>
              </button>
              <button
                type="submit"
                disabled={askingAi || isRecording || isTranscribing || !quickQuestion.trim()}
                className="px-6 py-3 text-base font-semibold bg-[#E86100] text-white rounded-md hover:bg-[#cf5600] disabled:opacity-50 whitespace-nowrap"
              >
                {askingAi ? '...' : t.askBtn}
              </button>
            </div>
          </form>

          {voiceMessage && (
            <div
              className={`mt-3 p-3 rounded border text-xs ${
                voiceError
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {voiceMessage}
            </div>
          )}

          {quickAnswer && (
            <div className="mt-4 p-4 bg-white border border-slate-300 rounded-md text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
              {quickAnswer}
            </div>
          )}
        </section>
      </main>

      {/* Traditional Government Portal Footer */}
      <footer className="bg-[#0B3B6E] text-white border-t-4 border-[#E86100] mt-8">
        <div className="max-w-6xl mx-auto px-4 py-6 text-center space-y-2">
          <p className="font-display text-sm font-bold">{t.footerLabel}</p>
          <p className="text-xs text-blue-100 max-w-3xl mx-auto leading-relaxed">{t.disclaimer}</p>
        </div>
      </footer>
    </div>
  );
}
