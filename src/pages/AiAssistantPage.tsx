import React, { useState } from 'react';
import { Bot, FileText, Copy, Download, Send, BookOpen, Check, Mic, Square, Loader2 } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { useAuth } from '../context/AuthContext';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { getWardOptions, TRANSLATIONS } from '../i18n/translations';
import { api, extractApiError } from '../services/api';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  sources?: Array<{ title: string; source_document: string; category: string }>;
  provider?: string;
}

const SAMPLE_QUESTIONS_BY_LANG: Record<'mr' | 'hi' | 'en', string[]> = {
  mr: [
    'निवास प्रमाणपत्रासाठी कोणती कागदपत्रे लागतात?',
    'जन्म व मृत्यू दाखला कसा मिळवावा?',
    'खैरी पन्नासे ग्रामपंचायत कार्यालय व घरपट्टी / ८अ माहिती सांगा.',
    'पाणीपुरवठा, पथदिवे व रस्ते तक्रार कशी नोंदवायची?',
    'घरकुल, लाडकी बहीण आणि शेतकरी योजनांची माहिती द्या.',
  ],
  hi: [
    'निवास प्रमाण पत्र के लिए कौन से दस्तावेज़ चाहिए?',
    'जन्म और मृत्यु प्रमाण पत्र कैसे बनवाएं?',
    'खैरी पन्नासे ग्राम पंचायत कार्यालय समय और नमूना 8A की जानकारी दें।',
    'पानी, स्ट्रीट लाइट और सड़क की शिकायत कैसे दर्ज करें?',
    'आवास (घरकुल), किसान और पेंशन योजनाओं की जानकारी बताएं।',
  ],
  en: [
    'What documents are required for a residence certificate?',
    'How do I apply for a birth or death certificate?',
    'What are Khairee Pannase Gram Panchayat office timings & Namuna 8A rules?',
    'How do I submit a water supply or street light complaint?',
    'Tell me about PMAY Gharkul, MGNREGA, and PM-KISAN schemes.',
  ],
};

export function AiAssistantPage() {
  const { language, user } = useAuth();
  const t = TRANSLATIONS[language];

  const [activeMode, setActiveMode] = useState<'chat' | 'drafter'>('chat');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [asking, setAsking] = useState(false);
  const [chatError, setChatError] = useState('');

  const [draftForm, setDraftForm] = useState({
    application_type: 'Residence Certificate Request',
    applicant_name: user?.full_name || '',
    village_name: 'Khairee Pannase Gram Panchayat',
    ward_number: 'Ward 2',
    phone: user?.phone || '',
    details: '',
  });
  const [generatedDraft, setGeneratedDraft] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [copied, setCopied] = useState(false);

  const sendQuestion = async (qText: string, langOverride?: 'en' | 'mr' | 'hi') => {
    const clean = qText.trim();
    if (!clean) return;
    const activeLang = langOverride || language;
    setChatError('');
    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setQuestion('');
    setAsking(true);

    try {
      const res = await api.post<{
        answer: string;
        sources: Array<{ title: string; source_document: string; category: string }>;
        provider: string;
      }>('/ai/chat', { question: clean, language: activeLang });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.data.answer,
          sources: res.data.sources,
          provider: res.data.provider,
        },
      ]);
    } catch (err) {
      setChatError(extractApiError(err, 'सहाय्यकाशी संपर्क होऊ शकला नाही.'));
    } finally {
      setAsking(false);
    }
  };

  const { isRecording, isTranscribing, voiceMessage, voiceError, toggleVoice, clearVoiceMessage } =
    useVoiceInput({
      language,
      onTranscript: (spoken) => {
        void sendQuestion(spoken, language);
      },
    });

  const handleGenerateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setDraftError('');
    if (draftForm.applicant_name.trim().length < 2) {
      setDraftError(
        language === 'mr'
          ? 'कृपया अर्जदाराचे पूर्ण नाव टाका.'
          : language === 'hi'
            ? 'कृपया आवेदक का पूरा नाम दर्ज करें।'
            : 'Please enter the applicant name.'
      );
      return;
    }
    if (draftForm.details.trim().length < 3) {
      setDraftError(
        language === 'mr'
          ? 'कृपया अर्जाचे कारण / थोडक्यात तपशील लिहा.'
          : language === 'hi'
            ? 'कृपया आवेदन का कारण / विवरण दर्ज करें।'
            : 'Please enter the application reason or details.'
      );
      return;
    }
    setDrafting(true);
    try {
      const res = await api.post<{ draft: string }>('/ai/generate-application', {
        ...draftForm,
        applicant_name: draftForm.applicant_name.trim(),
        details: draftForm.details.trim(),
        language,
      });
      setGeneratedDraft(res.data.draft);
    } catch (err) {
      setDraftError(extractApiError(err, 'अर्जाचा मसुदा तयार करता आला नाही.'));
    } finally {
      setDrafting(false);
    }
  };

  const copyDraft = async () => {
    if (!generatedDraft) return;
    await navigator.clipboard.writeText(generatedDraft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const downloadDraft = () => {
    if (!generatedDraft) return;
    const blob = new Blob([generatedDraft], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draftForm.application_type.toLowerCase().replace(/\s+/g, '_')}_draft.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col">
      <TopNav />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0B3B6E]">{t.assistantTitle}</h1>
            <p className="mt-1 text-sm text-slate-600">{t.assistantSubtitle}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveMode('chat')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md border ${
                activeMode === 'chat'
                  ? 'bg-[#0B3B6E] text-white border-[#0B3B6E]'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              <Bot className="w-4 h-4" />
              <span>
                {language === 'mr'
                  ? 'प्रश्नोत्तरे (AI मदत)'
                  : language === 'hi'
                    ? 'प्रश्नोत्तर (AI सहायता)'
                    : 'Service Q&A'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('drafter')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md border ${
                activeMode === 'drafter'
                  ? 'bg-[#0B3B6E] text-white border-[#0B3B6E]'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>{t.drafterTitle}</span>
            </button>
          </div>
        </div>

        {activeMode === 'chat' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <aside className="lg:col-span-4 space-y-4">
              <div className="bg-white border border-slate-300 rounded-lg p-5">
                <h2 className="font-display text-base font-bold text-[#0B3B6E]">
                  {language === 'mr'
                    ? 'नेहमी विचारले जाणारे प्रश्न'
                    : language === 'hi'
                      ? 'अक्सर पूछे जाने वाले प्रश्न'
                      : 'Common Questions'}
                </h2>
                <div className="mt-3 space-y-2">
                  {(SAMPLE_QUESTIONS_BY_LANG[language] || SAMPLE_QUESTIONS_BY_LANG.mr).map((qText, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        void sendQuestion(qText, language);
                      }}
                      className="w-full text-left p-3 rounded-md border border-slate-300 bg-[#FAFBFD] text-sm text-slate-800 hover:border-[#0B3B6E]"
                    >
                      {qText}
                    </button>
                  ))}
                </div>
              </div>
            </aside>

            <section className="lg:col-span-8 bg-white border border-slate-300 rounded-lg flex flex-col min-h-[480px]">
              <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[480px]">
                {messages.length === 0 && (
                  <div className="py-12 text-center text-slate-600">
                    <Bot className="w-10 h-10 text-[#0B3B6E] mx-auto mb-3" />
                    <p className="text-base font-bold text-[#0B3B6E]">{t.aiBoxTitle}</p>
                    <p className="text-sm text-slate-600 mt-1">{t.aiBoxPrompt}</p>
                  </div>
                )}

                {messages.map((m, idx) => (
                  <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[85%] rounded-lg p-4 text-sm leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[#0B3B6E] text-white'
                          : 'bg-[#FAFBFD] border border-slate-300 text-slate-900'
                      }`}
                    >
                      <div className="whitespace-pre-wrap">{m.text}</div>
                      {m.sources && m.sources.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200 text-xs text-slate-600">
                          <div className="flex items-center gap-1.5 font-semibold text-[#0B3B6E]">
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>
                              {language === 'mr'
                                ? 'संदर्भ दस्तऐवज'
                                : language === 'hi'
                                  ? 'संदर्भ दस्तावेज़'
                                  : 'Sources'}
                            </span>
                          </div>
                          <ul className="mt-1 space-y-0.5">
                            {m.sources.map((s, sIdx) => (
                              <li key={sIdx}>
                                {s.title} ({s.source_document})
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {asking && (
                  <p className="text-sm text-[#0B3B6E]">
                    {language === 'mr'
                      ? 'उत्तर तयार करत आहे...'
                      : language === 'hi'
                        ? 'उत्तर तैयार किया जा रहा है...'
                        : 'Preparing response...'}
                  </p>
                )}
              </div>

              {(chatError || voiceMessage) && (
                <div
                  className={`mx-5 mb-3 p-3 rounded border text-xs ${
                    chatError || voiceError
                      ? 'bg-red-50 border-red-300 text-red-800'
                      : 'bg-amber-50 border-amber-300 text-amber-900'
                  }`}
                >
                  {chatError || voiceMessage}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  clearVoiceMessage();
                  void sendQuestion(question);
                }}
                className="p-4 border-t border-slate-300 bg-[#FAFBFD] flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={t.aiBoxPlaceholder}
                  className="flex-1 px-4 py-3 text-base bg-white border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void toggleVoice()}
                    disabled={isTranscribing || asking}
                    className={`inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold rounded-md border whitespace-nowrap disabled:opacity-50 ${
                      isRecording
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-white text-[#0B3B6E] border-slate-400 hover:bg-slate-100'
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
                            ? 'थांबवा व पाठवा'
                            : language === 'hi'
                              ? 'रुकें और भेजें'
                              : 'Stop & send'
                          : t.voicePrompt}
                    </span>
                  </button>
                  <button
                    type="submit"
                    disabled={asking || isRecording || isTranscribing || !question.trim()}
                    className="inline-flex items-center gap-1.5 px-5 py-3 text-base font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600] disabled:opacity-50 whitespace-nowrap"
                  >
                    <Send className="w-4 h-4" />
                    <span>{t.askBtn}</span>
                  </button>
                </div>
              </form>
            </section>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleGenerateDraft} noValidate className="lg:col-span-5 bg-white border border-slate-300 rounded-lg p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0B3B6E]">{t.drafterTitle}</h2>
              {draftError && (
                <div className="p-3 rounded bg-red-50 border border-red-300 text-xs text-red-800">{draftError}</div>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">
                  {language === 'mr' ? 'अर्जाचा प्रकार' : language === 'hi' ? 'आवेदन प्रकार' : 'Application Type'}
                </label>
                <select
                  value={draftForm.application_type}
                  onChange={(e) => setDraftForm({ ...draftForm, application_type: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md bg-white"
                >
                  {[
                    { value: 'Residence Certificate Request', mr: 'निवास प्रमाणपत्र अर्ज', hi: 'निवास प्रमाण पत्र आवेदन', en: 'Residence Certificate Request' },
                    { value: 'Birth Certificate Request', mr: 'जन्म दाखला अर्ज', hi: 'जन्म प्रमाण पत्र आवेदन', en: 'Birth Certificate Request' },
                    { value: 'Death Certificate Request', mr: 'मृत्यू दाखला अर्ज', hi: 'मृत्यु प्रमाण पत्र आवेदन', en: 'Death Certificate Request' },
                    { value: 'Income Certificate Request', mr: 'उत्पन्न दाखला अर्ज', hi: 'आय प्रमाण पत्र आवेदन', en: 'Income Certificate Request' },
                    { value: 'Water Supply Complaint', mr: 'पाणीपुरवठा तक्रार', hi: 'जल आपूर्ति शिकायत', en: 'Water Supply Complaint' },
                    { value: 'Street Light Complaint', mr: 'पथदिवे तक्रार', hi: 'स्ट्रीट लाइट शिकायत', en: 'Street Light Complaint' },
                    { value: 'Road Repair Complaint', mr: 'रस्ता दुरुस्ती तक्रार', hi: 'सड़क मरम्मत शिकायत', en: 'Road Repair Complaint' },
                  ].map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt[language] || opt.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">
                  {language === 'mr' ? 'अर्जदाराचे नाव' : language === 'hi' ? 'आवेदक का नाम' : 'Applicant Name'}
                </label>
                <input
                  type="text"
                  value={draftForm.applicant_name}
                  onChange={(e) => setDraftForm({ ...draftForm, applicant_name: e.target.value })}
                  placeholder={language === 'mr' ? 'उदा. रमेश पाटील' : language === 'hi' ? 'उदा. रमेश पाटिल' : 'e.g. Ramesh Patil'}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1">
                    {language === 'mr' ? 'प्रभाग' : language === 'hi' ? 'वार्ड' : 'Ward'}
                  </label>
                  <select
                    value={draftForm.ward_number}
                    onChange={(e) => setDraftForm({ ...draftForm, ward_number: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md bg-white"
                  >
                    {getWardOptions(language).map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1">
                    {language === 'mr' ? 'मोबाईल' : language === 'hi' ? 'मोबाइल' : 'Mobile'}
                  </label>
                  <input
                    type="text"
                    value={draftForm.phone}
                    onChange={(e) => setDraftForm({ ...draftForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-base font-mono tabular-nums border border-slate-400 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">
                  {language === 'mr' ? 'अर्जाचे कारण / तपशील' : language === 'hi' ? 'आवेदन विवरण' : 'Reason / Details'}
                </label>
                <textarea
                  rows={4}
                  value={draftForm.details}
                  onChange={(e) => setDraftForm({ ...draftForm, details: e.target.value })}
                  placeholder={
                    language === 'mr'
                      ? 'दाखला किंवा तक्रारीचा थोडक्यात तपशील लिहा...'
                      : language === 'hi'
                        ? 'आवेदन या शिकायत का संक्षिप्त विवरण लिखें...'
                        : 'Describe your certificate or complaint request briefly...'
                  }
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
                />
              </div>

              <button
                type="submit"
                disabled={drafting}
                className="w-full py-3 px-4 text-base font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600] disabled:opacity-50"
              >
                {drafting ? '...' : t.generateDraftBtn}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white border border-slate-300 rounded-lg p-6 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <h3 className="font-display text-base font-bold text-[#0B3B6E]">
                  {language === 'mr'
                    ? 'अर्जाचा मसुदा (संपादन करण्यायोग्य)'
                    : language === 'hi'
                      ? 'आवेदन ड्राफ्ट (संपादन योग्य)'
                      : 'Generated Letter Draft (Editable)'}
                </h3>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!generatedDraft}
                    onClick={copyDraft}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>
                      {copied
                        ? language === 'mr'
                          ? 'कॉपी झाले'
                          : language === 'hi'
                            ? 'कॉपी हो गया'
                            : 'Copied'
                        : language === 'mr'
                          ? 'कॉपी करा'
                          : language === 'hi'
                            ? 'कॉपी करें'
                            : 'Copy'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!generatedDraft}
                    onClick={downloadDraft}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B3B6E] rounded-md hover:bg-[#082D54] disabled:opacity-40"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{language === 'mr' ? 'डाउनलोड (.txt)' : language === 'hi' ? 'डाउनलोड (.txt)' : 'Download (.txt)'}</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={15}
                value={generatedDraft}
                onChange={(e) => setGeneratedDraft(e.target.value)}
                placeholder={
                  language === 'mr'
                    ? 'तयार झालेला अर्जाचा मसुदा येथे दिसेल...'
                    : language === 'hi'
                      ? 'तैयार आवेदन ड्राफ्ट यहाँ दिखाई देगा...'
                      : 'Generated application draft will appear here...'
                }
                className="mt-4 flex-1 w-full p-4 text-sm font-mono bg-[#FAFBFD] border border-slate-300 rounded-md"
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
