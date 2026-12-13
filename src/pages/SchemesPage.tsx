import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Landmark, Bot, CheckCircle2 } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { useAuth } from '../context/AuthContext';
import { TRANSLATIONS } from '../i18n/translations';
import { api } from '../services/api';
import type { GovernmentScheme } from '../types';

export function SchemesPage() {
  const { language } = useAuth();
  const t = TRANSLATIONS[language];
  const [schemes, setSchemes] = useState<GovernmentScheme[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get<{ schemes: GovernmentScheme[] }>('/schemes')
      .then((res) => {
        if (active) setSchemes(res.data.schemes || []);
      })
      .catch(() => {
        if (active) setSchemes([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col">
      <TopNav />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">
        <div className="bg-white border border-slate-200 rounded-lg p-6 mb-6">
          <div className="flex items-center gap-3">
            <Landmark className="w-7 h-7 text-[#0B3B6E]" />
            <div>
              <h1 className="font-display text-2xl font-bold text-[#0B3B6E]">
                {t.serviceCards.schemes.title}
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">{t.serviceCards.schemes.desc}</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-600 bg-[#EAF1F8] p-3 rounded border border-blue-200">
            {language === 'mr'
              ? 'टीप: पात्रता व अंतिम लाभाची खात्री ग्रामपंचायत कार्यालयात प्रत्यक्ष कागदपत्रांची पडताळणी करूनच केली जाते.'
              : language === 'hi'
                ? 'नोट: पात्रता और अंतिम लाभ की पुष्टि ग्राम पंचायत कार्यालय में दस्तावेजों के सत्यापन के बाद ही होती है।'
                : 'Note: Final scheme eligibility and benefits are verified directly at the Gram Panchayat office counter.'}
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-56 bg-white border border-slate-200 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : schemes.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-600">
            {language === 'mr'
              ? 'सध्या कोणतीही योजना नोंदवलेली नाही.'
              : language === 'hi'
                ? 'वर्तमान में कोई योजना दर्ज नहीं है।'
                : 'No government schemes are currently listed.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {schemes.map((s) => {
              const title = language === 'mr' ? s.title_mr || s.title_en : language === 'hi' ? s.title_hi || s.title_en : s.title_en;

              return (
                <div key={s.id} className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                      <span>{s.category}</span>
                      <span>{s.level}</span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-[#0B3B6E]">{title}</h2>
                    <p className="mt-2 text-sm text-slate-700 leading-relaxed">{s.benefits}</p>
                    <p className="mt-1.5 text-xs text-slate-600">{s.eligibility}</p>

                    <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-700 space-y-2">
                      <div>
                        <p className="flex items-center gap-1.5 font-bold text-[#0B3B6E]">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>{language === 'mr' ? 'आवश्यक कागदपत्रे:' : language === 'hi' ? 'आवश्यक दस्तावेज़:' : 'Required Documents:'}</span>
                        </p>
                        <ul className="list-disc pl-6 mt-1 space-y-0.5 text-slate-700">
                          {s.required_documents
                            .split(',')
                            .map((d) => d.trim())
                            .filter(Boolean)
                            .map((doc, i) => (
                              <li key={i}>{doc}</li>
                            ))}
                        </ul>
                      </div>
                      <p className="text-slate-500">
                        <strong>{language === 'mr' ? 'संपर्क विभाग: ' : language === 'hi' ? 'संपर्क विभाग: ' : 'Department / Desk: '}</strong>
                        {s.department} · {s.how_to_apply}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                    <Link
                      to="/login"
                      className="px-4 py-2 text-xs font-semibold bg-[#0B3B6E] text-white rounded-md hover:bg-[#082D54] whitespace-nowrap"
                    >
                      {language === 'mr' ? 'दाखला अर्ज करा' : language === 'hi' ? 'दस्तावेज़ आवेदन करें' : 'Apply for Supporting Certificate'}
                    </Link>
                    <Link
                      to="/assistant"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Bot className="w-3.5 h-3.5 text-[#E86100]" />
                      <span>{language === 'mr' ? 'AI ला विचारा' : language === 'hi' ? 'AI से पूछें' : 'Ask AI'}</span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
