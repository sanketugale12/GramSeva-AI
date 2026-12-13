import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FilePlus2, ClipboardList, MessageSquareWarning, Bell, User as UserIcon, Eye, X, Paperclip, Download, Upload } from 'lucide-react';
import { DashboardShell, type SidebarItem } from '../components/DashboardShell';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import {
  getGrievanceCategoryOptions,
  getWardOptions,
  localizeGrievanceCategory,
  localizeWardName,
  translateStatus,
} from '../i18n/translations';
import { api, extractApiError } from '../services/api';
import type {
  ApplicationCategory,
  ApplicationDocument,
  ApplicationItem,
  GrievanceItem,
  NotificationItem,
  StatusHistoryItem,
} from '../types';

const DASH_COPY = {
  mr: {
    portalTitle: 'नागरिक सेवा पोर्टल',
    breadcrumb: 'GramSeva AI / नागरिक पोर्टल',
    newRequestBtn: '+ नवीन अर्ज',
    navApps: 'माझे अर्ज',
    navNew: 'नवीन अर्ज करा',
    navGrv: 'तक्रार नोंदवा',
    navAlerts: 'सूचना',
    navProfile: 'माझी माहिती',
    closeBtn: 'बंद करा',
    loadError: 'माहिती लोड करताना अडचण आली.',
    cardPending: 'प्रलंबित',
    cardApproved: 'मंजूर',
    cardRejected: 'नाकारले',
    cardCompleted: 'पूर्ण झाले',
    searchPlaceholder: 'अर्ज क्रमांक किंवा विषय शोधा...',
    filterAll: 'सर्व स्थिती',
    loadingText: 'माहिती लोड होत आहे...',
    noAppsText: 'अद्याप कोणतेही अर्ज सापडले नाहीत.',
    firstAppBtn: 'पहिला अर्ज दाखल करा',
    colTracking: 'अर्ज क्रमांक',
    colService: 'सेवा व विषय',
    colDate: 'तारीख',
    colStatus: 'स्थिती',
    colInfo: 'माहिती',
    viewBtn: 'पहा',
    newAppHeading: 'सोपा नवीन अर्ज फॉर्म',
    newAppHint: 'सर्व माहिती मराठीत भरा. ग्रामपंचायत कर्मचारी तुमच्या अर्जाची तपासणी करतील.',
    serviceSelectLabel: 'कोणती सेवा हवी आहे? *',
    requiredDocsLabel: 'लागणारी कागदपत्रे:',
    yourNameLabel: 'तुमचे नाव *',
    yourNamePlaceholder: 'उदा. रमेश पाटील',
    mobileLabel: 'मोबाईल नंबर *',
    mobilePlaceholder: '१० अंकी मोबाईल नंबर',
    wardLabel: 'प्रभाग',
    detailsLabel: 'थोडक्यात तपशील *',
    detailsPlaceholder: 'अर्जाचे कारण किंवा ठिकाणाची माहिती थोडक्यात लिहा...',
    fileLabel: 'कागदपत्रांचे फोटो किंवा PDF जोडा (पर्यायी — अनेक फाइल्स)',
    fileHint: 'एकापेक्षा जास्त फाइल्स निवडू शकता (PDF, JPG, PNG, TXT — कमाल ८ फाइल्स, प्रत्येकी ५ MB)',
    addMoreFiles: 'आणखी फाइल्स निवडा',
    selectedFilesLabel: 'निवडलेल्या फाइल्स',
    removeFileBtn: 'काढा',
    errMaxFiles: 'कमाल ८ कागदपत्रेच जोडता येतील.',
    errFileSize: 'प्रत्येक फाइल ५ MB पेक्षा कमी असावी.',
    submitAppBtn: 'अर्ज सादर करा',
    submittingAppBtn: 'अर्ज पाठवत आहे...',
    appSuccessPrefix: 'तुमचा अर्ज नोंदवला गेला! ट्रॅकिंग क्रमांक:',
    grvHeading: 'तक्रार नोंदवा',
    grvHint: 'पाणी, रस्ते, पथदिवे किंवा स्वच्छतेबाबत तक्रार नोंदवा.',
    grvCategoryLabel: 'तक्रारीचा प्रकार',
    grvSubjectLabel: 'तक्रारीचा विषय *',
    grvSubjectPlaceholder: 'उदा. वॉर्ड क्र. २ मधील नळ दुरुस्ती',
    grvDetailsLabel: 'तपशील *',
    grvDetailsPlaceholder: 'ठिकाण आणि समस्येचा थोडक्यात तपशील लिहा...',
    grvSubmitBtn: 'तक्रार नोंदवा',
    grvSuccessPrefix: 'तक्रार नोंदवली गेली. क्रमांक:',
    myGrvHeading: 'माझ्या तक्रारी',
    noGrvText: 'अद्याप कोणतीही तक्रार नोंदवलेली नाही.',
    officeRemarkLabel: 'कार्यालयीन शेरा:',
    noAlertsText: 'सध्या कोणतीही सूचना नाही.',
    markReadBtn: 'वाचले',
    profileHeading: 'माझी वैयक्तिक माहिती',
    fullNameLabel: 'पूर्ण नाव *',
    villageLabel: 'गाव / ग्रामपंचायत',
    addressLabel: 'पत्ता',
    saveProfileBtn: 'माहिती जतन करा',
    profileSavedText: 'तुमची माहिती जतन झाली.',
    underReviewText: 'तपासणी सुरू आहे',
    attachedDocsLabel: 'जोडलेली कागदपत्रे',
    historyLabel: 'अर्जाचा इतिहास',
    errName: 'कृपया तुमचे नाव टाका (किमान २ अक्षरे).',
    errAppDesc: 'कृपया अर्जाचा थोडक्यात तपशील लिहा.',
    errGrvSubject: 'कृपया तक्रारीचा विषय लिहा.',
    errGrvDesc: 'कृपया तक्रारीचा थोडक्यात तपशील लिहा.',
    errCategory: 'कृपया सेवेचा प्रकार निवडा.',
  },
  hi: {
    portalTitle: 'नागरिक सेवा पोर्टल',
    breadcrumb: 'GramSeva AI / नागरिक पोर्टल',
    newRequestBtn: '+ नया आवेदन',
    navApps: 'मेरे आवेदन',
    navNew: 'नया आवेदन करें',
    navGrv: 'शिकायत दर्ज करें',
    navAlerts: 'सूचनाएं',
    navProfile: 'मेरी प्रोफाइल',
    closeBtn: 'बंद करें',
    loadError: 'जानकारी लोड करने में समस्या आई।',
    cardPending: 'लंबित',
    cardApproved: 'स्वीकृत',
    cardRejected: 'अस्वीकृत',
    cardCompleted: 'पूर्ण',
    searchPlaceholder: 'ट्रैकिंग नंबर या विषय खोजें...',
    filterAll: 'सभी स्थिति',
    loadingText: 'जानकारी लोड हो रही है...',
    noAppsText: 'अभी तक कोई आवेदन नहीं मिला।',
    firstAppBtn: 'पहला आवेदन दर्ज करें',
    colTracking: 'ट्रैकिंग नंबर',
    colService: 'सेवा व विषय',
    colDate: 'दिनांक',
    colStatus: 'स्थिति',
    colInfo: 'विवरण',
    viewBtn: 'देखें',
    newAppHeading: 'सरल नया आवेदन फॉर्म',
    newAppHint: 'कृपया अपनी चयनित हिंदी भाषा में आवश्यक जानकारी भरें। ग्राम पंचायत कर्मचारी आपके आवेदन की जांच करेंगे।',
    serviceSelectLabel: 'कौन सी सेवा चाहिए? *',
    requiredDocsLabel: 'आवश्यक दस्तावेज़:',
    yourNameLabel: 'आपका नाम *',
    yourNamePlaceholder: 'उदा. रमेश पाटिल',
    mobileLabel: 'मोबाइल नंबर *',
    mobilePlaceholder: '10 अंकों का मोबाइल नंबर',
    wardLabel: 'वार्ड',
    detailsLabel: 'संक्षिप्त विवरण *',
    detailsPlaceholder: 'आवेदन का कारण या स्थान का विवरण लिखें...',
    fileLabel: 'दस्तावेज़ों की फोटो या PDF जोड़ें (वैकल्पिक — अनेक फाइल्स)',
    fileHint: 'आप एक साथ कई फाइलें चुन सकते हैं (PDF, JPG, PNG, TXT — अधिकतम 8 फाइलें, प्रत्येक 5 MB)',
    addMoreFiles: 'और फाइलें जोड़ें',
    selectedFilesLabel: 'चयनित फाइलें',
    removeFileBtn: 'हटाएं',
    errMaxFiles: 'अधिकतम 8 दस्तावेज़ ही जोड़े जा सकते हैं।',
    errFileSize: 'प्रत्येक फाइल 5 MB से कम होनी चाहिए।',
    submitAppBtn: 'आवेदन जमा करें',
    submittingAppBtn: 'आवेदन भेजा जा रहा है...',
    appSuccessPrefix: 'आपका आवेदन दर्ज हो गया! ट्रैकिंग नंबर:',
    grvHeading: 'शिकायत दर्ज करें',
    grvHint: 'पानी, सड़क, स्ट्रीट लाइट या स्वच्छता से जुड़ी शिकायत दर्ज करें।',
    grvCategoryLabel: 'शिकायत का प्रकार',
    grvSubjectLabel: 'शिकायत का विषय *',
    grvSubjectPlaceholder: 'उदा. वार्ड 2 में पानी की पाइप लाइन मरम्मत',
    grvDetailsLabel: 'विवरण *',
    grvDetailsPlaceholder: 'स्थान और समस्या का संक्षिप्त विवरण लिखें...',
    grvSubmitBtn: 'शिकायत दर्ज करें',
    grvSuccessPrefix: 'शिकायत दर्ज हो गई। क्रमांक:',
    myGrvHeading: 'मेरी शिकायतें',
    noGrvText: 'अभी तक कोई शिकायत दर्ज नहीं की गई है।',
    officeRemarkLabel: 'कार्यालय टिप्पणी:',
    noAlertsText: 'फिलहाल कोई सूचना नहीं है।',
    markReadBtn: 'पढ़ा गया',
    profileHeading: 'मेरी व्यक्तिगत जानकारी',
    fullNameLabel: 'पूरा नाम *',
    villageLabel: 'गांव / ग्राम पंचायत',
    addressLabel: 'पता',
    saveProfileBtn: 'जानकारी सहेजें',
    profileSavedText: 'आपकी जानकारी सहेजी गई है।',
    underReviewText: 'जांच प्रगति पर है',
    attachedDocsLabel: 'संलग्न दस्तावेज़',
    historyLabel: 'आवेदन इतिहास',
    errName: 'कृपया अपना नाम दर्ज करें (कम से कम 2 अक्षर)।',
    errAppDesc: 'कृपया आवेदन का संक्षिप्त विवरण दर्ज करें।',
    errGrvSubject: 'कृपया शिकायत का विषय दर्ज करें।',
    errGrvDesc: 'कृपया शिकायत का संक्षिप्त विवरण दर्ज करें।',
    errCategory: 'कृपया सेवा का प्रकार चुनें।',
  },
  en: {
    portalTitle: 'Citizen Service Portal',
    breadcrumb: 'GramSeva AI / Citizen Portal',
    newRequestBtn: '+ New Request',
    navApps: 'My Applications',
    navNew: 'New Application',
    navGrv: 'Complaints',
    navAlerts: 'Alerts',
    navProfile: 'My Profile',
    closeBtn: 'Close',
    loadError: 'Unable to load portal records.',
    cardPending: 'Pending',
    cardApproved: 'Approved',
    cardRejected: 'Rejected',
    cardCompleted: 'Completed',
    searchPlaceholder: 'Search by tracking ID or subject...',
    filterAll: 'All Statuses',
    loadingText: 'Loading records...',
    noAppsText: 'No applications found yet.',
    firstAppBtn: 'Submit First Application',
    colTracking: 'Tracking ID',
    colService: 'Service & Subject',
    colDate: 'Date',
    colStatus: 'Status',
    colInfo: 'Details',
    viewBtn: 'View',
    newAppHeading: 'New Service Application',
    newAppHint: 'Fill in the required fields below. Gram Panchayat staff will review your submission.',
    serviceSelectLabel: 'Select Service *',
    requiredDocsLabel: 'Required Documents:',
    yourNameLabel: 'Applicant Name *',
    yourNamePlaceholder: 'e.g. Ramesh Patil',
    mobileLabel: 'Mobile Number *',
    mobilePlaceholder: '10-digit mobile number',
    wardLabel: 'Ward',
    detailsLabel: 'Brief Details *',
    detailsPlaceholder: 'Write a short reason or location details for your request...',
    fileLabel: 'Attach Document Photos or PDFs (Optional — Multiple Files)',
    fileHint: 'You can select or add multiple files (PDF, JPG, PNG, TXT — up to 8 files, max 5 MB each)',
    addMoreFiles: 'Choose Files',
    selectedFilesLabel: 'Attached Files',
    removeFileBtn: 'Remove',
    errMaxFiles: 'Maximum 8 files can be attached per application.',
    errFileSize: 'Each file must be under 5 MB.',
    submitAppBtn: 'Submit Application',
    submittingAppBtn: 'Submitting...',
    appSuccessPrefix: 'Application submitted! Tracking ID:',
    grvHeading: 'Register Complaint',
    grvHint: 'Submit issues related to water supply, street lights, sanitation, or roads.',
    grvCategoryLabel: 'Complaint Category',
    grvSubjectLabel: 'Subject *',
    grvSubjectPlaceholder: 'e.g. Water pipe repair in Ward 2',
    grvDetailsLabel: 'Details *',
    grvDetailsPlaceholder: 'Describe the location and issue briefly...',
    grvSubmitBtn: 'Submit Complaint',
    grvSuccessPrefix: 'Complaint registered. Ticket ID:',
    myGrvHeading: 'My Complaints',
    noGrvText: 'No complaints submitted yet.',
    officeRemarkLabel: 'Office Remark:',
    noAlertsText: 'No alerts right now.',
    markReadBtn: 'Mark Read',
    profileHeading: 'My Personal Details',
    fullNameLabel: 'Full Name *',
    villageLabel: 'Village / Gram Panchayat',
    addressLabel: 'Address',
    saveProfileBtn: 'Save Details',
    profileSavedText: 'Your profile details have been saved.',
    underReviewText: 'Under review by office',
    attachedDocsLabel: 'Attached Documents',
    historyLabel: 'Application History',
    errName: 'Please enter your name (at least 2 characters).',
    errAppDesc: 'Please enter a short description for your application.',
    errGrvSubject: 'Please enter a complaint subject.',
    errGrvDesc: 'Please enter complaint details.',
    errCategory: 'Please select a service category.',
  },
} as const;

export function CitizenDashboard() {
  const { user, profile, language, refreshMe } = useAuth();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'applications';
  const [tab, setTab] = useState(initialTab);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab) {
      setTab(paramTab);
    }
  }, [searchParams]);

  const c = DASH_COPY[language] || DASH_COPY.mr;
  const wardOptions = getWardOptions(language);
  const grievanceCategories = getGrievanceCategoryOptions(language);

  const [categories, setCategories] = useState<ApplicationCategory[]>([]);
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [grievances, setGrievances] = useState<GrievanceItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [detailApp, setDetailApp] = useState<{
    application: ApplicationItem;
    documents: ApplicationDocument[];
    history: StatusHistoryItem[];
  } | null>(null);

  const [appForm, setAppForm] = useState({
    category_id: '',
    applicant_name: user?.full_name || '',
    applicant_phone: user?.phone || '',
    ward_number: profile?.ward_number || 'Ward 1',
    description: '',
  });
  const [attachments, setAttachments] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [submittingApp, setSubmittingApp] = useState(false);

  const [grvForm, setGrvForm] = useState({
    category: 'Water Supply',
    ward_number: profile?.ward_number || 'Ward 1',
    subject: '',
    description: '',
  });
  const [submittingGrv, setSubmittingGrv] = useState(false);

  const [profForm, setProfForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    preferred_language: language,
    village_name: profile?.village_name || 'Khairee Pannase Gram Panchayat',
    ward_number: profile?.ward_number || 'Ward 1',
    address: profile?.address || '',
  });

  useEffect(() => {
    setAppForm((prev) => ({
      ...prev,
      applicant_name: prev.applicant_name || user?.full_name || '',
      applicant_phone: prev.applicant_phone || user?.phone || '',
      ward_number: profile?.ward_number || prev.ward_number,
    }));
    setGrvForm((prev) => ({
      ...prev,
      ward_number: profile?.ward_number || prev.ward_number,
    }));
    setProfForm({
      full_name: user?.full_name || '',
      phone: user?.phone || '',
      preferred_language: language,
      village_name: profile?.village_name || 'Khairee Pannase Gram Panchayat',
      ward_number: profile?.ward_number || 'Ward 1',
      address: profile?.address || '',
    });
  }, [user, profile, language]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, appRes, grvRes, notifRes] = await Promise.all([
        api.get('/categories'),
        api.get('/applications'),
        api.get('/grievances'),
        api.get('/notifications'),
      ]);
      const cats = (catRes.data.categories || []) as ApplicationCategory[];
      setCategories(cats);
      if (cats.length > 0) {
        setAppForm((prev) => (prev.category_id ? prev : { ...prev, category_id: String(cats[0].id) }));
      }
      setApplications(appRes.data.applications || []);
      setGrievances(grvRes.data.grievances || []);
      setNotifications(notifRes.data.notifications || []);
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err, c.loadError) });
    } finally {
      setLoading(false);
    }
  }, [c.loadError]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openDetail = async (id: number) => {
    try {
      const res = await api.get(`/applications/${id}`);
      setDetailApp(res.data);
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err, c.loadError) });
    }
  };

  const selectedCategory = categories.find((cat) => String(cat.id) === appForm.category_id);

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (!appForm.category_id) {
      setBanner({ type: 'err', text: c.errCategory });
      return;
    }
    if (appForm.applicant_name.trim().length < 2) {
      setBanner({ type: 'err', text: c.errName });
      return;
    }
    if (appForm.description.trim().length < 3) {
      setBanner({ type: 'err', text: c.errAppDesc });
      return;
    }

    setSubmittingApp(true);
    try {
      const catLabel =
        language === 'mr'
          ? selectedCategory?.name_mr || selectedCategory?.name_en
          : language === 'hi'
            ? selectedCategory?.name_hi || selectedCategory?.name_en
            : selectedCategory?.name_en || selectedCategory?.name_mr;
      const autoSubject = `${catLabel || 'Service Request'} - ${appForm.applicant_name.trim()}`;
      const fd = new FormData();
      fd.append('category_id', appForm.category_id);
      fd.append('applicant_name', appForm.applicant_name.trim());
      fd.append('applicant_phone', appForm.applicant_phone.trim());
      fd.append('ward_number', appForm.ward_number);
      fd.append('subject', autoSubject);
      fd.append('description', appForm.description.trim());
      attachments.forEach((file) => {
        fd.append('attachments', file);
      });

      const res = await api.post('/applications', fd);
      setBanner({
        type: 'ok',
        text: `${c.appSuccessPrefix} ${res.data.application.tracking_id}`,
      });
      setAppForm((prev) => ({ ...prev, description: '' }));
      setAttachments([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadAll();
      setTab('applications');
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err, c.loadError) });
    } finally {
      setSubmittingApp(false);
    }
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;

    const oversized = picked.find((f) => f.size > 5 * 1024 * 1024);
    if (oversized) {
      setBanner({ type: 'err', text: `${c.errFileSize} (${oversized.name})` });
      e.target.value = '';
      return;
    }

    setAttachments((prev) => {
      const merged = [...prev];
      for (const file of picked) {
        if (!merged.some((f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified)) {
          merged.push(file);
        }
      }
      if (merged.length > 8) {
        setBanner({ type: 'err', text: c.errMaxFiles });
        return merged.slice(0, 8);
      }
      return merged;
    });
    e.target.value = '';
  };

  const removeAttachmentAt = (index: number) => {
    setAttachments((prev) => prev.filter((_, idx) => idx !== index));
  };

  const downloadDocument = async (appId: number, doc: ApplicationDocument) => {
    try {
      const res = await api.get(`/applications/${appId}/documents/${doc.id}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.original_filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err, c.loadError) });
    }
  };

  const handleSubmitGrievance = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (grvForm.subject.trim().length < 2) {
      setBanner({ type: 'err', text: c.errGrvSubject });
      return;
    }
    if (grvForm.description.trim().length < 3) {
      setBanner({ type: 'err', text: c.errGrvDesc });
      return;
    }

    setSubmittingGrv(true);
    try {
      const res = await api.post('/grievances', {
        ...grvForm,
        subject: grvForm.subject.trim(),
        description: grvForm.description.trim(),
      });
      setBanner({ type: 'ok', text: `${c.grvSuccessPrefix} ${res.data.grievance.ticket_id}` });
      setGrvForm((prev) => ({ ...prev, subject: '', description: '' }));
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err, c.loadError) });
    } finally {
      setSubmittingGrv(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    if (profForm.full_name.trim().length < 2) {
      setBanner({ type: 'err', text: c.errName });
      return;
    }
    try {
      await api.put('/auth/profile', profForm);
      await refreshMe();
      setBanner({ type: 'ok', text: c.profileSavedText });
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err, c.loadError) });
    }
  };

  const markRead = async (id: number) => {
    await api.patch(`/notifications/${id}/read`);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
  };

  const unreadCount = notifications.filter((n) => n.is_read === 0).length;

  const filteredApps = applications.filter((a) => {
    const matchStatus =
      statusFilter === 'All' ||
      (statusFilter === 'Pending' && (a.status === 'Submitted' || a.status === 'Under Review')) ||
      a.status === statusFilter;
    const q = searchTerm.trim().toLowerCase();
    const matchQ =
      !q ||
      a.tracking_id.toLowerCase().includes(q) ||
      a.subject.toLowerCase().includes(q) ||
      (a.category_name || '').toLowerCase().includes(q) ||
      (a.category_name_mr || '').toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  const navItems: SidebarItem[] = [
    { id: 'applications', label: c.navApps, icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'new-request', label: c.navNew, icon: <FilePlus2 className="w-4 h-4" /> },
    { id: 'grievances', label: c.navGrv, icon: <MessageSquareWarning className="w-4 h-4" /> },
    { id: 'notifications', label: `${c.navAlerts} (${unreadCount})`, icon: <Bell className="w-4 h-4" /> },
    { id: 'profile', label: c.navProfile, icon: <UserIcon className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      title={c.portalTitle}
      breadcrumb={c.breadcrumb}
      items={navItems}
      activeTab={tab}
      onSelectTab={(next) => {
        setBanner(null);
        setTab(next);
      }}
      actions={
        <button
          type="button"
          onClick={() => {
            setBanner(null);
            setTab('new-request');
          }}
          className="px-4 py-2 text-sm font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600] whitespace-nowrap"
        >
          {c.newRequestBtn}
        </button>
      }
    >
      {banner && (
        <div
          className={`mb-5 p-4 rounded-md border text-sm font-medium flex items-center justify-between ${
            banner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
          role={banner.type === 'err' ? 'alert' : 'status'}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-xs underline ml-4">
            {c.closeBtn}
          </button>
        </div>
      )}

      {tab === 'applications' && (
        <div className="space-y-5">
          {/* 4 Simple Status Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-300 rounded-lg p-4">
              <p className="text-xs font-semibold text-amber-800">{c.cardPending}</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {applications.filter((a) => a.status === 'Submitted' || a.status === 'Under Review').length}
              </p>
            </div>
            <div className="bg-white border border-slate-300 rounded-lg p-4">
              <p className="text-xs font-semibold text-emerald-800">{c.cardApproved}</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {applications.filter((a) => a.status === 'Approved').length}
              </p>
            </div>
            <div className="bg-white border border-slate-300 rounded-lg p-4">
              <p className="text-xs font-semibold text-red-800">{c.cardRejected}</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {applications.filter((a) => a.status === 'Rejected').length}
              </p>
            </div>
            <div className="bg-white border border-slate-300 rounded-lg p-4">
              <p className="text-xs font-semibold text-[#0B3B6E]">{c.cardCompleted}</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {applications.filter((a) => a.status === 'Completed').length}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-300 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-3 justify-between bg-[#FAFBFD]">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={c.searchPlaceholder}
                className="px-3.5 py-2.5 text-sm bg-white border border-slate-400 rounded-md sm:w-72"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3.5 py-2.5 text-sm bg-white border border-slate-400 rounded-md"
              >
                <option value="All">{c.filterAll}</option>
                <option value="Pending">{c.cardPending}</option>
                <option value="Approved">{c.cardApproved}</option>
                <option value="Rejected">{c.cardRejected}</option>
                <option value="Completed">{c.cardCompleted}</option>
              </select>
            </div>

            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">{c.loadingText}</div>
            ) : filteredApps.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-base font-medium text-slate-700">{c.noAppsText}</p>
                <button
                  type="button"
                  onClick={() => setTab('new-request')}
                  className="mt-3 px-5 py-2.5 text-sm font-bold text-white bg-[#E86100] rounded-md"
                >
                  {c.firstAppBtn}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-100 border-b border-slate-300 text-xs text-slate-700">
                    <tr>
                      <th className="px-4 py-3 font-bold">{c.colTracking}</th>
                      <th className="px-4 py-3 font-bold">{c.colService}</th>
                      <th className="px-4 py-3 font-bold">{c.colDate}</th>
                      <th className="px-4 py-3 font-bold">{c.colStatus}</th>
                      <th className="px-4 py-3 font-bold text-right">{c.colInfo}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredApps.map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#0B3B6E] tabular-nums whitespace-nowrap">
                          {app.tracking_id}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-900">{app.subject}</p>
                          <p className="text-xs text-slate-600">
                            {language === 'mr' ? app.category_name_mr || app.category_name : app.category_name}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {app.submitted_at.slice(0, 10)}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={app.status} language={language} />
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => void openDetail(app.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0B3B6E] border border-[#0B3B6E] rounded-md hover:bg-[#EAF1F8]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{c.viewBtn}</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'new-request' && (
        <div className="max-w-2xl bg-white border border-slate-300 rounded-lg p-6">
          <h2 className="font-display text-xl font-bold text-[#0B3B6E]">{c.newAppHeading}</h2>
          <p className="mt-1 text-xs text-slate-600">{c.newAppHint}</p>

          <form onSubmit={handleSubmitApplication} noValidate className="mt-5 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">{c.serviceSelectLabel}</label>
              <select
                value={appForm.category_id}
                onChange={(e) => setAppForm({ ...appForm, category_id: e.target.value })}
                className="w-full px-3.5 py-3 text-base border border-slate-400 rounded-md bg-white"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {language === 'mr' ? cat.name_mr : language === 'hi' ? cat.name_hi : cat.name_en}
                  </option>
                ))}
              </select>
            </div>

            {selectedCategory && (
              <div className="p-3.5 rounded-md bg-[#EAF1F8] border border-blue-200 text-xs text-slate-800">
                <p className="font-bold text-[#0B3B6E]">{c.requiredDocsLabel}</p>
                <ul className="list-disc pl-5 mt-1.5 space-y-1 text-slate-800">
                  {(() => {
                    const LOCALIZED_DOCS: Record<string, { mr: string[]; hi: string[] }> = {
                      'birth-certificate': {
                        mr: ['रुग्णालयाची जन्म नोंद स्लिप / डिस्चार्ज कार्ड', 'आई व वडिलांचे आधार कार्ड', 'रेशन कार्ड किंवा विवाह नोंदणी प्रत'],
                        hi: ['अस्पताल की जन्म पर्ची / डिस्चार्ज कार्ड', 'माता-पिता के आधार कार्ड', 'राशन कार्ड या विवाह प्रमाण पत्र की प्रति'],
                      },
                      'death-certificate': {
                        mr: ['रुग्णालयाचा मृत्यू अहवाल किंवा वैद्यकीय प्रमाणपत्र', 'मृत व्यक्तीचे आधार कार्ड', 'अर्जदाराचे ओळखपत्र / आधार कार्ड'],
                        hi: ['अस्पताल की मृत्यु रिपोर्ट या चिकित्सा प्रमाण पत्र', 'मृतक का आधार कार्ड', 'आवेदक का पहचान पत्र / आधार कार्ड'],
                      },
                      'residence-certificate': {
                        mr: ['आधार कार्ड', 'वीज बिल किंवा घरपट्टी पावती (नमुना ८अ)', 'रेशन कार्डची प्रत'],
                        hi: ['आधार कार्ड', 'बिजली बिल या गृह कर रसीद (नमूना 8A)', 'राशन कार्ड की प्रति'],
                      },
                      'income-certificate': {
                        mr: ['आधार कार्ड', 'रेशन कार्ड', 'वार्षिक उत्पन्नाचे स्वयंघोषणापत्र', 'पगार स्लिप किंवा ७/१२ उतारा'],
                        hi: ['आधार कार्ड', 'राशन कार्ड', 'वार्षिक आय का स्व-घोषणा पत्र', 'वेतन पर्ची या 7/12 भूमि उतारा'],
                      },
                      'water-supply': {
                        mr: ['प्रभाग क्रमांक', 'अचूक ठिकाणाचा फोटो (ऐच्छिक)'],
                        hi: ['वार्ड नंबर', 'स्थान का फोटो (वैकल्पिक)'],
                      },
                      'street-light': {
                        mr: ['खांबाचे ठिकाण / प्रभाग क्रमांक', 'फोटो (ऐच्छिक)'],
                        hi: ['खंभे का स्थान / वार्ड नंबर', 'फोटो (वैकल्पिक)'],
                      },
                      'road-repair': {
                        mr: ['रस्त्याचे नाव / प्रभाग क्रमांक', 'ठिकाणाचा फोटो (ऐच्छिक)'],
                        hi: ['सड़क का नाम / वार्ड नंबर', 'स्थान का फोटो (वैकल्पिक)'],
                      },
                      'general-grievance': {
                        mr: ['संबंधित पत्र किंवा फोटो (ऐच्छिक)'],
                        hi: ['संबंधित पत्र या फोटो (वैकल्पिक)'],
                      },
                    };
                    const localized =
                      language === 'mr'
                        ? LOCALIZED_DOCS[selectedCategory.slug]?.mr
                        : language === 'hi'
                          ? LOCALIZED_DOCS[selectedCategory.slug]?.hi
                          : undefined;
                    const items =
                      localized ??
                      selectedCategory.required_documents
                        .split(',')
                        .map((item) => item.trim())
                        .filter(Boolean);
                    return items.map((doc, idx) => <li key={idx}>{doc}</li>);
                  })()}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">{c.yourNameLabel}</label>
                <input
                  type="text"
                  value={appForm.applicant_name}
                  placeholder={c.yourNamePlaceholder}
                  onChange={(e) => setAppForm({ ...appForm, applicant_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">{c.mobileLabel}</label>
                <input
                  type="tel"
                  value={appForm.applicant_phone}
                  placeholder={c.mobilePlaceholder}
                  onChange={(e) => setAppForm({ ...appForm, applicant_phone: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-base font-mono tabular-nums border border-slate-400 rounded-md"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">{c.wardLabel}</label>
                <select
                  value={appForm.ward_number}
                  onChange={(e) => setAppForm({ ...appForm, ward_number: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md bg-white"
                >
                  {wardOptions.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">{c.detailsLabel}</label>
              <textarea
                rows={3}
                value={appForm.description}
                onChange={(e) => setAppForm({ ...appForm, description: e.target.value })}
                placeholder={c.detailsPlaceholder}
                className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">{c.fileLabel}</label>
              <p className="text-xs text-slate-500 mb-2">{c.fileHint}</p>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInputRef}
                  id="app-files-input"
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.txt"
                  onChange={handleFilesSelected}
                  className="hidden"
                />
                <label
                  htmlFor="app-files-input"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0B3B6E] bg-slate-100 border border-slate-400 rounded-md hover:bg-slate-200 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>{c.addMoreFiles}</span>
                </label>
                {attachments.length > 0 && (
                  <span className="text-xs font-semibold text-[#0B3B6E] tabular-nums">
                    {c.selectedFilesLabel}: {attachments.length}/8
                  </span>
                )}
              </div>

              {attachments.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {attachments.map((file, idx) => (
                    <li
                      key={`${file.name}-${file.size}-${file.lastModified}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs bg-[#FAFBFD] border border-slate-300 rounded-md"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Paperclip className="w-3.5 h-3.5 text-[#0B3B6E] shrink-0" />
                        <span className="truncate font-medium text-slate-800">{file.name}</span>
                        <span className="text-slate-500 font-mono shrink-0 tabular-nums">
                          ({Math.max(1, Math.round(file.size / 1024))} KB)
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => removeAttachmentAt(idx)}
                        className="text-red-700 font-semibold hover:underline shrink-0"
                      >
                        {c.removeFileBtn}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {banner && banner.type === 'err' && (
              <div className="p-3 rounded-md bg-red-50 border border-red-300 text-xs text-red-800" role="alert">
                {banner.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submittingApp}
              className="w-full sm:w-auto px-8 py-3.5 text-base font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600] disabled:opacity-50"
            >
              {submittingApp ? c.submittingAppBtn : c.submitAppBtn}
            </button>
          </form>
        </div>
      )}

      {tab === 'grievances' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSubmitGrievance} noValidate className="lg:col-span-5 bg-white border border-slate-300 rounded-lg p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B3B6E]">{c.grvHeading}</h2>
              <p className="mt-1 text-xs text-slate-600">{c.grvHint}</p>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">{c.grvCategoryLabel}</label>
              <select
                value={grvForm.category}
                onChange={(e) => setGrvForm({ ...grvForm, category: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md bg-white"
              >
                {grievanceCategories.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">{c.wardLabel}</label>
              <select
                value={grvForm.ward_number}
                onChange={(e) => setGrvForm({ ...grvForm, ward_number: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md bg-white"
              >
                {wardOptions.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">{c.grvSubjectLabel}</label>
              <input
                type="text"
                value={grvForm.subject}
                placeholder={c.grvSubjectPlaceholder}
                onChange={(e) => setGrvForm({ ...grvForm, subject: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">{c.grvDetailsLabel}</label>
              <textarea
                rows={3}
                value={grvForm.description}
                placeholder={c.grvDetailsPlaceholder}
                onChange={(e) => setGrvForm({ ...grvForm, description: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
              />
            </div>
            <button
              type="submit"
              disabled={submittingGrv}
              className="w-full py-3 text-base font-bold text-white bg-[#0B3B6E] rounded-md hover:bg-[#082D54] disabled:opacity-50"
            >
              {submittingGrv ? '...' : c.grvSubmitBtn}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-300 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-[#FAFBFD]">
              <h3 className="font-display text-base font-bold text-[#0B3B6E]">{c.myGrvHeading}</h3>
            </div>
            {grievances.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">{c.noGrvText}</div>
            ) : (
              <div className="divide-y divide-slate-200">
                {grievances.map((g) => (
                  <div key={g.id} className="p-4 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs text-slate-500 tabular-nums">
                        {g.ticket_id} · {localizeGrievanceCategory(g.category, language)} · {localizeWardName(g.ward_number, language)}
                      </p>
                      <p className="mt-1 font-bold text-sm text-slate-900">{g.subject}</p>
                      <p className="mt-1 text-xs text-slate-700">{g.description}</p>
                      {g.resolution_remarks && (
                        <p className="mt-2 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded p-2">
                          {c.officeRemarkLabel} {g.resolution_remarks}
                        </p>
                      )}
                    </div>
                    <StatusBadge status={g.status} language={language} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="bg-white border border-slate-300 rounded-lg divide-y divide-slate-200">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">{c.noAlertsText}</div>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className={`p-4 flex items-start justify-between gap-4 ${n.is_read === 0 ? 'bg-[#EAF1F8]/60' : ''}`}>
                <div>
                  <p className="text-sm font-bold text-[#0B3B6E]">{n.title}</p>
                  <p className="mt-1 text-sm text-slate-700">{n.message}</p>
                  <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">{n.created_at}</p>
                </div>
                {n.is_read === 0 && (
                  <button
                    type="button"
                    onClick={() => void markRead(n.id)}
                    className="px-3 py-1.5 text-xs font-semibold border border-slate-400 rounded-md hover:bg-white shrink-0"
                  >
                    {c.markReadBtn}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} noValidate className="max-w-xl bg-white border border-slate-300 rounded-lg p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0B3B6E]">{c.profileHeading}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">{c.fullNameLabel}</label>
              <input
                type="text"
                value={profForm.full_name}
                onChange={(e) => setProfForm({ ...profForm, full_name: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">{c.mobileLabel}</label>
              <input
                type="tel"
                value={profForm.phone}
                onChange={(e) => setProfForm({ ...profForm, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base font-mono tabular-nums border border-slate-400 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">{c.villageLabel}</label>
              <input
                type="text"
                value={profForm.village_name}
                onChange={(e) => setProfForm({ ...profForm, village_name: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">{c.wardLabel}</label>
              <select
                value={profForm.ward_number}
                onChange={(e) => setProfForm({ ...profForm, ward_number: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md bg-white"
              >
                {wardOptions.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1">{c.addressLabel}</label>
            <input
              type="text"
              value={profForm.address}
              onChange={(e) => setProfForm({ ...profForm, address: e.target.value })}
              className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
            />
          </div>
          <button type="submit" className="px-6 py-3 text-base font-bold text-white bg-[#0B3B6E] rounded-md hover:bg-[#082D54]">
            {c.saveProfileBtn}
          </button>
        </form>
      )}

      {detailApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white border-2 border-[#0B3B6E] rounded-lg max-w-xl w-full max-h-[85vh] overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <p className="font-mono text-xs text-slate-500">{detailApp.application.tracking_id}</p>
                <h3 className="font-display text-lg font-bold text-[#0B3B6E]">{detailApp.application.subject}</h3>
              </div>
              <button type="button" onClick={() => setDetailApp(null)} className="p-1.5 rounded hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 space-y-4 text-sm">
              <StatusBadge status={detailApp.application.status} language={language} />
              <p className="text-slate-800">{detailApp.application.description}</p>
              <div className="p-3 bg-[#EAF1F8] border border-blue-200 rounded text-xs">
                <strong>{c.officeRemarkLabel} </strong>
                {detailApp.application.staff_remarks || c.underReviewText}
              </div>
              {detailApp.documents.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-slate-800 mb-1.5">{c.attachedDocsLabel}</p>
                  <div className="flex flex-wrap gap-2">
                    {detailApp.documents.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => void downloadDocument(detailApp.application.id, d)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B3B6E] bg-[#FAFBFD] border border-slate-300 rounded hover:bg-[#EAF1F8]"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>{d.original_filename}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <p className="text-xs font-bold text-slate-800 mb-2">{c.historyLabel}</p>
                <ul className="space-y-2">
                  {detailApp.history.map((h) => (
                    <li key={h.id} className="text-xs p-2.5 rounded border border-slate-200 flex justify-between gap-2">
                      <span>
                        <strong>{translateStatus(h.new_status, language)}</strong> — {h.remarks}
                      </span>
                      <span className="font-mono text-slate-500 shrink-0">{h.changed_at}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
