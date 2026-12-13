import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Phone, Lock, Eye, EyeOff, CheckCircle2, ShieldCheck } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { useAuth } from '../context/AuthContext';
import { getWardOptions } from '../i18n/translations';
import { api, extractApiError } from '../services/api';
import type { AppLanguage } from '../types';

const SIGNUP_COPY = {
  mr: {
    pageTitle: 'नवीन नागरिक नोंदणी',
    subtitle: 'सर्व माहिती निवडलेल्या मराठी भाषेत भरा. मोबाईल क्रमांकावर OTP पडताळणी होईल.',
    nameLabel: 'पूर्ण नाव *',
    namePlaceholder: 'उदा. अंजली कुलकर्णी',
    emailLabel: 'ईमेल *',
    emailPlaceholder: 'anjali@example.com',
    phoneLabel: '१० अंकी मोबाईल नंबर *',
    phonePlaceholder: '9823011201',
    sendOtpBtn: 'OTP पाठवा',
    verifyOtpBtn: 'पडताळा',
    otpPlaceholder: '६ अंकी OTP टाका',
    verifiedBadge: 'मोबाईल नंबर सत्यापित ✓',
    changePhone: 'बदला',
    otpSmsSent: 'SMS OTP पाठवला:',
    otpPreviewLabel: 'पडताळणी OTP (लोकल मोड):',
    otpValidFor: 'वैधता:',
    otpAutoSentMsg: 'तुमच्या मोबाईल नंबरवर ६ अंकी OTP पाठवला आहे. कृपया वरच्या बॉक्समध्ये OTP टाकून "नोंदणी करा" दाबा.',
    wardLabel: 'प्रभाग',
    langLabel: 'भाषा',
    passwordLabel: 'पासवर्ड (किमान ८ अक्षरे) *',
    confirmPasswordLabel: 'पासवर्ड पुन्हा टाका *',
    submitBtn: 'नोंदणी करा',
    submittingBtn: 'नोंदणी होत आहे...',
    haveAccount: 'आधीच खाते आहे?',
    loginLink: 'लॉगिन करा →',
    nameError: 'कृपया किमान २ अक्षरांचे पूर्ण नाव टाका.',
    emailError: 'कृपया वैध ईमेल पत्ता टाका.',
    phoneError: 'कृपया वैध १० अंकी मोबाईल नंबर टाका.',
    otpFormatError: 'कृपया मोबाईलवर आलेला ६ अंकी OTP टाका.',
    pwLengthError: 'पासवर्ड किमान ८ अक्षरांचा असणे आवश्यक आहे.',
    mismatchError: 'दोन्ही पासवर्ड सारखे नाहीत.',
    genericError: 'नोंदणी करताना त्रुटी आली.',
  },
  hi: {
    pageTitle: 'नया नागरिक पंजीकरण',
    subtitle: 'सभी जानकारी हिंदी में भरें। आपके मोबाइल नंबर पर OTP सत्यापन किया जाएगा।',
    nameLabel: 'पूरा नाम *',
    namePlaceholder: 'उदा. अंजलि कुलकर्णी',
    emailLabel: 'ईमेल *',
    emailPlaceholder: 'anjali@example.com',
    phoneLabel: '10 अंकों का मोबाइल नंबर *',
    phonePlaceholder: '9823011201',
    sendOtpBtn: 'OTP भेजें',
    verifyOtpBtn: 'सत्यापित करें',
    otpPlaceholder: '6 अंक OTP लिखें',
    verifiedBadge: 'मोबाइल नंबर सत्यापित ✓',
    changePhone: 'बदलें',
    otpSmsSent: 'SMS OTP भेजा गया:',
    otpPreviewLabel: 'सत्यापन OTP (लोकल मोड):',
    otpValidFor: 'वैधता:',
    otpAutoSentMsg: 'आपके मोबाइल नंबर पर 6 अंकों का OTP भेजा गया है। कृपया ऊपर बॉक्स में OTP डालकर "पंजीकरण करें" दबाएं।',
    wardLabel: 'वार्ड',
    langLabel: 'भाषा',
    passwordLabel: 'पासवर्ड (न्यूनतम 8 अक्षर) *',
    confirmPasswordLabel: 'पासवर्ड दोबारा लिखें *',
    submitBtn: 'पंजीकरण करें',
    submittingBtn: 'पंजीकरण हो रहा है...',
    haveAccount: 'पहले से खाता है?',
    loginLink: 'लॉगिन करें →',
    nameError: 'कृपया कम से कम 2 अक्षरों का पूरा नाम दर्ज करें।',
    emailError: 'कृपया वैध ईमेल पता दर्ज करें।',
    phoneError: 'कृपया वैध 10 अंकों का मोबाइल नंबर दर्ज करें।',
    otpFormatError: 'कृपया मोबाइल पर प्राप्त 6 अंकों का OTP दर्ज करें।',
    pwLengthError: 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।',
    mismatchError: 'दोनों पासवर्ड मेल नहीं खाते।',
    genericError: 'पंजीकरण करते समय त्रुटि आई।',
  },
  en: {
    pageTitle: 'Sign Up',
    subtitle: 'Complete your details below. Your 10-digit mobile number will be verified by OTP.',
    nameLabel: 'Full Name *',
    namePlaceholder: 'e.g. Anjali Kulkarni',
    emailLabel: 'Email *',
    emailPlaceholder: 'anjali@example.com',
    phoneLabel: '10-Digit Mobile Number *',
    phonePlaceholder: '9823011201',
    sendOtpBtn: 'Send OTP',
    verifyOtpBtn: 'Verify OTP',
    otpPlaceholder: 'Enter 6-digit OTP',
    verifiedBadge: 'Mobile Verified ✓',
    changePhone: 'Change',
    otpSmsSent: 'SMS OTP sent to:',
    otpPreviewLabel: 'Verification OTP (local mode):',
    otpValidFor: 'Expires in:',
    otpAutoSentMsg: 'A 6-digit OTP has been sent to your mobile. Enter it above and click Sign Up to finish.',
    wardLabel: 'Ward',
    langLabel: 'Language',
    passwordLabel: 'Password (min 8 characters) *',
    confirmPasswordLabel: 'Confirm Password *',
    submitBtn: 'Sign Up',
    submittingBtn: 'Creating account...',
    haveAccount: 'Already have an account?',
    loginLink: 'Sign In →',
    nameError: 'Please enter your full name (at least 2 characters).',
    emailError: 'Please enter a valid email address.',
    phoneError: 'Please enter a valid 10-digit mobile number.',
    otpFormatError: 'Please enter the 6-digit OTP sent to your mobile.',
    pwLengthError: 'Password must be at least 8 characters long.',
    mismatchError: 'Passwords do not match.',
    genericError: 'Registration failed.',
  },
} as const;

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function RegisterPage() {
  const { register, language, setLanguage } = useAuth();
  const navigate = useNavigate();
  const c = SIGNUP_COPY[language] || SIGNUP_COPY.mr;
  const wardOptions = getWardOptions(language);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    preferred_language: language as AppLanguage,
    village_name: 'Khairee Pannase Gram Panchayat',
    ward_number: 'Ward 1',
    address: '',
  });
  const [showPassword, setShowPassword] = useState(false);

  // Real-time Mobile OTP verification states
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [maskedPhone, setMaskedPhone] = useState('');
  const [deliveredViaSms, setDeliveredViaSms] = useState(false);
  const [previewOtp, setPreviewOtp] = useState('');
  const [expirySec, setExpirySec] = useState(0);
  const [resendSec, setResendSec] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [phoneVerificationToken, setPhoneVerificationToken] = useState('');

  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setForm((prev) => ({ ...prev, preferred_language: language }));
  }, [language]);

  useEffect(() => {
    if (expirySec <= 0 && resendSec <= 0) return;
    const id = setInterval(() => {
      setExpirySec((prev) => (prev > 0 ? prev - 1 : 0));
      setResendSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [expirySec > 0, resendSec > 0]);

  const requestOtpForDigits = async (digits: string) => {
    setSendingOtp(true);
    try {
      const res = await api.post<{
        sent: boolean;
        maskedPhone: string;
        expiresInSeconds: number;
        deliveredViaSms: boolean;
        preview_otp?: string;
      }>('/auth/mobile-otp/request', {
        phone: digits,
        purpose: 'register',
      });
      setOtpSent(true);
      setOtpCode('');
      setMaskedPhone(res.data.maskedPhone);
      setDeliveredViaSms(Boolean(res.data.deliveredViaSms));
      setPreviewOtp(res.data.preview_otp || '');
      setExpirySec(res.data.expiresInSeconds || 300);
      setResendSec(25);
      return true;
    } catch (err) {
      setError(extractApiError(err, c.genericError));
      return false;
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSendOtp = async () => {
    setError('');
    setInfoMsg('');
    const digits = form.phone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) {
      setError(c.phoneError);
      return;
    }
    await requestOtpForDigits(digits);
  };

  const verifyOtpForDigits = async (digits: string, cleanOtp: string): Promise<string | null> => {
    setVerifyingOtp(true);
    try {
      const res = await api.post<{ verified: boolean; phone_verification_token: string }>(
        '/auth/register-otp/verify',
        { phone: digits, otp: cleanOtp }
      );
      setPhoneVerificationToken(res.data.phone_verification_token);
      setOtpSent(false);
      return res.data.phone_verification_token;
    } catch (err) {
      setError(extractApiError(err, c.genericError));
      return null;
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    setInfoMsg('');
    const digits = form.phone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) {
      setError(c.phoneError);
      return;
    }
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError(c.otpFormatError);
      return;
    }
    await verifyOtpForDigits(digits, otpCode.trim());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    if (form.full_name.trim().length < 2) {
      setError(c.nameError);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError(c.emailError);
      return;
    }
    const digits = form.phone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) {
      setError(c.phoneError);
      return;
    }
    if (form.password.length < 8) {
      setError(c.pwLengthError);
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError(c.mismatchError);
      return;
    }

    let tokenToUse = phoneVerificationToken;

    // Seamless submit flow: if user hasn't clicked "Send OTP" yet, automatically send OTP now
    if (!tokenToUse && !otpSent) {
      const ok = await requestOtpForDigits(digits);
      if (ok) {
        setInfoMsg(c.otpAutoSentMsg);
      }
      return;
    }

    // If OTP box is open and user entered 6 digits, verify OTP automatically and finish registration
    if (!tokenToUse && otpSent) {
      if (!/^\d{6}$/.test(otpCode.trim())) {
        setError(c.otpFormatError);
        return;
      }
      const verifiedToken = await verifyOtpForDigits(digits, otpCode.trim());
      if (!verifiedToken) return;
      tokenToUse = verifiedToken;
    }

    setSubmitting(true);
    try {
      await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: digits,
        phone_verification_token: tokenToUse,
        password: form.password,
        preferred_language: form.preferred_language,
        village_name: form.village_name,
        ward_number: form.ward_number,
        address: form.address,
      });
      navigate('/');
    } catch (err) {
      setError(extractApiError(err, c.genericError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col">
      <TopNav />

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="max-w-lg w-full bg-white border border-slate-300 rounded-lg overflow-hidden">
          <div className="bg-[#0B3B6E] px-6 py-4 border-b-4 border-[#E86100]">
            <h1 className="font-display text-xl font-bold text-white">{c.pageTitle}</h1>
            <p className="mt-1 text-xs text-slate-200">{c.subtitle}</p>
          </div>

          <div className="p-6">
            {error && (
              <div
                className="mb-4 p-3 rounded-md bg-red-50 border border-red-300 text-sm text-red-800"
                role="alert"
              >
                {error}
              </div>
            )}

            {infoMsg && (
              <div
                className="mb-4 p-3 rounded-md bg-[#EAF1F8] border border-blue-200 text-sm text-[#0B3B6E]"
                role="status"
              >
                {infoMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.nameLabel}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reg-name"
                    type="text"
                    autoComplete="name"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    placeholder={c.namePlaceholder}
                    className="w-full pl-10 pr-4 py-2.5 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.emailLabel}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder={c.emailPlaceholder}
                    className="w-full pl-10 pr-4 py-2.5 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                  />
                </div>
              </div>

              {/* Mobile Number + Real-Time OTP Verification */}
              <div className="space-y-2.5">
                <label htmlFor="reg-phone" className="block text-sm font-semibold text-slate-800">
                  {c.phoneLabel}
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-phone"
                      type="tel"
                      disabled={Boolean(phoneVerificationToken)}
                      autoComplete="tel"
                      value={form.phone}
                      onChange={(e) => {
                        setForm({ ...form, phone: e.target.value });
                        setPhoneVerificationToken('');
                        setOtpSent(false);
                        setInfoMsg('');
                      }}
                      placeholder={c.phonePlaceholder}
                      className="w-full pl-10 pr-4 py-2.5 text-base font-mono tabular-nums border border-slate-400 rounded-md disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                    />
                  </div>
                  {phoneVerificationToken ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPhoneVerificationToken('');
                        setOtpSent(false);
                        setOtpCode('');
                      }}
                      className="px-3.5 py-2.5 text-xs font-semibold text-[#0B3B6E] border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                    >
                      {c.changePhone}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={sendingOtp || (otpSent && resendSec > 0)}
                      onClick={() => void handleSendOtp()}
                      className="px-4 py-2.5 text-sm font-semibold bg-[#0B3B6E] text-white rounded-md hover:bg-[#082D54] disabled:opacity-50 whitespace-nowrap tabular-nums"
                    >
                      {sendingOtp ? '...' : otpSent && resendSec > 0 ? `${resendSec}s` : c.sendOtpBtn}
                    </button>
                  )}
                </div>

                {phoneVerificationToken && (
                  <div className="p-2.5 rounded-md bg-emerald-50 border border-emerald-300 text-xs font-semibold text-emerald-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>{c.verifiedBadge}</span>
                  </div>
                )}

                {otpSent && !phoneVerificationToken && (
                  <div className="p-3 rounded-md bg-[#EAF1F8] border border-blue-200 space-y-2.5">
                    <div className="text-xs text-slate-800 space-y-0.5">
                      {deliveredViaSms ? (
                        <p className="flex items-center gap-1.5 font-semibold text-[#0B3B6E]">
                          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>
                            {c.otpSmsSent} <span className="font-mono">{maskedPhone}</span>
                          </span>
                        </p>
                      ) : (
                        <p className="font-semibold text-[#0B3B6E]">
                          {c.otpPreviewLabel}{' '}
                          <span className="font-mono text-sm tracking-widest text-[#E86100] tabular-nums">
                            {previewOtp}
                          </span>
                        </p>
                      )}
                      {expirySec > 0 && (
                        <p className="text-slate-600 font-mono tabular-nums">
                          {c.otpValidFor} {formatTimer(expirySec)}
                        </p>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder={c.otpPlaceholder}
                        aria-label={c.otpPlaceholder}
                        className="flex-1 px-3 py-2 text-sm font-mono tracking-widest tabular-nums bg-white border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                      />
                      <button
                        type="button"
                        disabled={verifyingOtp || otpCode.length !== 6}
                        onClick={() => void handleVerifyOtp()}
                        className="px-4 py-2 text-sm font-bold bg-[#E86100] text-white rounded-md hover:bg-[#cf5600] disabled:opacity-50 whitespace-nowrap"
                      >
                        {verifyingOtp ? '...' : c.verifyOtpBtn}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-ward" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {c.wardLabel}
                  </label>
                  <select
                    id="reg-ward"
                    value={form.ward_number}
                    onChange={(e) => setForm({ ...form, ward_number: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                  >
                    {wardOptions.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="reg-lang" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {c.langLabel}
                  </label>
                  <select
                    id="reg-lang"
                    value={form.preferred_language}
                    onChange={(e) => {
                      const nextLang = e.target.value as AppLanguage;
                      setForm({ ...form, preferred_language: nextLang });
                      setLanguage(nextLang);
                    }}
                    className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                  >
                    <option value="mr">मराठी (Marathi)</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                    <option value="en">English</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-pw" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {c.passwordLabel}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-pw"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="w-full pl-10 pr-11 py-2.5 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="reg-pw-confirm" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {c.confirmPasswordLabel}
                  </label>
                  <input
                    id="reg-pw-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-md bg-red-50 border border-red-300 text-xs text-red-800" role="alert">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || sendingOtp || verifyingOtp}
                className="w-full py-3.5 px-4 text-base font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600] disabled:opacity-60 transition-colors"
              >
                {submitting || sendingOtp || verifyingOtp ? c.submittingBtn : c.submitBtn}
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span>{c.haveAccount}</span>
              <Link to="/login" className="font-semibold text-[#0B3B6E] hover:underline">
                {c.loginLink}
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
