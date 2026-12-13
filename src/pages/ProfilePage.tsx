import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  User as UserIcon,
  Mail,
  Phone,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  ArrowLeft,
  Save,
} from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { useAuth } from '../context/AuthContext';
import { getWardOptions } from '../i18n/translations';
import { api, extractApiError } from '../services/api';
import type { AppLanguage } from '../types';

const PROFILE_COPY = {
  mr: {
    title: 'माझी वैयक्तिक माहिती (User Profile)',
    subtitle: 'खाते तपशील, ग्रामपंचायत माहिती व सुरक्षा सेटिंग्ज पहा व अद्ययावत करा.',
    backHome: 'मुख्यपृष्ठ',
    myPortal: 'माझे पोर्टल',
    roleLabels: { citizen: 'नागरिक', staff: 'ग्रामपंचायत कर्मचारी', admin: 'प्रशासन (Admin)' },
    verifiedPhone: 'सत्यापित मोबाईल',
    unverifiedPhone: 'मोबाईल असत्यापित',
    memberSince: 'नोंदणी दिनांक:',
    personalHeading: 'वैयक्तिक व प्रभाग तपशील',
    fullNameLabel: 'पूर्ण नाव *',
    emailLabel: 'नोंदणीकृत ईमेल',
    phoneLabel: '१० अंकी मोबाईल नंबर *',
    langLabel: 'प्राधान्य भाषा',
    villageLabel: 'गाव / ग्रामपंचायत',
    wardLabel: 'प्रभाग',
    houseLabel: 'घर क्रमांक',
    occupationLabel: 'व्यवसाय / काम',
    addressLabel: 'पूर्ण पत्ता',
    aadhaarLabel: 'आधार शेवटचे ४ अंक (पर्यायी)',
    saveBtn: 'माहिती जतन करा',
    saving: 'जतन होत आहे...',
    profileSaved: 'तुमची वैयक्तिक माहिती यशस्वीरित्या अद्ययावत केली आहे.',
    securityHeading: 'पासवर्ड बदला (Account Security)',
    currentPwLabel: 'सध्याचा पासवर्ड *',
    newPwLabel: 'नवीन पासवर्ड (किमान ८ अक्षरे) *',
    confirmPwLabel: 'नवीन पासवर्ड पुन्हा टाका *',
    updatePwBtn: 'पासवर्ड अद्ययावत करा',
    pwUpdated: 'पासवर्ड यशस्वीरित्या बदलला आहे.',
    pwMismatch: 'नवीन पासवर्ड आणि पुष्टी पासवर्ड सारखे नाहीत.',
    pwLengthErr: 'नवीन पासवर्ड किमान ८ अक्षरांचा असणे आवश्यक आहे.',
    currentPwErr: 'कृपया सध्याचा पासवर्ड टाका.',
    nameErr: 'कृपया पूर्ण नाव टाका (किमान २ अक्षरे).',
    phoneErr: 'कृपया वैध १० अंकी मोबाईल नंबर टाका.',
    saveError: 'माहिती जतन करताना त्रुटी आली.',
  },
  hi: {
    title: 'मेरी व्यक्तिगत प्रोफाइल (User Profile)',
    subtitle: 'अपना खाता विवरण, ग्राम पंचायत जानकारी और सुरक्षा सेटिंग्स देखें व अपडेट करें।',
    backHome: 'मुख्यपृष्ठ',
    myPortal: 'मेरा पोर्टल',
    roleLabels: { citizen: 'नागरिक', staff: 'ग्राम पंचायत कर्मचारी', admin: 'प्रशासन (Admin)' },
    verifiedPhone: 'सत्यापित मोबाइल',
    unverifiedPhone: 'मोबाइल असत्यापित',
    memberSince: 'पंजीकरण तिथि:',
    personalHeading: 'व्यक्तिगत एवं वार्ड विवरण',
    fullNameLabel: 'पूरा नाम *',
    emailLabel: 'पंजीकृत ईमेल',
    phoneLabel: '10 अंकों का मोबाइल नंबर *',
    langLabel: 'पसंदीदा भाषा',
    villageLabel: 'गांव / ग्राम पंचायत',
    wardLabel: 'वार्ड',
    houseLabel: 'मकान नंबर',
    occupationLabel: 'व्यवसाय',
    addressLabel: 'पूरा पता',
    aadhaarLabel: 'आधार के अंतिम 4 अंक (वैकल्पिक)',
    saveBtn: 'प्रोफाइल सहेजें',
    saving: 'सहेजा जा रहा है...',
    profileSaved: 'आपकी प्रोफाइल जानकारी सफलतापूर्वक सहेजी गई है।',
    securityHeading: 'पासवर्ड बदलें (Account Security)',
    currentPwLabel: 'वर्तमान पासवर्ड *',
    newPwLabel: 'नया पासवर्ड (न्यूनतम 8 अक्षर) *',
    confirmPwLabel: 'नया पासवर्ड दोबारा लिखें *',
    updatePwBtn: 'पासवर्ड बदलें',
    pwUpdated: 'पासवर्ड सफलतापूर्वक बदल दिया गया है।',
    pwMismatch: 'नया पासवर्ड और पुष्टि पासवर्ड मेल नहीं खाते।',
    pwLengthErr: 'नया पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।',
    currentPwErr: 'कृपया वर्तमान पासवर्ड दर्ज करें।',
    nameErr: 'कृपया पूरा नाम दर्ज करें (कम से कम 2 अक्षर)।',
    phoneErr: 'कृपया वैध 10 अंकों का मोबाइल नंबर दर्ज करें।',
    saveError: 'प्रोफाइल सहेजने में त्रुटि आई।',
  },
  en: {
    title: 'My Profile',
    subtitle: 'View and update your account details, Gram Panchayat address, and password.',
    backHome: 'Home',
    myPortal: 'My Portal',
    roleLabels: { citizen: 'Citizen', staff: 'Panchayat Staff', admin: 'Administrator' },
    verifiedPhone: 'Verified Mobile',
    unverifiedPhone: 'Unverified Mobile',
    memberSince: 'Member since:',
    personalHeading: 'Personal & Gram Panchayat Details',
    fullNameLabel: 'Full Name *',
    emailLabel: 'Registered Email',
    phoneLabel: '10-Digit Mobile Number *',
    langLabel: 'Preferred Language',
    villageLabel: 'Village / Gram Panchayat',
    wardLabel: 'Ward',
    houseLabel: 'House Number',
    occupationLabel: 'Occupation',
    addressLabel: 'Full Address',
    aadhaarLabel: 'Aadhaar Last 4 Digits (Optional)',
    saveBtn: 'Save Profile',
    saving: 'Saving...',
    profileSaved: 'Your profile details have been updated.',
    securityHeading: 'Change Password',
    currentPwLabel: 'Current Password *',
    newPwLabel: 'New Password (min 8 characters) *',
    confirmPwLabel: 'Confirm New Password *',
    updatePwBtn: 'Update Password',
    pwUpdated: 'Your password has been updated.',
    pwMismatch: 'New password and confirmation do not match.',
    pwLengthErr: 'New password must be at least 8 characters long.',
    currentPwErr: 'Please enter your current password.',
    nameErr: 'Please enter your full name (at least 2 characters).',
    phoneErr: 'Please enter a valid 10-digit mobile number.',
    saveError: 'Failed to save profile details.',
  },
} as const;

export function ProfilePage() {
  const { user, profile, language, setLanguage, refreshMe } = useAuth();
  const c = PROFILE_COPY[language] || PROFILE_COPY.mr;
  const wardOptions = getWardOptions(language);

  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    preferred_language: (user?.preferred_language || language) as AppLanguage,
    village_name: profile?.village_name || 'Khairee Pannase Gram Panchayat',
    ward_number: profile?.ward_number || 'Ward 1',
    house_number: profile?.house_number || '',
    occupation: profile?.occupation || '',
    address: profile?.address || '',
    aadhaar_last4: profile?.aadhaar_last4 || '',
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [updatingPw, setUpdatingPw] = useState(false);
  const [pwStatus, setPwStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setForm({
      full_name: user?.full_name || '',
      phone: user?.phone || '',
      preferred_language: (user?.preferred_language || language) as AppLanguage,
      village_name: profile?.village_name || 'Khairee Pannase Gram Panchayat',
      ward_number: profile?.ward_number || 'Ward 1',
      house_number: profile?.house_number || '',
      occupation: profile?.occupation || '',
      address: profile?.address || '',
      aadhaar_last4: profile?.aadhaar_last4 || '',
    });
  }, [user, profile, language]);

  const portalPath = user?.role === 'admin' ? '/admin' : user?.role === 'staff' ? '/staff' : '/citizen';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileStatus(null);
    if (form.full_name.trim().length < 2) {
      setProfileStatus({ type: 'err', text: c.nameErr });
      return;
    }
    const digits = form.phone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) {
      setProfileStatus({ type: 'err', text: c.phoneErr });
      return;
    }
    setSavingProfile(true);
    try {
      await api.put('/auth/profile', { ...form, full_name: form.full_name.trim(), phone: digits });
      setLanguage(form.preferred_language);
      await refreshMe();
      setProfileStatus({ type: 'ok', text: c.profileSaved });
    } catch (err) {
      setProfileStatus({ type: 'err', text: extractApiError(err, c.saveError) });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwStatus(null);
    if (!currentPassword) {
      setPwStatus({ type: 'err', text: c.currentPwErr });
      return;
    }
    if (newPassword.length < 8) {
      setPwStatus({ type: 'err', text: c.pwLengthErr });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwStatus({ type: 'err', text: c.pwMismatch });
      return;
    }
    setUpdatingPw(true);
    try {
      await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwStatus({ type: 'ok', text: c.pwUpdated });
    } catch (err) {
      setPwStatus({ type: 'err', text: extractApiError(err, c.saveError) });
    } finally {
      setUpdatingPw(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col">
      <TopNav />

      <div className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-3 text-xs text-slate-600 mb-1">
              <Link to="/" className="inline-flex items-center gap-1 font-semibold text-[#0B3B6E] hover:underline">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{c.backHome}</span>
              </Link>
              <span aria-hidden="true">·</span>
              <Link to={portalPath} className="font-semibold text-[#E86100] hover:underline">
                {c.myPortal}
              </Link>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0B3B6E]">{c.title}</h1>
            <p className="text-sm text-slate-600 mt-0.5">{c.subtitle}</p>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 space-y-6">
        {/* Account Overview Card */}
        <section className="bg-white border border-slate-300 rounded-lg p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-14 rounded-full bg-[#EAF1F8] border-2 border-[#0B3B6E] text-[#0B3B6E] flex items-center justify-center shrink-0">
                <UserIcon className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-slate-900 truncate">{user?.full_name}</h2>
                  <span className="px-2.5 py-0.5 rounded bg-[#EAF1F8] text-[#0B3B6E] border border-blue-200 text-xs font-bold">
                    {user ? c.roleLabels[user.role] : ''}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-slate-500" />
                    {user?.email}
                  </span>
                  {user?.phone && (
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-slate-500" />
                      {user.phone}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-1 shrink-0">
              {user?.phone_verified === 1 ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>{c.verifiedPhone}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold">
                  <span>{c.unverifiedPhone}</span>
                </span>
              )}
              {user?.created_at && (
                <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {c.memberSince} {user.created_at.slice(0, 10)}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Personal & Gram Panchayat Profile Form */}
        <section className="bg-white border border-slate-300 rounded-lg overflow-hidden">
          <div className="bg-[#0B3B6E] px-6 py-3.5 border-b-2 border-[#E86100]">
            <h2 className="font-display text-base font-bold text-white">{c.personalHeading}</h2>
          </div>

          <form onSubmit={handleSaveProfile} noValidate className="p-6 space-y-4">
            {profileStatus && (
              <div
                className={`p-3 rounded-md border text-sm flex items-start gap-2 ${
                  profileStatus.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-red-50 border-red-300 text-red-800'
                }`}
                role={profileStatus.type === 'err' ? 'alert' : 'status'}
              >
                {profileStatus.type === 'ok' && <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />}
                <span>{profileStatus.text}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-name" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.fullNameLabel}
                </label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  minLength={2}
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                />
              </div>
              <div>
                <label htmlFor="prof-email" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.emailLabel}
                </label>
                <input
                  id="prof-email"
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-md bg-slate-100 text-slate-600"
                />
              </div>

              <div>
                <label htmlFor="prof-phone" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.phoneLabel}
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-base font-mono tabular-nums border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                />
              </div>
              <div>
                <label htmlFor="prof-lang" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.langLabel}
                </label>
                <select
                  id="prof-lang"
                  value={form.preferred_language}
                  onChange={(e) => setForm({ ...form, preferred_language: e.target.value as AppLanguage })}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                >
                  <option value="mr">मराठी (Marathi)</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div>
                <label htmlFor="prof-village" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.villageLabel}
                </label>
                <input
                  id="prof-village"
                  type="text"
                  value={form.village_name}
                  onChange={(e) => setForm({ ...form, village_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                />
              </div>
              <div>
                <label htmlFor="prof-ward" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.wardLabel}
                </label>
                <select
                  id="prof-ward"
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
                <label htmlFor="prof-house" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.houseLabel}
                </label>
                <input
                  id="prof-house"
                  type="text"
                  value={form.house_number}
                  onChange={(e) => setForm({ ...form, house_number: e.target.value })}
                  placeholder="e.g. 142"
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                />
              </div>
              <div>
                <label htmlFor="prof-occupation" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.occupationLabel}
                </label>
                <input
                  id="prof-occupation"
                  type="text"
                  value={form.occupation}
                  onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="prof-address" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.addressLabel}
                </label>
                <input
                  id="prof-address"
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                />
              </div>
              <div>
                <label htmlFor="prof-aadhaar" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.aadhaarLabel}
                </label>
                <input
                  id="prof-aadhaar"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={form.aadhaar_last4}
                  onChange={(e) => setForm({ ...form, aadhaar_last4: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                  placeholder="1234"
                  className="w-full px-3.5 py-2.5 text-base font-mono tracking-widest tabular-nums border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-base font-bold text-white bg-[#0B3B6E] rounded-md hover:bg-[#082D54] disabled:opacity-60 transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{savingProfile ? c.saving : c.saveBtn}</span>
            </button>
          </form>
        </section>

        {/* Change Password Section */}
        <section className="bg-white border border-slate-300 rounded-lg overflow-hidden">
          <div className="bg-[#EAF1F8] px-6 py-3.5 border-b border-blue-200 flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#0B3B6E]" />
            <h2 className="font-display text-base font-bold text-[#0B3B6E]">{c.securityHeading}</h2>
          </div>

          <form onSubmit={handleChangePassword} noValidate className="p-6 space-y-4">
            {pwStatus && (
              <div
                className={`p-3 rounded-md border text-sm flex items-start gap-2 ${
                  pwStatus.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-red-50 border-red-300 text-red-800'
                }`}
                role={pwStatus.type === 'err' ? 'alert' : 'status'}
              >
                {pwStatus.type === 'ok' && <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />}
                <span>{pwStatus.text}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="pw-current" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.currentPwLabel}
                </label>
                <div className="relative">
                  <input
                    id="pw-current"
                    type={showPw ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3.5 pr-10 py-2.5 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="pw-new" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.newPwLabel}
                </label>
                <input
                  id="pw-new"
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                />
              </div>
              <div>
                <label htmlFor="pw-confirm" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  {c.confirmPwLabel}
                </label>
                <input
                  id="pw-confirm"
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={updatingPw}
              className="px-6 py-3 text-base font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600] disabled:opacity-60 transition-colors"
            >
              {updatingPw ? '...' : c.updatePwBtn}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
