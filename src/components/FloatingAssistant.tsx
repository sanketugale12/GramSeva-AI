import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Loader2, Mic, Square, Send, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { TRANSLATIONS } from '../i18n/translations';
import { api, extractApiError } from '../services/api';

export function FloatingAssistant() {
  const { language } = useAuth();
  const t = TRANSLATIONS[language];

  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [sources, setSources] = useState<Array<{ title: string; source_document: string }>>([]);
  const [loading, setLoading] = useState(false);

  const handleAsk = async (e?: React.FormEvent, overrideQ?: string) => {
    if (e) e.preventDefault();
    const q = (overrideQ ?? question).trim();
    if (!q) return;
    setLoading(true);
    try {
      const res = await api.post<{
        answer: string;
        sources: Array<{ title: string; source_document: string }>;
      }>('/ai/chat', { question: q, language });
      setAnswer(res.data.answer);
      setSources(res.data.sources || []);
    } catch (err) {
      setAnswer(
        extractApiError(
          err,
          language === 'mr'
            ? 'उत्तर मिळवताना अडचण आली. कृपया पुन्हा प्रयत्न करा.'
            : language === 'hi'
              ? 'उत्तर प्राप्त करने में समस्या आई। कृपया पुनः प्रयास करें।'
              : 'Unable to fetch an answer. Please try again.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const { isRecording, isTranscribing, voiceMessage, voiceError, toggleVoice, clearVoiceMessage } =
    useVoiceInput({
      language,
      onTranscript: (spoken) => {
        setQuestion(spoken);
        void handleAsk(undefined, spoken);
      },
    });

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {open && (
        <div
          className="mb-3 w-[calc(100vw-2rem)] sm:w-96 bg-white border-2 border-[#0B3B6E] rounded-lg shadow-xl overflow-hidden"
          role="dialog"
          aria-label={t.aiBoxTitle}
        >
          <div className="bg-[#0B3B6E] text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-amber-300" />
              <span className="font-semibold text-sm">{t.aiBoxTitle}</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded hover:bg-blue-900"
              aria-label="Close assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3 max-h-80 overflow-y-auto bg-[#F3F5F8]">
            <p className="text-xs text-slate-700 leading-relaxed">{t.aiBoxPrompt}</p>

            {voiceMessage && (
              <div
                className={`p-2 rounded border text-xs ${
                  voiceError
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                {voiceMessage}
              </div>
            )}

            {loading && (
              <p className="text-xs text-[#0B3B6E] font-medium">
                {language === 'mr'
                  ? 'माहिती शोधत आहे...'
                  : language === 'hi'
                    ? 'जानकारी खोज रहे हैं...'
                    : 'Searching Khairee Pannase knowledge base...'}
              </p>
            )}

            {answer && (
              <div className="bg-white border border-slate-200 rounded-md p-3 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                {answer}
                {sources.length > 0 && (
                  <p className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                    {language === 'mr' ? 'संदर्भ: ' : language === 'hi' ? 'संदर्भ: ' : 'Sources: '}
                    {sources.map((s) => s.title).join(', ')}
                  </p>
                )}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              clearVoiceMessage();
              void handleAsk(e);
            }}
            className="p-3 bg-white border-t border-slate-200 space-y-2"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={t.aiBoxPlaceholder}
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
              />
              <button
                type="button"
                onClick={() => void toggleVoice()}
                disabled={isTranscribing || loading}
                title={t.voicePrompt}
                aria-label={t.voicePrompt}
                className={`px-3 py-2 rounded-md border transition-colors disabled:opacity-50 ${
                  isRecording
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-slate-100 text-[#0B3B6E] border-slate-300 hover:bg-slate-200'
                }`}
              >
                {isTranscribing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isRecording ? (
                  <Square className="w-4 h-4 fill-current" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>
              <button
                type="submit"
                disabled={loading || isRecording || isTranscribing || !question.trim()}
                className="px-3.5 py-2 bg-[#E86100] text-white rounded-md hover:bg-[#cf5600] disabled:opacity-50"
                aria-label={t.askBtn}
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-between items-center text-xs">
              <button
                type="button"
                onClick={() => void toggleVoice()}
                disabled={isTranscribing || loading}
                className="text-[#0B3B6E] hover:underline font-medium disabled:opacity-50"
              >
                {isRecording
                  ? language === 'mr'
                    ? 'थांबवा व विचारा'
                    : language === 'hi'
                      ? 'रुकें और पूछें'
                      : 'Stop & ask'
                  : t.voicePrompt}
              </button>
              <Link to="/assistant" onClick={() => setOpen(false)} className="text-[#E86100] font-semibold hover:underline">
                {language === 'mr'
                  ? 'पूर्ण AI सहाय्यक उघडा →'
                  : language === 'hi'
                    ? 'पूरा AI सहायक खोलें →'
                    : 'Open full AI Assistant →'}
              </Link>
            </div>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-4 py-3 rounded-full bg-[#0B3B6E] text-white border-2 border-[#E86100] shadow-lg hover:bg-[#082D54] transition-colors text-sm font-semibold"
      >
        <Bot className="w-5 h-5 text-amber-300" />
        <span>{t.serviceCards.assistant.title}</span>
      </button>
    </div>
  );
}
