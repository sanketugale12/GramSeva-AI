import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { useAuth } from '../context/AuthContext';
import { api, extractApiError } from '../services/api';
import type { UserRole } from '../types';

type PortalMode = 'citizen' | 'admin';
type AuthView = 'email' | 'mobile' | 'forgot' | 'claim-admin';
type ResetMethod = 'email' | 'otp';

const COPY = {
  mr: {
    citizenPortalTab: 'नागरिक लॉगिन',
    adminPortalTab: 'प्रशासन लॉगिन',
    citizenHeaderTitle: 'नागरिक लॉगिन',
    citizenHeaderSub: 'तुमचे ग्रामपंचायत अर्ज, दाखले आणि तक्रारी पाहण्यासाठी लॉगिन करा.',
    adminHeaderTitle: 'प्रशासन / अधिकारी लॉगिन',
    adminHeaderSub: 'सरपंच, ग्रामसेवक व ग्रामपंचायत कर्मचाऱ्यांसाठी अधिकृत प्रवेश.',
    tabEmail: 'ईमेल व पासवर्ड',
    tabMobile: 'मोबाईल + OTP',
    mobileLabel: 'नोंदणीकृत १० अंकी मोबाईल नंबर *',
    sendOtpBtn: 'OTP पाठवा',
    verifyMobileBtn: 'OTP तपासा व लॉगिन करा',
    changeNumber: 'नंबर बदला',
    otpSentSms: 'तुमच्या मोबाईलवर रिअल-टाइम SMS OTP पाठवला आहे:',
    otpSentPreview: 'रिअल-टाइम पडताळणी OTP कोड (लोकल मोड):',
    otpExpiryLabel: 'कोड वैधता:',
    otpExpiredLabel: 'OTP मुदत संपली. कृपया पुन्हा पाठवा.',
    resendIn: 'पुन्हा पाठवा',
    emailLabel: 'ईमेल *',
    adminEmailLabel: 'प्रशासन ईमेल *',
    passwordLabel: 'पासवर्ड *',
    forgotLink: 'पासवर्ड विसरलात?',
    citizenLoginBtn: 'नागरिक लॉगिन करा',
    adminLoginBtn: 'प्रशासन लॉगिन करा',
    forgotTitle: 'पासवर्ड रीसेट (पडताळणी)',
    forgotHint: 'पासवर्ड बदलण्यासाठी ईमेल किंवा मोबाईल OTP पैकी एक पर्याय निवडा:',
    methodEmail: 'ईमेल पडताळणी',
    methodOtp: 'मोबाईल OTP',
    changeMethod: 'पद्धत / तपशील बदला',
    sendCodeBtn: 'पडताळणी कोड पाठवा',
    otpLabel: '६ अंकी पडताळणी कोड (OTP) *',
    newPasswordLabel: 'नवीन पासवर्ड (किमान ८ अक्षरे) *',
    confirmPasswordLabel: 'नवीन पासवर्ड पुन्हा टाका *',
    resetBtn: 'पासवर्ड बदला',
    resendBtn: 'पुन्हा पाठवा',
    backToLogin: 'लॉगिनवर परत जा',
    noAccount: 'नवीन नागरिक खाते हवे आहे?',
    createAccount: 'नोंदणी करा →',
    adminSetupBtn: 'प्रथम-वेळ Admin सेटअप करा',
    adminSetupTitle: 'प्रथम-वेळ Admin खाते सेटअप',
    adminSetupHint: 'ग्रामपंचायतीचे मुख्य Admin खाते येथे तयार करा.',
    invalidEmailError: 'कृपया वैध ईमेल पत्ता टाका.',
    invalidPhoneError: 'कृपया वैध १० अंकी मोबाईल नंबर टाका.',
    emptyPasswordError: 'कृपया पासवर्ड टाका.',
    shortPasswordError: 'नवीन पासवर्ड किमान ८ अक्षरांचा असावा.',
    mismatchError: 'नवीन पासवर्ड आणि पुष्टी पासवर्ड सारखे नाहीत.',
    otpFormatError: 'कृपया ६ अंकी पडताळणी कोड टाका.',
    resetSuccess: 'पासवर्ड बदलला आहे. कृपया नवीन पासवर्डने लॉगिन करा.',
    previewCodeLabel: 'पडताळणी कोड (लोकल मोड):',
    sentToLabel: 'कोड पाठवला:',
    emailCodeSentInfo: 'तुमच्या नोंदणीकृत ईमेलवर ६ अंकी पडताळणी कोड पाठवला आहे:',
  },
  hi: {
    citizenPortalTab: 'नागरिक लॉगिन',
    adminPortalTab: 'प्रशासन लॉगिन',
    citizenHeaderTitle: 'नागरिक लॉगिन',
    citizenHeaderSub: 'अपने आवेदन, प्रमाण पत्र और शिकायतों की स्थिति देखने के लिए लॉगिन करें।',
    adminHeaderTitle: 'प्रशासन / अधिकारी लॉगिन',
    adminHeaderSub: 'सरपंच, ग्राम सेवक एवं ग्राम पंचायत कर्मचारियों के लिए आधिकारिक पोर्टल।',
    tabEmail: 'ईमेल व पासवर्ड',
    tabMobile: 'मोबाइल + OTP',
    mobileLabel: 'पंजीकृत 10 अंकों का मोबाइल नंबर *',
    sendOtpBtn: 'OTP भेजें',
    verifyMobileBtn: 'OTP सत्यापित करें व लॉगिन करें',
    changeNumber: 'नंबर बदलें',
    otpSentSms: 'आपके मोबाइल पर रियल-टाइम SMS OTP भेजा गया है:',
    otpSentPreview: 'रियल-टाइम सत्यापन OTP कोड (लोकल मोड):',
    otpExpiryLabel: 'कोड वैधता:',
    otpExpiredLabel: 'OTP समय समाप्त। कृपया पुनः भेजें।',
    resendIn: 'पुनः भेजें',
    emailLabel: 'ईमेल *',
    adminEmailLabel: 'प्रशासन ईमेल *',
    passwordLabel: 'पासवर्ड *',
    forgotLink: 'पासवर्ड भूल गए?',
    citizenLoginBtn: 'नागरिक लॉगिन करें',
    adminLoginBtn: 'प्रशासन लॉगिन करें',
    forgotTitle: 'पासवर्ड रीसेट (सत्यापन)',
    forgotHint: 'पासवर्ड बदलने के लिए ईमेल या मोबाइल OTP में से कोई एक विकल्प चुनें:',
    methodEmail: 'ईमेल सत्यापन',
    methodOtp: 'मोबाइल OTP',
    changeMethod: 'विकल्प / विवरण बदलें',
    sendCodeBtn: 'सत्यापन कोड भेजें',
    otpLabel: '6 अंकों का सत्यापन कोड (OTP) *',
    newPasswordLabel: 'नया पासवर्ड (न्यूनतम 8 अक्षर) *',
    confirmPasswordLabel: 'नया पासवर्ड दोबारा लिखें *',
    resetBtn: 'पासवर्ड बदलें',
    resendBtn: 'पुनः भेजें',
    backToLogin: 'लॉगिन पर वापस जाएं',
    noAccount: 'नया नागरिक खाता चाहिए?',
    createAccount: 'पंजीकरण करें →',
    adminSetupBtn: 'प्रथम-बार Admin सेटअप करें',
    adminSetupTitle: 'प्रथम-बार Admin खाता सेटअप',
    adminSetupHint: 'ग्राम पंचायत का मुख्य Admin खाता यहां बनाएं।',
    invalidEmailError: 'कृपया वैध ईमेल पता दर्ज करें।',
    invalidPhoneError: 'कृपया वैध 10 अंकों का मोबाइल नंबर दर्ज करें।',
    emptyPasswordError: 'कृपया पासवर्ड दर्ज करें।',
    shortPasswordError: 'नया पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।',
    mismatchError: 'नया पासवर्ड और पुष्टि पासवर्ड मेल नहीं खाते।',
    otpFormatError: 'कृपया 6 अंकों का सत्यापन कोड दर्ज करें।',
    resetSuccess: 'पासवर्ड बदल गया है। कृपया नए पासवर्ड से लॉगिन करें।',
    previewCodeLabel: 'सत्यापन कोड (लोकल मोड):',
    sentToLabel: 'कोड भेजा गया:',
    emailCodeSentInfo: 'आपके पंजीकृत ईमेल पर 6 अंकों का सत्यापन कोड भेजा गया है:',
  },
  en: {
    citizenPortalTab: 'Citizen Login',
    adminPortalTab: 'Admin Login',
    citizenHeaderTitle: 'Citizen Login',
    citizenHeaderSub: 'Sign in to submit requests, upload documents, and track applications.',
    adminHeaderTitle: 'Admin / Staff Login',
    adminHeaderSub: 'Authorized sign-in for Sarpanch, Panchayat Admin, and Office Staff.',
    tabEmail: 'Email & Password',
    tabMobile: 'Mobile + OTP',
    mobileLabel: 'Registered 10-Digit Mobile Number *',
    sendOtpBtn: 'Send OTP',
    verifyMobileBtn: 'Verify OTP & Sign In',
    changeNumber: 'Change Number',
    otpSentSms: 'Real-time SMS OTP sent to:',
    otpSentPreview: 'Real-time verification OTP code (local mode):',
    otpExpiryLabel: 'Expires in:',
    otpExpiredLabel: 'OTP expired. Please resend a new code.',
    resendIn: 'Resend',
    emailLabel: 'Email *',
    adminEmailLabel: 'Admin Email *',
    passwordLabel: 'Password *',
    forgotLink: 'Forgot Password?',
    citizenLoginBtn: 'Citizen Sign In',
    adminLoginBtn: 'Admin Sign In',
    forgotTitle: 'Reset Password',
    forgotHint: 'Choose Email verification or Mobile SMS OTP to reset your password:',
    methodEmail: 'Email Verification',
    methodOtp: 'Mobile OTP',
    changeMethod: 'Change Method / Details',
    sendCodeBtn: 'Send Verification Code',
    otpLabel: '6-Digit Verification Code (OTP) *',
    newPasswordLabel: 'New Password (min 8 characters) *',
    confirmPasswordLabel: 'Confirm New Password *',
    resetBtn: 'Reset Password',
    resendBtn: 'Resend',
    backToLogin: 'Back to Sign In',
    noAccount: 'New citizen?',
    createAccount: 'Sign Up →',
    adminSetupBtn: 'First-Run Admin Setup',
    adminSetupTitle: 'First-Run Admin Setup',
    adminSetupHint: 'Create the initial Gram Panchayat Admin account.',
    invalidEmailError: 'Please enter a valid email address.',
    invalidPhoneError: 'Please enter a valid 10-digit mobile number.',
    emptyPasswordError: 'Please enter your password.',
    shortPasswordError: 'New password must be at least 8 characters long.',
    mismatchError: 'Passwords do not match.',
    otpFormatError: 'Please enter the 6-digit verification code.',
    resetSuccess: 'Password updated. Please sign in with your new password.',
    previewCodeLabel: 'Verification Code (local mode):',
    sentToLabel: 'Code sent to:',
    emailCodeSentInfo: 'A 6-digit verification code has been issued for:',
  },
} as const;

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function LoginPage() {
  const { login, verifyMobileOtp, claimAdmin, adminClaimed, language } = useAuth();
  const navigate = useNavigate();
  const c = COPY[language] || COPY.mr;

  const [portalMode, setPortalMode] = useState<PortalMode>('citizen');
  const [view, setView] = useState<AuthView>('email');

  // Mobile + Real-Time OTP Login states
  const [phone, setPhone] = useState('');
  const [mobileOtpStep, setMobileOtpStep] = useState<1 | 2>(1);
  const [mobileOtp, setMobileOtp] = useState('');
  const [mobileMaskedPhone, setMobileMaskedPhone] = useState('');
  const [mobileDeliveryViaSms, setMobileDeliveryViaSms] = useState(false);
  const [mobilePreviewOtp, setMobilePreviewOtp] = useState('');
  const [mobileExpirySec, setMobileExpirySec] = useState(0);
  const [mobileResendSec, setMobileResendSec] = useState(0);

  // Email + Password Login states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot Password states (Email OR Mobile OTP)
  const [resetMethod, setResetMethod] = useState<ResetMethod>('email');
  const [resetStep, setResetStep] = useState<1 | 2>(1);
  const [resetEmail, setResetEmail] = useState('');
  const [resetPhone, setResetPhone] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [maskedTarget, setMaskedTarget] = useState('');
  const [resetDeliveredViaSms, setResetDeliveredViaSms] = useState(false);
  const [previewOtp, setPreviewOtp] = useState('');
  const [resetExpirySec, setResetExpirySec] = useState(0);
  const [resetResendSec, setResetResendSec] = useState(0);

  // First-Run Admin Claim states
  const [adminName, setAdminName] = useState('Shankar Khode');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (mobileExpirySec <= 0 && mobileResendSec <= 0 && resetExpirySec <= 0 && resetResendSec <= 0) return;
    const id = setInterval(() => {
      setMobileExpirySec((prev) => (prev > 0 ? prev - 1 : 0));
      setMobileResendSec((prev) => (prev > 0 ? prev - 1 : 0));
      setResetExpirySec((prev) => (prev > 0 ? prev - 1 : 0));
      setResetResendSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [mobileExpirySec > 0, mobileResendSec > 0, resetExpirySec > 0, resetResendSec > 0]);

  const routeByRole = (role: UserRole) => {
    if (role === 'admin') navigate('/admin');
    else if (role === 'staff') navigate('/staff');
    else navigate('/');
  };

  const switchPortalMode = (nextMode: PortalMode) => {
    setPortalMode(nextMode);
    setView('email');
    setMobileOtpStep(1);
    setMobileOtp('');
    setError('');
    setSuccessMsg('');
  };

  const handleRequestMobileOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setSuccessMsg('');
    const digits = phone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) {
      setError(c.invalidPhoneError);
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post<{
        sent: boolean;
        maskedPhone: string;
        expiresInSeconds: number;
        deliveredViaSms: boolean;
        preview_otp?: string;
      }>('/auth/mobile-otp/request', {
        phone: digits,
        purpose: 'login',
        portal: portalMode,
      });
      setMobileMaskedPhone(res.data.maskedPhone);
      setMobileDeliveryViaSms(Boolean(res.data.deliveredViaSms));
      setMobilePreviewOtp(res.data.preview_otp || '');
      setMobileExpirySec(res.data.expiresInSeconds || 300);
      setMobileResendSec(25);
      setMobileOtp('');
      setMobileOtpStep(2);
    } catch (err) {
      setError(extractApiError(err, c.invalidPhoneError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyMobileOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!/^\d{6}$/.test(mobileOtp.trim())) {
      setError(c.otpFormatError);
      return;
    }
    setSubmitting(true);
    try {
      const u = await verifyMobileOtp(phone.trim(), mobileOtp.trim(), portalMode);
      routeByRole(u.role);
    } catch (err) {
      setError(extractApiError(err, c.otpFormatError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(c.invalidEmailError);
      return;
    }
    if (!password) {
      setError(c.emptyPasswordError);
      return;
    }
    setSubmitting(true);
    try {
      const u = await login(email.trim(), password, portalMode);
      routeByRole(u.role);
    } catch (err) {
      setError(extractApiError(err, c.invalidEmailError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestResetOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (resetMethod === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
        setError(c.invalidEmailError);
        return;
      }
    } else {
      const digits = resetPhone.replace(/\D/g, '').slice(-10);
      if (digits.length !== 10) {
        setError(c.invalidPhoneError);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await api.post<{
        sent: boolean;
        method: string;
        maskedTarget: string;
        deliveredViaSms?: boolean;
        expiresInSeconds?: number;
        preview_otp?: string;
      }>('/auth/forgot-password/request', {
        method: resetMethod,
        email: resetMethod === 'email' ? resetEmail.trim() : '',
        phone: resetMethod === 'otp' ? resetPhone.replace(/\D/g, '').slice(-10) : '',
      });
      setMaskedTarget(res.data.maskedTarget || (resetMethod === 'email' ? resetEmail.trim() : resetPhone.trim()));
      setResetDeliveredViaSms(Boolean(res.data.deliveredViaSms));
      setPreviewOtp(res.data.preview_otp || '');
      setResetExpirySec(res.data.expiresInSeconds || 600);
      setResetResendSec(25);
      setResetOtp('');
      setResetStep(2);
    } catch (err) {
      setError(extractApiError(err, resetMethod === 'email' ? c.invalidEmailError : c.invalidPhoneError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!/^\d{6}$/.test(resetOtp.trim())) {
      setError(c.otpFormatError);
      return;
    }
    if (newPassword.length < 8) {
      setError(c.shortPasswordError);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError(c.mismatchError);
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/auth/forgot-password/reset', {
        method: resetMethod,
        email: resetMethod === 'email' ? resetEmail.trim() : '',
        phone: resetMethod === 'otp' ? resetPhone.replace(/\D/g, '').slice(-10) : '',
        otp: resetOtp.trim(),
        new_password: newPassword,
      });
      if (resetMethod === 'email' && resetEmail.trim()) {
        setEmail(resetEmail.trim());
      }
      setPassword('');
      setResetOtp('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPreviewOtp('');
      setResetStep(1);
      setView('email');
      setSuccessMsg(c.resetSuccess);
    } catch (err) {
      setError(extractApiError(err, c.otpFormatError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail.trim())) {
      setError(c.invalidEmailError);
      return;
    }
    if (adminPassword.length < 8) {
      setError(c.shortPasswordError);
      return;
    }
    setSubmitting(true);
    try {
      const u = await claimAdmin(adminName, adminEmail, adminPassword);
      routeByRole(u.role);
    } catch (err) {
      setError(extractApiError(err, 'Unable to configure admin account.'));
    } finally {
      setSubmitting(false);
    }
  };

  const openForgotView = () => {
    setError('');
    setSuccessMsg('');
    setResetEmail(email);
    setResetPhone(phone);
    setResetStep(1);
    setPreviewOtp('');
    setResetOtp('');
    setNewPassword('');
    setConfirmNewPassword('');
    setResetExpirySec(0);
    setResetResendSec(0);
    setView('forgot');
  };

  const headerTitle =
    view === 'forgot'
      ? c.forgotTitle
      : view === 'claim-admin'
        ? c.adminSetupTitle
        : portalMode === 'admin'
          ? c.adminHeaderTitle
          : c.citizenHeaderTitle;

  const headerSub =
    view === 'forgot'
      ? c.forgotHint
      : view === 'claim-admin'
        ? c.adminSetupHint
        : portalMode === 'admin'
          ? c.adminHeaderSub
          : c.citizenHeaderSub;

  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col">
      <TopNav />

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="max-w-md w-full bg-white border border-slate-300 rounded-lg overflow-hidden">
          <div className="bg-[#0B3B6E] px-6 py-4 border-b-4 border-[#E86100]">
            <h1 className="font-display text-xl font-bold text-white">{headerTitle}</h1>
            <p className="mt-1 text-xs text-slate-200">{headerSub}</p>
          </div>

          <div className="p-6">
            {/* Top Role Switcher: Citizen Login vs Admin Login */}
            {view !== 'forgot' && view !== 'claim-admin' && (
              <div className="mb-4 grid grid-cols-2 gap-1.5 p-1 bg-[#EAF1F8] rounded-md border border-blue-200">
                <button
                  type="button"
                  onClick={() => switchPortalMode('citizen')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-bold rounded transition-colors whitespace-nowrap ${
                    portalMode === 'citizen'
                      ? 'bg-[#E86100] text-white'
                      : 'text-[#0B3B6E] hover:bg-white'
                  }`}
                >
                  <UserIcon className="w-4 h-4 shrink-0" />
                  <span>{c.citizenPortalTab}</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchPortalMode('admin')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-bold rounded transition-colors whitespace-nowrap ${
                    portalMode === 'admin'
                      ? 'bg-[#0B3B6E] text-white'
                      : 'text-[#0B3B6E] hover:bg-white'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{c.adminPortalTab}</span>
                </button>
              </div>
            )}

            {/* Verification Method Tabs: Email+Password vs Mobile+OTP */}
            {(view === 'email' || view === 'mobile') && (
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F3F5F8] rounded-md border border-slate-300">
                <button
                  type="button"
                  onClick={() => {
                    setView('email');
                    setError('');
                    setSuccessMsg('');
                  }}
                  className={`flex items-center justify-center gap-2 py-2 px-3 text-xs sm:text-sm font-semibold rounded transition-colors whitespace-nowrap ${
                    view === 'email' ? 'bg-[#0B3B6E] text-white' : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>{c.tabEmail}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setView('mobile');
                    setError('');
                    setSuccessMsg('');
                  }}
                  className={`flex items-center justify-center gap-2 py-2 px-3 text-xs sm:text-sm font-semibold rounded transition-colors whitespace-nowrap ${
                    view === 'mobile' ? 'bg-[#0B3B6E] text-white' : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <Phone className="w-4 h-4 shrink-0" />
                  <span>{c.tabMobile}</span>
                </button>
              </div>
            )}

            {successMsg && (
              <div
                className="mt-4 p-3 rounded-md bg-emerald-50 border border-emerald-300 text-sm text-emerald-900 flex items-start gap-2"
                role="status"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {error && (
              <div className="mt-4 p-3 rounded-md bg-red-50 border border-red-300 text-sm text-red-800" role="alert">
                {error}
              </div>
            )}

            {view === 'email' && (
              <form onSubmit={handleEmailLogin} noValidate className="mt-5 space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {portalMode === 'admin' ? c.adminEmailLabel : c.emailLabel}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={portalMode === 'admin' ? 'admin@gramseva.gov.in' : 'you@example.com'}
                      className="w-full pl-10 pr-4 py-3 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="login-password" className="block text-sm font-semibold text-slate-800">
                      {c.passwordLabel}
                    </label>
                    <button
                      type="button"
                      onClick={openForgotView}
                      className="text-xs font-semibold text-[#E86100] hover:underline"
                    >
                      {c.forgotLink}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-11 py-3 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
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

                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full py-3.5 px-4 text-base font-bold text-white rounded-md disabled:opacity-60 transition-colors ${
                    portalMode === 'admin'
                      ? 'bg-[#0B3B6E] hover:bg-[#082D54]'
                      : 'bg-[#E86100] hover:bg-[#cf5600]'
                  }`}
                >
                  {submitting ? '...' : portalMode === 'admin' ? c.adminLoginBtn : c.citizenLoginBtn}
                </button>

                {portalMode === 'admin' && !adminClaimed && (
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setSuccessMsg('');
                        setView('claim-admin');
                      }}
                      className="text-xs font-semibold text-[#E86100] hover:underline"
                    >
                      {c.adminSetupBtn} →
                    </button>
                  </div>
                )}
              </form>
            )}

            {view === 'mobile' && (
              <div className="mt-5">
                {mobileOtpStep === 1 ? (
                  <form onSubmit={handleRequestMobileOtp} noValidate className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label htmlFor="mobile-phone" className="block text-sm font-semibold text-slate-800">
                          {c.mobileLabel}
                        </label>
                        <button
                          type="button"
                          onClick={openForgotView}
                          className="text-xs font-semibold text-[#E86100] hover:underline"
                        >
                          {c.forgotLink}
                        </button>
                      </div>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="mobile-phone"
                          type="tel"
                          autoComplete="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="9823011201"
                          className="w-full pl-10 pr-4 py-3 text-base font-mono tabular-nums border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className={`w-full py-3.5 px-4 text-base font-bold text-white rounded-md disabled:opacity-60 transition-colors ${
                        portalMode === 'admin'
                          ? 'bg-[#0B3B6E] hover:bg-[#082D54]'
                          : 'bg-[#E86100] hover:bg-[#cf5600]'
                      }`}
                    >
                      {submitting ? '...' : c.sendOtpBtn}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyMobileOtp} noValidate className="space-y-4">
                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setMobileOtpStep(1);
                          setMobileOtp('');
                          setError('');
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-[#0B3B6E] hover:underline"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>{c.changeNumber}</span>
                      </button>
                      <span className="font-mono text-slate-700 tabular-nums">{mobileMaskedPhone}</span>
                    </div>

                    <div className="p-3 rounded-md bg-[#EAF1F8] border border-blue-200 text-xs text-slate-800 space-y-1">
                      {mobileDeliveryViaSms ? (
                        <p className="flex items-center gap-1.5 font-semibold text-[#0B3B6E]">
                          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>
                            {c.otpSentSms} <span className="font-mono">{mobileMaskedPhone}</span>
                          </span>
                        </p>
                      ) : (
                        <p className="font-semibold text-[#0B3B6E]">
                          {c.otpSentPreview}{' '}
                          <span className="font-mono text-sm tracking-widest text-[#E86100] tabular-nums">
                            {mobilePreviewOtp}
                          </span>
                        </p>
                      )}
                      <p className={mobileExpirySec > 0 ? 'text-slate-600 font-mono tabular-nums' : 'text-red-700 font-semibold'}>
                        {mobileExpirySec > 0 ? `${c.otpExpiryLabel} ${formatTimer(mobileExpirySec)}` : c.otpExpiredLabel}
                      </p>
                    </div>

                    <div>
                      <label htmlFor="login-mobile-otp" className="block text-sm font-semibold text-slate-800 mb-1.5">
                        {c.otpLabel}
                      </label>
                      <input
                        id="login-mobile-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={mobileOtp}
                        onChange={(e) => setMobileOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full px-4 py-3 text-base font-mono tracking-widest tabular-nums border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                      />
                    </div>

                    <div className="flex gap-2.5">
                      <button
                        type="submit"
                        disabled={submitting || mobileExpirySec === 0}
                        className="flex-1 py-3.5 px-4 text-base font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600] disabled:opacity-60 transition-colors"
                      >
                        {submitting ? '...' : c.verifyMobileBtn}
                      </button>
                      <button
                        type="button"
                        disabled={submitting || mobileResendSec > 0}
                        onClick={() => void handleRequestMobileOtp()}
                        className="px-3.5 py-3 text-sm font-semibold text-[#0B3B6E] border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap tabular-nums"
                      >
                        {mobileResendSec > 0 ? `${c.resendIn} (${mobileResendSec}s)` : c.resendIn}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {view === 'forgot' && (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setView('email');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B6E] hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{c.backToLogin}</span>
                </button>

                {resetStep === 1 ? (
                  <form onSubmit={handleRequestResetOtp} noValidate className="space-y-4">
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F3F5F8] rounded-md border border-slate-300">
                      <button
                        type="button"
                        onClick={() => {
                          setResetMethod('email');
                          setError('');
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs sm:text-sm font-semibold rounded transition-colors whitespace-nowrap ${
                          resetMethod === 'email' ? 'bg-[#0B3B6E] text-white' : 'text-slate-700 hover:bg-white'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span>{c.methodEmail}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetMethod('otp');
                          setError('');
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs sm:text-sm font-semibold rounded transition-colors whitespace-nowrap ${
                          resetMethod === 'otp' ? 'bg-[#0B3B6E] text-white' : 'text-slate-700 hover:bg-white'
                        }`}
                      >
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        <span>{c.methodOtp}</span>
                      </button>
                    </div>

                    {resetMethod === 'email' ? (
                      <div>
                        <label htmlFor="reset-email" className="block text-sm font-semibold text-slate-800 mb-1.5">
                          {c.emailLabel}
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="reset-email"
                            type="email"
                            autoComplete="email"
                            value={resetEmail}
                            onChange={(e) => setResetEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full pl-10 pr-4 py-3 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                          />
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label htmlFor="reset-phone" className="block text-sm font-semibold text-slate-800 mb-1.5">
                          {c.mobileLabel}
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="reset-phone"
                            type="tel"
                            autoComplete="tel"
                            value={resetPhone}
                            onChange={(e) => setResetPhone(e.target.value)}
                            placeholder="9823011201"
                            className="w-full pl-10 pr-4 py-3 text-base font-mono tabular-nums border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                          />
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3.5 px-4 text-base font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600] disabled:opacity-60 transition-colors"
                    >
                      {submitting ? '...' : c.sendCodeBtn}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleConfirmReset} noValidate className="space-y-4">
                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setResetStep(1);
                          setResetOtp('');
                          setError('');
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-[#0B3B6E] hover:underline"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>{c.changeMethod}</span>
                      </button>
                      <span className="font-mono text-slate-700 tabular-nums">{maskedTarget}</span>
                    </div>

                    <div className="p-3 rounded-md bg-[#EAF1F8] border border-blue-200 text-xs text-slate-800 space-y-1">
                      {resetMethod === 'otp' && resetDeliveredViaSms ? (
                        <p className="flex items-center gap-1.5 font-semibold text-[#0B3B6E]">
                          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>
                            {c.otpSentSms} <span className="font-mono">{maskedTarget}</span>
                          </span>
                        </p>
                      ) : (
                        <>
                          <p>
                            <span className="font-semibold text-[#0B3B6E]">
                              {resetMethod === 'email' ? c.emailCodeSentInfo : c.sentToLabel}{' '}
                            </span>
                            <span className="font-mono tabular-nums">{maskedTarget}</span>
                          </p>
                          {previewOtp && (
                            <p className="font-semibold text-[#0B3B6E]">
                              {c.previewCodeLabel}{' '}
                              <span className="font-mono text-sm tracking-widest text-[#E86100] tabular-nums">
                                {previewOtp}
                              </span>
                            </p>
                          )}
                        </>
                      )}
                      <p className={resetExpirySec > 0 ? 'text-slate-600 font-mono tabular-nums' : 'text-red-700 font-semibold'}>
                        {resetExpirySec > 0 ? `${c.otpExpiryLabel} ${formatTimer(resetExpirySec)}` : c.otpExpiredLabel}
                      </p>
                    </div>

                    <div>
                      <label htmlFor="reset-otp" className="block text-sm font-semibold text-slate-800 mb-1.5">
                        {c.otpLabel}
                      </label>
                      <input
                        id="reset-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={resetOtp}
                        onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full px-4 py-3 text-base font-mono tracking-widest tabular-nums border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                      />
                    </div>

                    <div>
                      <label htmlFor="reset-new-pw" className="block text-sm font-semibold text-slate-800 mb-1.5">
                        {c.newPasswordLabel}
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="reset-new-pw"
                          type={showNewPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full pl-10 pr-11 py-3 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="reset-confirm-pw" className="block text-sm font-semibold text-slate-800 mb-1.5">
                        {c.confirmPasswordLabel}
                      </label>
                      <input
                        id="reset-confirm-pw"
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className="w-full px-3.5 py-3 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                      />
                    </div>

                    <div className="flex gap-2.5">
                      <button
                        type="submit"
                        disabled={submitting || resetExpirySec === 0}
                        className="flex-1 py-3.5 px-4 text-base font-bold text-white bg-[#0B3B6E] rounded-md hover:bg-[#082D54] disabled:opacity-60 transition-colors"
                      >
                        {submitting ? '...' : c.resetBtn}
                      </button>
                      <button
                        type="button"
                        disabled={submitting || resetResendSec > 0}
                        onClick={() => void handleRequestResetOtp()}
                        className="px-4 py-3 text-sm font-semibold text-[#0B3B6E] border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap tabular-nums"
                      >
                        {resetResendSec > 0 ? `${c.resendBtn} (${resetResendSec}s)` : c.resendBtn}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {view === 'claim-admin' && (
              <form onSubmit={handleClaimAdmin} noValidate className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setPortalMode('admin');
                    setView('email');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B6E] hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{c.backToLogin}</span>
                </button>
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1">
                    {language === 'mr' ? 'पूर्ण नाव' : language === 'hi' ? 'पूरा नाम' : 'Full Name'}
                  </label>
                  <input
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1">{c.adminEmailLabel}</label>
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="sarpanch@village.gov.in"
                    className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1">{c.newPasswordLabel}</label>
                  <input
                    type="password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-4 text-base font-bold text-white bg-[#0B3B6E] rounded-md hover:bg-[#082D54]"
                >
                  {language === 'mr' ? 'Admin खाते तयार करा' : language === 'hi' ? 'Admin खाता बनाएं' : 'Create Admin Account'}
                </button>
              </form>
            )}

            <div className="mt-6 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <div className="flex items-center gap-1.5">
                <span>{c.noAccount}</span>
                <Link to="/register" className="font-semibold text-[#0B3B6E] hover:underline">
                  {c.createAccount}
                </Link>
              </div>
              {!adminClaimed && view !== 'claim-admin' && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setSuccessMsg('');
                    setPortalMode('admin');
                    setView('claim-admin');
                  }}
                  className="font-semibold text-[#E86100] hover:underline"
                >
                  {c.adminSetupBtn}
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
