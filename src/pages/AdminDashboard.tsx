import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  Activity,
  FolderPlus,
  ClipboardCheck,
  Cpu,
  Download,
  Trash2,
  MessageSquareWarning,
  Eye,
  FileText,
  CheckCircle2,
  Search,
  Save,
  X,
  UserPlus,
  Megaphone,
  Landmark,
  Plus,
} from 'lucide-react';
import { DashboardShell, type SidebarItem } from '../components/DashboardShell';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import {
  getWardOptions,
  localizeGrievanceCategory,
  localizeWardName,
} from '../i18n/translations';
import { api, extractApiError } from '../services/api';
import type {
  AdminUserDetailResponse,
  AdminUserRecord,
  AiUsageLogItem,
  AnnouncementItem,
  ApplicationCategory,
  ApplicationDocument,
  ApplicationItem,
  ApplicationStatus,
  AppLanguage,
  DashboardStatsResponse,
  GovernmentScheme,
  GrievanceItem,
  GrievanceStatus,
  KnowledgeDoc,
  StatusHistoryItem,
  UserRole,
} from '../types';

const ADMIN_COPY = {
  mr: {
    title: 'सरपंच व ग्रामपंचायत प्रशासन कक्ष',
    breadcrumb: 'GramSeva AI / प्रशासन कक्ष',
    welcomeTitle: 'खैरी पन्नासे ग्रामपंचायत — मुख्य नोंदवही व नियंत्रण कक्ष',
    welcomeSub: 'येथील प्रत्येक नवीन नागरिक, अर्ज, तक्रार, सूचना व योजना कायमस्वरूपी डेटाबेसमध्ये जतन केली जाते.',
    exportAppsCsv: 'अर्ज CSV',
    exportUsersCsv: 'नागरिक यादी CSV',
    closeBtn: 'बंद करा',
    saveBtn: 'जतन करा',
    cancelBtn: 'रद्द करा',
    searchPlaceholder: 'नाव, ईमेल, मोबाईल, अर्ज क्र. शोधा...',
    all: 'सर्व',
    nav: {
      overview: 'सारांश',
      users: 'नागरिक व नोंदी',
      applications: 'अर्ज यादी',
      grievances: 'तक्रारी',
      announcements: 'जाहीर सूचना',
      schemes: 'सरकारी योजना',
      categories: 'सेवा प्रकार',
      aiSystem: 'AI व प्रणाली',
    },
    quickActions: {
      addUser: '+ नवीन नागरिक जोडा',
      addNotice: '+ सूचना प्रसिद्ध करा',
      addScheme: '+ नवीन योजना जोडा',
    },
    kpi: {
      registeredUsers: 'नोंदणीकृत नागरिक',
      totalUsersSub: 'एकूण खाती:',
      pendingApps: 'प्रलंबित अर्ज',
      pendingSub: 'एकूण अर्ज:',
      approvedApps: 'मंजूर / पूर्ण अर्ज',
      approvedSub: 'यशस्वी पूर्तता',
      openComplaints: 'प्रलंबित तक्रारी',
      complaintsSub: 'एकूण तक्रारी:',
      storedAssets: 'जतन कागदपत्रे व नोंदी',
      assetsSubPrefix: 'कागदपत्रे ·',
    },
    recentUsersTitle: 'नुकतेच नोंदणीकृत नागरिक',
    recentAppsTitle: 'ताजे अर्ज',
    byCategoryTitle: 'सेवा प्रकारानुसार अर्ज संख्या',
    byStatusTitle: 'अर्ज स्थितीनुसार प्रगती',
    noDataYet: 'अद्याप नोंदी उपलब्ध नाहीत.',
    viewAllData: 'संपूर्ण माहिती पहा',
    reviewBtn: 'तपासा / बदला',
    verifiedText: 'OTP सत्यापित',
    demoText: 'डेमो',
    active: 'सक्रिय',
    inactive: 'बंद',
    activate: 'सक्रिय करा',
    deactivate: 'बंद करा',
    roleCitizen: 'नागरिक (Citizen)',
    roleStaff: 'कर्मचारी (Staff)',
    roleAdmin: 'प्रशासक (Admin)',
    docsCountLabel: 'फायली',
    usersTable: {
      user: 'नाव, ईमेल व मोबाईल',
      residence: 'प्रभाग, घर क्र. व व्यवसाय',
      records: 'अर्ज / कागदपत्रे / तक्रारी',
      role: 'भूमिका',
      status: 'स्थिती',
      actions: 'कृती',
      empty: 'शोधलेल्या निकषांनुसार नागरिक आढळले नाहीत.',
    },
    addUserModal: {
      title: 'नवीन नागरिक किंवा कर्मचारी नोंदणी',
      subtitle: 'कार्यालयात आलेल्या नागरिकाची किंवा कर्मचाऱ्याची थेट नोंद डेटाबेसमध्ये जतन करा.',
      passwordLabel: 'तात्पुरता पासवर्ड (किमान ८ अक्षरे) *',
      passwordPlaceholder: 'किमान ८ अक्षरांचा पासवर्ड',
      submitBtn: 'नोंदणी जतन करा',
      createdMsg: 'नवीन खाते यशस्वीरित्या जतन केले गेले.',
    },
    appsTable: {
      trackingId: 'अर्ज क्र.',
      applicant: 'अर्जदार व मोबाईल',
      ward: 'प्रभाग',
      subject: 'सेवा व विषय',
      docs: 'कागदपत्रे',
      status: 'स्थिती',
      actions: 'कार्यवाही',
      empty: 'कोणतेही अर्ज आढळले नाहीत.',
    },
    grvTable: {
      ticket: 'तिकीट क्र.',
      citizen: 'नागरिक व प्रभाग',
      issue: 'तक्रार विषय',
      status: 'स्थिती',
      actions: 'कार्यवाही',
      empty: 'कोणत्याही तक्रारी आढळल्या नाहीत.',
      updateTitle: 'तक्रार स्थिती अद्यतनित करा',
      remarksPlaceholder: 'तक्रारीवर केलेली कार्यवाही / शेरा लिहा...',
    },
    noticesSection: {
      addTitle: 'नवीन जाहीर सूचना प्रसिद्ध करा',
      titlePlaceholder: 'सूचनेचे शीर्षक (मराठी, हिंदी किंवा इंग्रजीमध्ये)',
      categoryLabel: 'सूचना प्रकार',
      priorityLabel: 'प्राधान्यक्रम',
      contentPlaceholder: 'सूचनेचा संपूर्ण तपशील लिहा (किमान १० अक्षरे)...',
      publishBtn: 'सूचना जतन व प्रसिद्ध करा',
      publishedMsg: 'जाहीर सूचना जतन करून प्रसिद्ध केली.',
      deleteTitle: 'सूचना काढा',
      deleteMsg: 'ही जाहीर सूचना कायमची काढून टाकायची का?',
      deleteBtn: 'काढा',
      empty: 'सध्या कोणत्याही सक्रिय सूचना नाहीत.',
    },
    schemesSection: {
      addTitle: 'नवीन सरकारी योजना जोडा',
      titleEnPlaceholder: 'योजनेचे इंग्रजी नाव *',
      titleMrPlaceholder: 'योजनेचे मराठी नाव',
      titleHiPlaceholder: 'योजनेचे हिंदी नाव',
      departmentPlaceholder: 'विभाग (उदा. ग्रामविकास विभाग) *',
      categoryPlaceholder: 'श्रेणी (उदा. घरकुल / कृषी / महिला कल्याण) *',
      benefitsPlaceholder: 'मुख्य लाभ व अनुदान तपशील *',
      eligibilityPlaceholder: 'पात्रता निकष *',
      docsPlaceholder: 'आवश्यक कागदपत्रे (स्वल्पविरामाने वेगळे लिहा) *',
      applyPlaceholder: 'अर्ज करण्याची पद्धत / कार्यालय खिडकी *',
      addBtn: 'योजना जतन करा',
      addedMsg: 'सरकारी योजना डेटाबेसमध्ये यशस्वीरित्या जतन झाली.',
      deleteTitle: 'योजना काढा',
      deleteMsg: 'ही सरकारी योजना यादीतून काढून टाकायची का?',
      deleteBtn: 'काढा',
      empty: 'कोणतीही योजना नोंदवलेली नाही.',
    },
    dossier: {
      title: 'नागरिक व वापरकर्ता संपूर्ण माहिती',
      tabProfile: 'प्रोफाइल व खाते तपशील',
      tabApps: 'अर्ज व अपलोड कागदपत्रे',
      tabComplaints: 'तक्रारी व सूचना',
      fullName: 'पूर्ण नाव *',
      email: 'ईमेल *',
      phone: '१० अंकी मोबाईल नंबर *',
      language: 'पसंतीची भाषा',
      role: 'भूमिका',
      activeAccount: 'खाते सक्रिय आहे',
      village: 'गाव / ग्रामपंचायत',
      ward: 'प्रभाग',
      houseNo: 'घर क्रमांक',
      occupation: 'व्यवसाय',
      aadhaarLast4: 'आधार शेवटचे ४ अंक',
      address: 'संपूर्ण पत्ता',
      registeredAt: 'नोंदणी दिनांक',
      saveProfile: 'माहिती जतन करा',
      profileSaved: 'वापरकर्ता माहिती व प्रोफाइल जतन केले.',
      noApps: 'या वापरकर्त्याने अद्याप कोणताही अर्ज केलेला नाही.',
      noDocs: 'कागदपत्रे जोडलेली नाहीत.',
      noComplaints: 'कोणतीही तक्रार नोंदवलेली नाही.',
      noNotifications: 'कोणतीही सूचना नाही.',
      recentNotifs: 'अलीकडील सूचना',
      loading: 'माहिती लोड होत आहे...',
    },
    reviewModal: {
      title: 'अर्ज तपासा व स्थिती बदला',
      applicant: 'अर्जदार',
      phone: 'मोबाईल',
      ward: 'प्रभाग',
      submittedAt: 'दिनांक',
      description: 'तपशील',
      attachedDocs: 'जोडलेली कागदपत्रे',
      historyTitle: 'स्थिती इतिहास',
      remarksPlaceholder: 'अधिकारी / प्रशासन शेरा लिहा...',
    },
    categoriesSection: {
      addTitle: 'नवीन सेवा प्रकार जोडा',
      slugPlaceholder: 'ओळख नाव (उदा. residence-proof) *',
      nameEnPlaceholder: 'सेवेचे इंग्रजी नाव *',
      nameMrPlaceholder: 'सेवेचे मराठी नाव',
      nameHiPlaceholder: 'सेवेचे हिंदी नाव',
      descPlaceholder: 'सेवेचा संक्षिप्त तपशील *',
      docsPlaceholder: 'आवश्यक कागदपत्रे *',
      daysPlaceholder: 'प्रक्रिया दिवस',
      addBtn: 'सेवा जतन करा',
      days: 'दिवस',
    },
    kbSection: {
      subTabKb: 'AI माहिती कोष',
      subTabLogs: 'AI वापर नोंदी',
      subTabSystem: 'प्रणाली व MCP',
      addTitle: 'AI माहिती कोष दस्तऐवज जोडा',
      titlePlaceholder: 'दस्तऐवजाचे शीर्षक *',
      categoryPlaceholder: 'श्रेणी (उदा. दाखले / योजना)',
      sourcePlaceholder: 'स्रोत फाईल नाव',
      contentPlaceholder: 'ग्रामपंचायत परिपत्रक किंवा माहिती लिहा (किमान २० अक्षरे)...',
      saveBtn: 'माहिती जतन करा',
      deleteTitle: 'दस्तऐवज काढा',
      deleteMsg: 'हा दस्तऐवज AI माहिती कोषातून काढून टाकायचा का?',
      deleteBtn: 'काढा',
    },
    aiLogsSection: {
      title: 'AI वापर नोंदी (AI Usage Logs)',
      tool: 'साधन व मॉडेल',
      task: 'कार्य',
      prompt: 'प्रश्न',
      sources: 'संदर्भ',
      latency: 'वेळ',
      empty: 'अद्याप कोणतीही AI नोंद नाही.',
    },
    mcpSection: {
      statusTitle: 'प्रणाली स्थिती',
      toolTitle: 'MCP साधन तपासणी',
      runBtn: 'चाचणी चालवा',
    },
  },
  hi: {
    title: 'सरपंच व ग्राम पंचायत प्रशासन कक्ष',
    breadcrumb: 'GramSeva AI / प्रशासन कक्ष',
    welcomeTitle: 'खैरी पन्नासे ग्राम पंचायत — मुख्य रजिस्टर एवं नियंत्रण कक्ष',
    welcomeSub: 'प्रत्येक नया नागरिक, आवेदन, शिकायत, सूचना और योजना स्थायी रूप से डेटाबेस में सुरक्षित सहेजी जाती है।',
    exportAppsCsv: 'आवेदन CSV',
    exportUsersCsv: 'नागरिक सूची CSV',
    closeBtn: 'बंद करें',
    saveBtn: 'सहेजें',
    cancelBtn: 'रद्द करें',
    searchPlaceholder: 'नाम, ईमेल, मोबाइल, आवेदन क्र. खोजें...',
    all: 'सभी',
    nav: {
      overview: 'सारांश',
      users: 'नागरिक व खाते',
      applications: 'आवेदन सूची',
      grievances: 'शिकायतें',
      announcements: 'सार्वजनिक सूचना',
      schemes: 'सरकारी योजनाएं',
      categories: 'सेवा प्रकार',
      aiSystem: 'AI व सिस्टम',
    },
    quickActions: {
      addUser: '+ नया नागरिक जोड़ें',
      addNotice: '+ सूचना जारी करें',
      addScheme: '+ नई योजना जोड़ें',
    },
    kpi: {
      registeredUsers: 'पंजीकृत नागरिक',
      totalUsersSub: 'कुल खाते:',
      pendingApps: 'लंबित आवेदन',
      pendingSub: 'कुल आवेदन:',
      approvedApps: 'स्वीकृत / पूर्ण',
      approvedSub: 'सफल निष्पादन',
      openComplaints: 'लंबित शिकायतें',
      complaintsSub: 'कुल शिकायतें:',
      storedAssets: 'सहेजे गए दस्तावेज़ व रिकॉर्ड',
      assetsSubPrefix: 'दस्तावेज़ ·',
    },
    recentUsersTitle: 'हाल ही में पंजीकृत नागरिक',
    recentAppsTitle: 'नवीनतम आवेदन',
    byCategoryTitle: 'सेवा अनुसार आवेदन संख्या',
    byStatusTitle: 'आवेदन स्थिति अनुसार प्रगति',
    noDataYet: 'अभी कोई रिकॉर्ड उपलब्ध नहीं है।',
    viewAllData: 'पूरी जानकारी देखें',
    reviewBtn: 'जांचें / बदलें',
    verifiedText: 'OTP सत्यापित',
    demoText: 'डेमो',
    active: 'सक्रिय',
    inactive: 'निष्क्रिय',
    activate: 'सक्रिय करें',
    deactivate: 'निष्क्रिय करें',
    roleCitizen: 'नागरिक (Citizen)',
    roleStaff: 'कर्मचारी (Staff)',
    roleAdmin: 'प्रशासक (Admin)',
    docsCountLabel: 'फ़ाइलें',
    usersTable: {
      user: 'नाम, ईमेल व मोबाइल',
      residence: 'वार्ड, मकान नं. व व्यवसाय',
      records: 'आवेदन / दस्तावेज़ / शिकायतें',
      role: 'भूमिका',
      status: 'स्थिति',
      actions: 'कार्रवाई',
      empty: 'खोज के अनुसार कोई नागरिक नहीं मिला।',
    },
    addUserModal: {
      title: 'नया नागरिक या कर्मचारी पंजीकरण',
      subtitle: 'कार्यालय में आए नागरिक या कर्मचारी की जानकारी सीधे डेटाबेस में सहेजें।',
      passwordLabel: 'अस्थायी पासवर्ड (न्यूनतम 8 अक्षर) *',
      passwordPlaceholder: 'कम से कम 8 अक्षरों का पासवर्ड',
      submitBtn: 'पंजीकरण सहेजें',
      createdMsg: 'नया खाता सफलतापूर्वक सहेजा गया।',
    },
    appsTable: {
      trackingId: 'आवेदन क्र.',
      applicant: 'आवेदक व मोबाइल',
      ward: 'वार्ड',
      subject: 'सेवा व विषय',
      docs: 'दस्तावेज़',
      status: 'स्थिति',
      actions: 'कार्रवाई',
      empty: 'कोई आवेदन नहीं मिला।',
    },
    grvTable: {
      ticket: 'टिकट क्र.',
      citizen: 'नागरिक व वार्ड',
      issue: 'शिकायत विषय',
      status: 'स्थिति',
      actions: 'कार्रवाई',
      empty: 'कोई शिकायत नहीं मिली।',
      updateTitle: 'शिकायत स्थिति अपडेट करें',
      remarksPlaceholder: 'की गई कार्रवाई / टिप्पणी लिखें...',
    },
    noticesSection: {
      addTitle: 'नई सार्वजनिक सूचना जारी करें',
      titlePlaceholder: 'सूचना का शीर्षक (हिंदी, मराठी या अंग्रेजी में)',
      categoryLabel: 'सूचना श्रेणी',
      priorityLabel: 'प्राथमिकता',
      contentPlaceholder: 'सूचना का पूरा विवरण लिखें (न्यूनतम 10 अक्षर)...',
      publishBtn: 'सूचना सहेजें व जारी करें',
      publishedMsg: 'सार्वजनिक सूचना सहेजी व जारी की गई।',
      deleteTitle: 'सूचना हटाएं',
      deleteMsg: 'क्या यह सूचना स्थायी रूप से हटाई जाए?',
      deleteBtn: 'हटाएं',
      empty: 'कोई सक्रिय सूचना उपलब्ध नहीं है।',
    },
    schemesSection: {
      addTitle: 'नई सरकारी योजना जोड़ें',
      titleEnPlaceholder: 'योजना का अंग्रेजी नाम *',
      titleMrPlaceholder: 'योजना का मराठी नाम',
      titleHiPlaceholder: 'योजना का हिंदी नाम',
      departmentPlaceholder: 'विभाग (जैसे ग्राम विकास विभाग) *',
      categoryPlaceholder: 'श्रेणी (जैसे आवास / कृषि / महिला कल्याण) *',
      benefitsPlaceholder: 'मुख्य लाभ व सहायता विवरण *',
      eligibilityPlaceholder: 'पात्रता मानदंड *',
      docsPlaceholder: 'आवश्यक दस्तावेज़ (कॉमा से अलग लिखें) *',
      applyPlaceholder: 'आवेदन प्रक्रिया / कार्यालय काउंटर *',
      addBtn: 'योजना सहेजें',
      addedMsg: 'सरकारी योजना डेटाबेस में सहेजी गई।',
      deleteTitle: 'योजना हटाएं',
      deleteMsg: 'क्या इस योजना को सूची से हटाया जाए?',
      deleteBtn: 'हटाएं',
      empty: 'कोई योजना दर्ज नहीं है।',
    },
    dossier: {
      title: 'नागरिक एवं उपयोगकर्ता संपूर्ण विवरण',
      tabProfile: 'प्रोफ़ाइल व खाता विवरण',
      tabApps: 'आवेदन व अपलोड दस्तावेज़',
      tabComplaints: 'शिकायतें व सूचनाएं',
      fullName: 'पूरा नाम *',
      email: 'ईमेल *',
      phone: '10 अंकों का मोबाइल नंबर *',
      language: 'पसंदीदा भाषा',
      role: 'भूमिका',
      activeAccount: 'खाता सक्रिय है',
      village: 'गाँव / ग्राम पंचायत',
      ward: 'वार्ड',
      houseNo: 'मकान नंबर',
      occupation: 'व्यवसाय',
      aadhaarLast4: 'आधार अंतिम 4 अंक',
      address: 'पूरा पता',
      registeredAt: 'पंजीकरण दिनांक',
      saveProfile: 'जानकारी सहेजें',
      profileSaved: 'उपयोगकर्ता जानकारी और प्रोफ़ाइल सहेजी गई।',
      noApps: 'इस उपयोगकर्ता ने अभी तक कोई आवेदन जमा नहीं किया है।',
      noDocs: 'कोई दस्तावेज़ संलग्न नहीं है।',
      noComplaints: 'कोई शिकायत दर्ज नहीं है।',
      noNotifications: 'कोई सूचना नहीं है।',
      recentNotifs: 'हाल की सूचनाएं',
      loading: 'जानकारी लोड हो रही है...',
    },
    reviewModal: {
      title: 'आवेदन जांचें व स्थिति बदलें',
      applicant: 'आवेदक',
      phone: 'मोबाइल',
      ward: 'वार्ड',
      submittedAt: 'दिनांक',
      description: 'विवरण',
      attachedDocs: 'संलग्न दस्तावेज़',
      historyTitle: 'स्थिति इतिहास',
      remarksPlaceholder: 'अधिकारी टिप्पणी लिखें...',
    },
    categoriesSection: {
      addTitle: 'नया सेवा प्रकार जोड़ें',
      slugPlaceholder: 'पहचान कोड (जैसे residence-proof) *',
      nameEnPlaceholder: 'सेवा का अंग्रेजी नाम *',
      nameMrPlaceholder: 'सेवा का मराठी नाम',
      nameHiPlaceholder: 'सेवा का हिंदी नाम',
      descPlaceholder: 'सेवा का संक्षिप्त विवरण *',
      docsPlaceholder: 'आवश्यक दस्तावेज़ *',
      daysPlaceholder: 'कार्य दिवस',
      addBtn: 'सेवा सहेजें',
      days: 'दिन',
    },
    kbSection: {
      subTabKb: 'AI ज्ञान कोष',
      subTabLogs: 'AI उपयोग लॉग्स',
      subTabSystem: 'सिस्टम व MCP',
      addTitle: 'AI ज्ञान कोष दस्तावेज़ जोड़ें',
      titlePlaceholder: 'दस्तावेज़ का शीर्षक *',
      categoryPlaceholder: 'श्रेणी (जैसे प्रमाण पत्र / योजना)',
      sourcePlaceholder: 'स्रोत फ़ाइल का नाम',
      contentPlaceholder: 'ग्राम पंचायत परिपत्र या जानकारी लिखें (न्यूनतम 20 अक्षर)...',
      saveBtn: 'जानकारी सहेजें',
      deleteTitle: 'दस्तावेज़ हटाएं',
      deleteMsg: 'क्या इस दस्तावेज़ को AI ज्ञान कोष से हटाना है?',
      deleteBtn: 'हटाएं',
    },
    aiLogsSection: {
      title: 'AI उपयोग लॉग्स (AI Usage Logs)',
      tool: 'टूल व मॉडल',
      task: 'कार्य',
      prompt: 'प्रश्न',
      sources: 'संदर्भ',
      latency: 'समय',
      empty: 'अभी तक कोई AI लॉग नहीं है।',
    },
    mcpSection: {
      statusTitle: 'सिस्टम स्थिति',
      toolTitle: 'MCP टूल जांच',
      runBtn: 'टेस्ट चलाएं',
    },
  },
  en: {
    title: 'Gram Panchayat Admin Portal',
    breadcrumb: 'GramSeva AI / Admin Console',
    welcomeTitle: 'Khairee Pannase Gram Panchayat — Central Registry & Control Desk',
    welcomeSub: 'Every new citizen, application, complaint, notice, and scheme entry is saved persistently in the database.',
    exportAppsCsv: 'Applications CSV',
    exportUsersCsv: 'Citizens CSV',
    closeBtn: 'Close',
    saveBtn: 'Save Changes',
    cancelBtn: 'Cancel',
    searchPlaceholder: 'Search name, email, mobile, tracking ID...',
    all: 'All',
    nav: {
      overview: 'Overview',
      users: 'Citizens & Users',
      applications: 'Applications',
      grievances: 'Complaints',
      announcements: 'Notices',
      schemes: 'Schemes',
      categories: 'Services',
      aiSystem: 'AI & System',
    },
    quickActions: {
      addUser: '+ Add Citizen',
      addNotice: '+ Post Notice',
      addScheme: '+ Add Scheme',
    },
    kpi: {
      registeredUsers: 'Registered Citizens',
      totalUsersSub: 'Total accounts:',
      pendingApps: 'Pending Review',
      pendingSub: 'Total apps:',
      approvedApps: 'Approved / Completed',
      approvedSub: 'Processed requests',
      openComplaints: 'Open Complaints',
      complaintsSub: 'Total tickets:',
      storedAssets: 'Stored Docs & Records',
      assetsSubPrefix: 'files ·',
    },
    recentUsersTitle: 'Recently Registered Citizens',
    recentAppsTitle: 'Recent Applications',
    byCategoryTitle: 'Applications by Service Category',
    byStatusTitle: 'Application Status Progress',
    noDataYet: 'No records saved yet.',
    viewAllData: 'Full Record',
    reviewBtn: 'Review / Update',
    verifiedText: 'OTP Verified',
    demoText: 'Demo',
    active: 'Active',
    inactive: 'Inactive',
    activate: 'Activate',
    deactivate: 'Deactivate',
    roleCitizen: 'Citizen',
    roleStaff: 'Staff',
    roleAdmin: 'Admin',
    docsCountLabel: 'files',
    usersTable: {
      user: 'Name, Email & Mobile',
      residence: 'Ward, House No. & Occupation',
      records: 'Apps / Docs / Complaints',
      role: 'Role',
      status: 'Status',
      actions: 'Actions',
      empty: 'No citizens match the selected filters.',
    },
    addUserModal: {
      title: 'Register New Citizen or Staff Member',
      subtitle: 'Create and store a verified user account with complete village profile details.',
      passwordLabel: 'Initial Password (min 8 characters) *',
      passwordPlaceholder: 'At least 8 characters',
      submitBtn: 'Save New Record',
      createdMsg: 'New account saved persistently.',
    },
    appsTable: {
      trackingId: 'Tracking ID',
      applicant: 'Applicant & Mobile',
      ward: 'Ward',
      subject: 'Service & Subject',
      docs: 'Documents',
      status: 'Status',
      actions: 'Actions',
      empty: 'No applications found.',
    },
    grvTable: {
      ticket: 'Ticket ID',
      citizen: 'Citizen & Ward',
      issue: 'Complaint Subject',
      status: 'Status',
      actions: 'Actions',
      empty: 'No complaints found.',
      updateTitle: 'Update Complaint Status',
      remarksPlaceholder: 'Enter official resolution remarks...',
    },
    noticesSection: {
      addTitle: 'Publish Official Public Notice',
      titlePlaceholder: 'Notice headline (auto-translated to MR, HI & EN)',
      categoryLabel: 'Category',
      priorityLabel: 'Priority',
      contentPlaceholder: 'Write full notice details (min 10 characters)...',
      publishBtn: 'Save & Publish Notice',
      publishedMsg: 'Announcement saved and published.',
      deleteTitle: 'Remove Notice',
      deleteMsg: 'Permanently remove this public notice?',
      deleteBtn: 'Remove',
      empty: 'No announcements published yet.',
    },
    schemesSection: {
      addTitle: 'Add Government Scheme',
      titleEnPlaceholder: 'Scheme Title (English) *',
      titleMrPlaceholder: 'Scheme Title (Marathi)',
      titleHiPlaceholder: 'Scheme Title (Hindi)',
      departmentPlaceholder: 'Department (e.g. Rural Development Dept.) *',
      categoryPlaceholder: 'Category (e.g. Housing / Agriculture) *',
      benefitsPlaceholder: 'Key benefits and financial assistance *',
      eligibilityPlaceholder: 'Eligibility criteria *',
      docsPlaceholder: 'Required documents (comma-separated) *',
      applyPlaceholder: 'How to apply / counter desk instructions *',
      addBtn: 'Save Scheme',
      addedMsg: 'Government scheme saved persistently.',
      deleteTitle: 'Remove Scheme',
      deleteMsg: 'Remove this scheme from the directory?',
      deleteBtn: 'Remove',
      empty: 'No government schemes saved yet.',
    },
    dossier: {
      title: 'Complete Citizen & User Record',
      tabProfile: 'Profile & Account Details',
      tabApps: 'Applications & Documents',
      tabComplaints: 'Complaints & Notifications',
      fullName: 'Full Name *',
      email: 'Email *',
      phone: '10-Digit Mobile Number *',
      language: 'Preferred Language',
      role: 'Role',
      activeAccount: 'Account Active',
      village: 'Village / Panchayat',
      ward: 'Ward',
      houseNo: 'House Number',
      occupation: 'Occupation',
      aadhaarLast4: 'Aadhaar Last 4 Digits',
      address: 'Full Address',
      registeredAt: 'Registered Date',
      saveProfile: 'Save Profile Changes',
      profileSaved: 'User account and profile updated successfully.',
      noApps: 'This user has not submitted any applications yet.',
      noDocs: 'No files uploaded.',
      noComplaints: 'No complaints submitted.',
      noNotifications: 'No notifications.',
      recentNotifs: 'Recent Notifications',
      loading: 'Loading complete user dossier...',
    },
    reviewModal: {
      title: 'Review Application & Update Status',
      applicant: 'Applicant',
      phone: 'Mobile',
      ward: 'Ward',
      submittedAt: 'Submitted',
      description: 'Description',
      attachedDocs: 'Uploaded Documents',
      historyTitle: 'Status History',
      remarksPlaceholder: 'Enter official remarks...',
    },
    categoriesSection: {
      addTitle: 'Add New Service Category',
      slugPlaceholder: 'Slug (e.g. property-tax-extract) *',
      nameEnPlaceholder: 'Service Name (English) *',
      nameMrPlaceholder: 'Service Name (Marathi)',
      nameHiPlaceholder: 'Service Name (Hindi)',
      descPlaceholder: 'Service description *',
      docsPlaceholder: 'Required documents *',
      daysPlaceholder: 'Processing days',
      addBtn: 'Save Service',
      days: 'days',
    },
    kbSection: {
      subTabKb: 'Knowledge Base',
      subTabLogs: 'AI Usage Logs',
      subTabSystem: 'System & MCP',
      addTitle: 'Add AI Knowledge Base Document',
      titlePlaceholder: 'Document Title *',
      categoryPlaceholder: 'Category (e.g. Certificates)',
      sourcePlaceholder: 'Source file name',
      contentPlaceholder: 'Enter official Gram Panchayat policy or FAQ content (min 20 chars)...',
      saveBtn: 'Save Document',
      deleteTitle: 'Remove Document',
      deleteMsg: 'Remove this document from the AI knowledge base?',
      deleteBtn: 'Remove',
    },
    aiLogsSection: {
      title: 'AI Usage Logs',
      tool: 'Tool & Model',
      task: 'Task',
      prompt: 'Prompt',
      sources: 'Sources',
      latency: 'Latency',
      empty: 'No AI usage logs recorded yet.',
    },
    mcpSection: {
      statusTitle: 'System Status',
      toolTitle: 'MCP Tool Console',
      runBtn: 'Run Tool',
    },
  },
} as const;

export function AdminDashboard() {
  const { user: currentUser, language } = useAuth();
  const c = ADMIN_COPY[language] || ADMIN_COPY.mr;
  const wardOptions = useMemo(() => getWardOptions(language), [language]);

  const [tab, setTab] = useState('overview');
  const [aiSubTab, setAiSubTab] = useState<'knowledge' | 'logs' | 'mcp'>('knowledge');

  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [categories, setCategories] = useState<ApplicationCategory[]>([]);
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [grievances, setGrievances] = useState<GrievanceItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [schemes, setSchemes] = useState<GovernmentScheme[]>([]);
  const [knowledge, setKnowledge] = useState<KnowledgeDoc[]>([]);
  const [aiLogs, setAiLogs] = useState<AiUsageLogItem[]>([]);
  const [healthInfo, setHealthInfo] = useState<Record<string, unknown> | null>(null);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'All' | UserRole>('All');
  const [userWardFilter, setUserWardFilter] = useState('All');

  const [appSearch, setAppSearch] = useState('');
  const [appStatusFilter, setAppStatusFilter] = useState('All');
  const [appWardFilter, setAppWardFilter] = useState('All');

  const [grvStatusFilter, setGrvStatusFilter] = useState('All');

  // Add New Citizen / User Modal
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [savingNewUser, setSavingNewUser] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    role: 'citizen' as UserRole,
    preferred_language: 'mr' as AppLanguage,
    village_name: 'Khairee Pannase Gram Panchayat',
    ward_number: 'Ward 1',
    house_number: '',
    occupation: '',
    aadhaar_last4: '',
    address: '',
  });

  // Citizen Dossier Modal state
  const [dossierOpen, setDossierOpen] = useState(false);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierData, setDossierData] = useState<AdminUserDetailResponse | null>(null);
  const [dossierTab, setDossierTab] = useState<'profile' | 'applications' | 'complaints'>('profile');
  const [editUserForm, setEditUserForm] = useState({
    full_name: '',
    phone: '',
    preferred_language: 'mr' as AppLanguage,
    role: 'citizen' as UserRole,
    is_active: true,
    village_name: 'Khairee Pannase Gram Panchayat',
    ward_number: 'Ward 1',
    house_number: '',
    occupation: '',
    aadhaar_last4: '',
    address: '',
  });
  const [savingDossier, setSavingDossier] = useState(false);

  // Announcements form & delete confirm
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    category: 'Public Notice',
    priority: 'Important' as 'Normal' | 'Important' | 'Urgent',
    content: '',
  });
  const [deleteNoticeId, setDeleteNoticeId] = useState<number | null>(null);

  // Schemes form & delete confirm
  const [schemeForm, setSchemeForm] = useState({
    title_en: '',
    title_mr: '',
    title_hi: '',
    department: '',
    level: 'Maharashtra State' as 'Maharashtra State' | 'Central Government' | 'Gram Panchayat',
    category: '',
    benefits: '',
    eligibility: '',
    required_documents: '',
    how_to_apply: '',
  });
  const [deleteSchemeId, setDeleteSchemeId] = useState<number | null>(null);

  // Category & KB forms
  const [catForm, setCatForm] = useState({
    slug: '',
    name_en: '',
    name_mr: '',
    name_hi: '',
    description: '',
    required_documents: '',
    processing_days: 7,
  });

  const [kbForm, setKbForm] = useState({
    title: '',
    category: 'Certificates',
    language: 'mr' as 'en' | 'mr' | 'hi',
    source_document: 'GramPanchayat_Circular.txt',
    content: '',
  });
  const [deleteKbId, setDeleteKbId] = useState<number | null>(null);

  // MCP
  const [mcpTool, setMcpTool] = useState('get_application_status');
  const [mcpArg, setMcpArg] = useState('GS-2026-0001');
  const [mcpOutput, setMcpOutput] = useState('');

  // Application Review modal
  const [reviewApp, setReviewApp] = useState<ApplicationItem | null>(null);
  const [reviewDocs, setReviewDocs] = useState<ApplicationDocument[]>([]);
  const [reviewHistory, setReviewHistory] = useState<StatusHistoryItem[]>([]);
  const [nextStatus, setNextStatus] = useState<ApplicationStatus>('Approved');
  const [remarks, setRemarks] = useState('');

  // Grievance update modal
  const [editingGrv, setEditingGrv] = useState<GrievanceItem | null>(null);
  const [grvStatus, setGrvStatus] = useState<GrievanceStatus>('In Progress');
  const [grvRemarks, setGrvRemarks] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [statsRes, usersRes, catsRes, appsRes, grvRes, annRes, schemesRes, kbRes, logsRes, healthRes] =
        await Promise.all([
          api.get('/dashboard/stats'),
          api.get('/admin/users'),
          api.get('/categories'),
          api.get('/applications'),
          api.get('/grievances'),
          api.get('/announcements'),
          api.get('/schemes'),
          api.get('/knowledge'),
          api.get('/admin/ai-logs'),
          api.get('/health'),
        ]);
      setStats(statsRes.data);
      setUsers(usersRes.data.users || []);
      setCategories(catsRes.data.categories || []);
      setApplications(appsRes.data.applications || []);
      setGrievances(grvRes.data.grievances || []);
      setAnnouncements(annRes.data.announcements || []);
      setSchemes(schemesRes.data.schemes || []);
      setKnowledge(kbRes.data.documents || []);
      setAiLogs(logsRes.data.logs || []);
      setHealthInfo(healthRes.data);
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err, 'Unable to load admin data.') });
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNewUser(true);
    try {
      await api.post('/admin/users', newUserForm);
      setBanner({ type: 'ok', text: `${newUserForm.full_name} — ${c.addUserModal.createdMsg}` });
      setAddUserOpen(false);
      setNewUserForm({
        full_name: '',
        email: '',
        phone: '',
        password: '',
        role: 'citizen',
        preferred_language: language,
        village_name: 'Khairee Pannase Gram Panchayat',
        ward_number: 'Ward 1',
        house_number: '',
        occupation: '',
        aadhaar_last4: '',
        address: '',
      });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    } finally {
      setSavingNewUser(false);
    }
  };

  const openUserDossier = async (userId: number, initialTab: 'profile' | 'applications' | 'complaints' = 'profile') => {
    setDossierOpen(true);
    setDossierLoading(true);
    setDossierTab(initialTab);
    try {
      const res = await api.get<AdminUserDetailResponse>(`/admin/users/${userId}/details`);
      setDossierData(res.data);
      setEditUserForm({
        full_name: res.data.user.full_name || '',
        phone: res.data.user.phone || '',
        preferred_language: res.data.user.preferred_language || 'mr',
        role: res.data.user.role,
        is_active: res.data.user.is_active === 1,
        village_name: res.data.profile?.village_name || 'Khairee Pannase Gram Panchayat',
        ward_number: res.data.profile?.ward_number || 'Ward 1',
        house_number: res.data.profile?.house_number || '',
        occupation: res.data.profile?.occupation || '',
        aadhaar_last4: res.data.profile?.aadhaar_last4 || '',
        address: res.data.profile?.address || '',
      });
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err, 'Unable to load citizen details.') });
      setDossierOpen(false);
    } finally {
      setDossierLoading(false);
    }
  };

  const handleSaveDossier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dossierData) return;
    setSavingDossier(true);
    try {
      await api.put(`/admin/users/${dossierData.user.id}`, editUserForm);
      setBanner({ type: 'ok', text: c.dossier.profileSaved });
      await Promise.all([loadAll(), openUserDossier(dossierData.user.id, dossierTab)]);
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    } finally {
      setSavingDossier(false);
    }
  };

  const handleRoleChange = async (userId: number, role: UserRole) => {
    try {
      await api.patch(`/admin/users/${userId}`, { role });
      setBanner({ type: 'ok', text: c.dossier.profileSaved });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const handleToggleActive = async (u: AdminUserRecord) => {
    try {
      await api.patch(`/admin/users/${u.id}`, { is_active: u.is_active !== 1 });
      setBanner({ type: 'ok', text: `${u.full_name}: ${u.is_active === 1 ? c.inactive : c.active}` });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/announcements', noticeForm);
      setBanner({ type: 'ok', text: c.noticesSection.publishedMsg });
      setNoticeForm({ title: '', category: 'Public Notice', priority: 'Important', content: '' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const confirmDeleteNotice = async () => {
    if (!deleteNoticeId) return;
    try {
      await api.delete(`/announcements/${deleteNoticeId}`);
      setDeleteNoticeId(null);
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const handleCreateScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/schemes', schemeForm);
      setBanner({ type: 'ok', text: c.schemesSection.addedMsg });
      setSchemeForm({
        title_en: '',
        title_mr: '',
        title_hi: '',
        department: '',
        level: 'Maharashtra State',
        category: '',
        benefits: '',
        eligibility: '',
        required_documents: '',
        how_to_apply: '',
      });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const confirmDeleteScheme = async () => {
    if (!deleteSchemeId) return;
    try {
      await api.delete(`/schemes/${deleteSchemeId}`);
      setDeleteSchemeId(null);
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/categories', catForm);
      setBanner({ type: 'ok', text: `${catForm.name_en} saved.` });
      setCatForm({
        slug: '',
        name_en: '',
        name_mr: '',
        name_hi: '',
        description: '',
        required_documents: '',
        processing_days: 7,
      });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const handleUploadKnowledgeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setKbForm((prev) => ({
      ...prev,
      title: prev.title || file.name.replace(/\.[^.]+$/, ''),
      source_document: file.name,
      content: text,
    }));
  };

  const handleAddKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/knowledge', kbForm);
      setBanner({ type: 'ok', text: `${res.data.chunks_created} chunks saved.` });
      setKbForm({
        title: '',
        category: 'Certificates',
        language: 'mr',
        source_document: 'GramPanchayat_Circular.txt',
        content: '',
      });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const confirmDeleteKb = async () => {
    if (!deleteKbId) return;
    try {
      await api.delete(`/knowledge/${deleteKbId}`);
      setDeleteKbId(null);
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const handleRunMcp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const args =
        mcpTool === 'get_application_status'
          ? { tracking_id: mcpArg }
          : mcpTool === 'get_announcements'
            ? { category: mcpArg === 'All' ? '' : mcpArg, limit: 5 }
            : { query: mcpArg, language: 'en' };
      const res = await api.post('/mcp/call', { tool: mcpTool, arguments: args });
      setMcpOutput(JSON.stringify(res.data, null, 2));
    } catch (err) {
      setMcpOutput(extractApiError(err));
    }
  };

  const openAdminReview = async (a: ApplicationItem) => {
    setReviewApp(a);
    setNextStatus(a.status);
    setRemarks(a.staff_remarks || '');
    setReviewDocs([]);
    setReviewHistory([]);
    try {
      const res = await api.get(`/applications/${a.id}`);
      setReviewDocs(res.data.documents || []);
      setReviewHistory(res.data.history || []);
    } catch {
      // Keep empty details if request fails
    }
  };

  const downloadAdminDoc = async (appId: number, docId: number, filename: string) => {
    try {
      const res = await api.get(`/applications/${appId}/documents/${docId}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err, 'Unable to download document.') });
    }
  };

  const handleQuickStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewApp) return;
    try {
      await api.patch(`/applications/${reviewApp.id}/status`, { status: nextStatus, remarks });
      setBanner({ type: 'ok', text: `${reviewApp.tracking_id} → ${nextStatus}` });
      setReviewApp(null);
      await loadAll();
      if (dossierOpen && dossierData) {
        await openUserDossier(dossierData.user.id, dossierTab);
      }
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const handleUpdateGrievance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGrv) return;
    try {
      await api.patch(`/grievances/${editingGrv.id}`, { status: grvStatus, resolution_remarks: grvRemarks });
      setBanner({ type: 'ok', text: `${editingGrv.ticket_id} → ${grvStatus}` });
      setEditingGrv(null);
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const exportCsvReport = () => {
    const headers = ['Tracking ID', 'Applicant', 'Mobile', 'Ward', 'Category', 'Subject', 'Documents', 'Status', 'Submitted At'];
    const rows = applications.map((a) => [
      a.tracking_id,
      `"${a.applicant_name.replace(/"/g, '""')}"`,
      `"${(a.applicant_phone || '').replace(/"/g, '""')}"`,
      a.ward_number,
      `"${(a.category_name || '').replace(/"/g, '""')}"`,
      `"${a.subject.replace(/"/g, '""')}"`,
      String(a.document_count ?? 0),
      a.status,
      a.submitted_at,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gramseva_applications_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportUsersCsv = () => {
    const headers = [
      'ID',
      'Full Name',
      'Email',
      'Mobile',
      'Role',
      'OTP Verified',
      'Ward',
      'House No',
      'Occupation',
      'Aadhaar Last 4',
      'Address',
      'Applications',
      'Documents',
      'Complaints',
      'Active',
      'Registered At',
    ];
    const rows = users.map((u) => [
      String(u.id),
      `"${(u.full_name || '').replace(/"/g, '""')}"`,
      `"${(u.email || '').replace(/"/g, '""')}"`,
      `"${(u.phone || '').replace(/"/g, '""')}"`,
      u.role,
      u.phone_verified === 1 ? 'Yes' : 'No',
      `"${(u.ward_number || '').replace(/"/g, '""')}"`,
      `"${(u.house_number || '').replace(/"/g, '""')}"`,
      `"${(u.occupation || '').replace(/"/g, '""')}"`,
      `"${(u.aadhaar_last4 || '').replace(/"/g, '""')}"`,
      `"${(u.address || '').replace(/"/g, '""')}"`,
      String(u.application_count ?? 0),
      String(u.document_count ?? 0),
      String(u.grievance_count ?? 0),
      u.is_active === 1 ? 'Yes' : 'No',
      u.created_at || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gramseva_citizens_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== 'All' && u.role !== userRoleFilter) return false;
      if (userWardFilter !== 'All' && (u.ward_number || 'Ward 1') !== userWardFilter) return false;
      if (!q) return true;
      return (
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.house_number || '').toLowerCase().includes(q) ||
        (u.occupation || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userRoleFilter, userWardFilter]);

  const filteredApps = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return applications.filter((a) => {
      if (appStatusFilter !== 'All' && a.status !== appStatusFilter) return false;
      if (appWardFilter !== 'All' && a.ward_number !== appWardFilter) return false;
      if (!q) return true;
      return (
        a.tracking_id.toLowerCase().includes(q) ||
        a.applicant_name.toLowerCase().includes(q) ||
        (a.applicant_phone || '').toLowerCase().includes(q) ||
        a.subject.toLowerCase().includes(q)
      );
    });
  }, [applications, appSearch, appStatusFilter, appWardFilter]);

  const filteredGrievances = useMemo(() => {
    return grievances.filter((g) => grvStatusFilter === 'All' || g.status === grvStatusFilter);
  }, [grievances, grvStatusFilter]);

  const getLocalizedService = (a: ApplicationItem) => {
    if (language === 'mr') return a.category_name_mr || a.category_name || '';
    if (language === 'hi') return a.category_name_hi || a.category_name || '';
    return a.category_name || '';
  };

  const getLocalizedNoticeTitle = (a: AnnouncementItem) => {
    if (language === 'mr') return a.title_mr || a.title;
    if (language === 'hi') return a.title_hi || a.title;
    return a.title_en || a.title;
  };

  const getLocalizedNoticeContent = (a: AnnouncementItem) => {
    if (language === 'mr') return a.content_mr || a.content;
    if (language === 'hi') return a.content_hi || a.content;
    return a.content_en || a.content;
  };

  const totalStatusCount = useMemo(
    () => Math.max(1, (stats?.byStatus || []).reduce((acc, s) => acc + s.count, 0)),
    [stats]
  );

  const maxCategoryCount = useMemo(
    () => Math.max(1, ...(stats?.byCategory || []).map((b) => b.count)),
    [stats]
  );

  const navItems: SidebarItem[] = [
    { id: 'overview', label: c.nav.overview, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'users', label: c.nav.users, icon: <Users className="w-4 h-4" /> },
    { id: 'applications', label: c.nav.applications, icon: <ClipboardCheck className="w-4 h-4" /> },
    { id: 'grievances', label: c.nav.grievances, icon: <MessageSquareWarning className="w-4 h-4" /> },
    { id: 'announcements', label: c.nav.announcements, icon: <Megaphone className="w-4 h-4" /> },
    { id: 'schemes', label: c.nav.schemes, icon: <Landmark className="w-4 h-4" /> },
    { id: 'categories', label: c.nav.categories, icon: <FolderPlus className="w-4 h-4" /> },
    { id: 'ai-system', label: c.nav.aiSystem, icon: <Cpu className="w-4 h-4" /> },
  ];

  const statusBarColor = (status: string) => {
    if (status === 'Approved' || status === 'Completed') return 'bg-emerald-600';
    if (status === 'Rejected') return 'bg-red-600';
    return 'bg-amber-500';
  };

  return (
    <DashboardShell
      title={c.title}
      breadcrumb={c.breadcrumb}
      items={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportUsersCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0B3B6E] bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{c.exportUsersCsv}</span>
          </button>
          <button
            type="button"
            onClick={exportCsvReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0B3B6E] rounded-md hover:bg-[#082D54] whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{c.exportAppsCsv}</span>
          </button>
        </div>
      }
    >
      {banner && (
        <div
          className={`mb-5 p-3.5 rounded-md border text-sm font-medium flex items-center justify-between ${
            banner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-xs underline ml-4 whitespace-nowrap">
            {c.closeBtn}
          </button>
        </div>
      )}

      {tab === 'overview' && stats && (
        <div className="space-y-6">
          {/* Simple Village Control Bar with 1-Click Entry Shortcuts */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B3B6E]">{c.welcomeTitle}</h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{c.welcomeSub}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAddUserOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600] whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                <span>{c.quickActions.addUser}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('announcements')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0B3B6E] bg-[#EAF1F8] border border-blue-200 rounded-md hover:bg-blue-100 whitespace-nowrap shrink-0"
              >
                <Megaphone className="w-4 h-4" />
                <span>{c.quickActions.addNotice}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('schemes')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Landmark className="w-4 h-4" />
                <span>{c.quickActions.addScheme}</span>
              </button>
            </div>
          </div>

          {/* Crisp Single-Elevation KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-semibold text-slate-500">{c.kpi.registeredUsers}</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-[#0B3B6E] tabular-nums">
                {stats.stats.registeredUsers ?? stats.stats.totalCitizens}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {c.kpi.totalUsersSub} {stats.stats.totalUsers ?? users.length}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-semibold text-amber-700">{c.kpi.pendingApps}</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                {stats.stats.pendingApplications}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {c.kpi.pendingSub} {stats.stats.totalApplications}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-semibold text-emerald-700">{c.kpi.approvedApps}</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {stats.stats.approvedApplications}
              </p>
              <p className="mt-1 text-xs text-slate-500">{c.kpi.approvedSub}</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-semibold text-red-700">{c.kpi.openComplaints}</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-red-700 tabular-nums">
                {stats.stats.openComplaints}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {c.kpi.complaintsSub} {stats.stats.totalGrievances ?? grievances.length}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4 col-span-2 lg:col-span-1">
              <p className="text-xs font-semibold text-slate-500">{c.kpi.storedAssets}</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {stats.stats.totalDocuments ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {c.kpi.assetsSubPrefix} {announcements.length} {c.nav.announcements} · {schemes.length} {c.nav.schemes}
              </p>
            </div>
          </div>

          {/* Visual Workload & Category Progress Bars */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="font-display text-base font-bold text-[#0B3B6E] mb-4">{c.byStatusTitle}</h2>
              {stats.byStatus.length === 0 ? (
                <p className="text-sm text-slate-500">{c.noDataYet}</p>
              ) : (
                <div className="space-y-3.5">
                  {stats.byStatus.map((s) => {
                    const pct = Math.round((s.count / totalStatusCount) * 100);
                    return (
                      <div key={s.status} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <StatusBadge status={s.status} language={language} />
                          <span className="font-mono font-bold text-slate-800 tabular-nums">
                            {s.count} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${statusBarColor(s.status)}`}
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="font-display text-base font-bold text-[#0B3B6E] mb-4">{c.byCategoryTitle}</h2>
              <div className="space-y-3">
                {stats.byCategory.slice(0, 6).map((item) => {
                  const pct = Math.round((item.count / maxCategoryCount) * 100);
                  return (
                    <div key={item.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800 truncate pr-3">{item.category}</span>
                        <span className="font-mono font-bold text-[#0B3B6E] tabular-nums shrink-0">{item.count}</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0B3B6E]"
                          style={{ width: `${item.count > 0 ? Math.max(5, pct) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Action Queues: Recent Citizens & Recent Applications */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h2 className="font-display text-base font-bold text-[#0B3B6E]">{c.recentUsersTitle}</h2>
                <button
                  type="button"
                  onClick={() => setTab('users')}
                  className="text-xs font-semibold text-[#E86100] hover:underline whitespace-nowrap"
                >
                  {c.all} ({users.length}) →
                </button>
              </div>
              <div className="divide-y divide-slate-100 text-sm">
                {(stats.recentUsers && stats.recentUsers.length > 0 ? stats.recentUsers : users.slice(0, 5)).map((u) => (
                  <div key={u.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {u.full_name}
                        <span className="text-xs font-normal text-slate-500"> · {u.role}</span>
                      </p>
                      <p className="text-xs text-slate-500 truncate tabular-nums">
                        {u.phone || u.email} · {localizeWardName(u.ward_number || 'Ward 1', language)} ·{' '}
                        {u.application_count ?? 0} {c.nav.applications}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void openUserDossier(u.id)}
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#0B3B6E] border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{c.viewAllData}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h2 className="font-display text-base font-bold text-[#0B3B6E]">{c.recentAppsTitle}</h2>
                <button
                  type="button"
                  onClick={() => setTab('applications')}
                  className="text-xs font-semibold text-[#E86100] hover:underline whitespace-nowrap"
                >
                  {c.all} ({applications.length}) →
                </button>
              </div>
              <div className="divide-y divide-slate-100 text-sm">
                {stats.recentApplications.map((a) => (
                  <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-mono font-bold text-[#0B3B6E] tabular-nums">
                        {a.tracking_id} · <span className="font-sans font-semibold text-slate-900">{a.applicant_name}</span>
                      </p>
                      <p className="text-xs text-slate-500 truncate">{a.subject}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge status={a.status} language={language} />
                      <button
                        type="button"
                        onClick={() => void openAdminReview(a)}
                        className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0B3B6E] rounded-md hover:bg-[#082D54] whitespace-nowrap"
                      >
                        {c.reviewBtn}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <div className="sm:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={c.searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
              />
            </div>
            <div className="sm:col-span-2">
              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value as 'All' | UserRole)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="All">{c.usersTable.role}: {c.all}</option>
                <option value="citizen">{c.roleCitizen}</option>
                <option value="staff">{c.roleStaff}</option>
                <option value="admin">{c.roleAdmin}</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <select
                value={userWardFilter}
                onChange={(e) => setUserWardFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="All">{c.appsTable.ward}: {c.all}</option>
                {wardOptions.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <button
                type="button"
                onClick={() => setAddUserOpen(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600] whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                <span>{c.quickActions.addUser}</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">{c.usersTable.user}</th>
                    <th className="px-4 py-3 font-semibold">{c.usersTable.residence}</th>
                    <th className="px-4 py-3 font-semibold">{c.usersTable.records}</th>
                    <th className="px-4 py-3 font-semibold">{c.usersTable.role}</th>
                    <th className="px-4 py-3 font-semibold">{c.usersTable.status}</th>
                    <th className="px-4 py-3 font-semibold text-right">{c.usersTable.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        {c.usersTable.empty}
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isSelf = currentUser?.id === u.id;
                      return (
                        <tr key={u.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{u.full_name}</p>
                            <p className="text-xs text-slate-500">
                              {u.email}
                              {u.phone ? ` · ${u.phone}` : ''}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                              {u.phone_verified === 1 && (
                                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                  <CheckCircle2 className="w-3 h-3" />
                                  {c.verifiedText}
                                </span>
                              )}
                              {u.is_demo === 1 && <span>· {c.demoText}</span>}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            <p className="font-semibold text-slate-800">{localizeWardName(u.ward_number || 'Ward 1', language)}</p>
                            <p>
                              {u.house_number ? `${c.dossier.houseNo}: ${u.house_number}` : ''}
                              {u.house_number && u.occupation ? ' · ' : ''}
                              {u.occupation || ''}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs font-mono text-slate-700 tabular-nums whitespace-nowrap">
                            {u.application_count ?? 0} {c.nav.applications} · {u.document_count ?? 0} {c.docsCountLabel} ·{' '}
                            {u.grievance_count ?? 0} {c.nav.grievances}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={u.role}
                              disabled={isSelf}
                              onChange={(e) => void handleRoleChange(u.id, e.target.value as UserRole)}
                              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white disabled:opacity-60"
                            >
                              <option value="citizen">citizen</option>
                              <option value="staff">staff</option>
                              <option value="admin">admin</option>
                            </select>
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">
                            <span className={u.is_active === 1 ? 'text-emerald-700' : 'text-red-700'}>
                              {u.is_active === 1 ? c.active : c.inactive}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void openUserDossier(u.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B3B6E] rounded-md hover:bg-[#082D54] whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{c.viewAllData}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => void handleToggleActive(u)}
                                className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-md hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
                              >
                                {u.is_active === 1 ? c.deactivate : c.activate}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'applications' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
                placeholder={c.searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
              />
            </div>
            <div className="sm:col-span-3">
              <select
                value={appStatusFilter}
                onChange={(e) => setAppStatusFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="All">{c.appsTable.status}: {c.all}</option>
                <option value="Submitted">Submitted</option>
                <option value="Under Review">Under Review</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <select
                value={appWardFilter}
                onChange={(e) => setAppWardFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="All">{c.appsTable.ward}: {c.all}</option>
                {wardOptions.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">{c.appsTable.trackingId}</th>
                    <th className="px-4 py-3 font-semibold">{c.appsTable.applicant}</th>
                    <th className="px-4 py-3 font-semibold">{c.appsTable.ward}</th>
                    <th className="px-4 py-3 font-semibold">{c.appsTable.subject}</th>
                    <th className="px-4 py-3 font-semibold">{c.appsTable.docs}</th>
                    <th className="px-4 py-3 font-semibold">{c.appsTable.status}</th>
                    <th className="px-4 py-3 font-semibold text-right">{c.appsTable.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredApps.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                        {c.appsTable.empty}
                      </td>
                    </tr>
                  ) : (
                    filteredApps.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-[#0B3B6E] tabular-nums whitespace-nowrap">
                          {a.tracking_id}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => void openUserDossier(a.citizen_id, 'applications')}
                            className="font-semibold text-[#0B3B6E] hover:underline text-left"
                          >
                            {a.applicant_name}
                          </button>
                          <p className="text-xs font-mono text-slate-500">{a.applicant_phone || '—'}</p>
                        </td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap">{localizeWardName(a.ward_number, language)}</td>
                        <td className="px-4 py-3">
                          <p className="text-xs text-slate-500">{getLocalizedService(a)}</p>
                          <p className="font-semibold text-slate-900">{a.subject}</p>
                        </td>
                        <td className="px-4 py-3 text-xs font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <FileText className="w-3.5 h-3.5 text-slate-400" />
                            {a.document_count ?? 0} {c.docsCountLabel}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={a.status} language={language} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void openAdminReview(a)}
                            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0B3B6E] rounded-md hover:bg-[#082D54] whitespace-nowrap"
                          >
                            {c.reviewBtn}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'grievances' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['All', 'Open', 'In Progress', 'Resolved', 'Closed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setGrvStatusFilter(st)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md border whitespace-nowrap ${
                  grvStatusFilter === st
                    ? 'bg-[#0B3B6E] text-white border-[#0B3B6E]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {st === 'All' ? c.all : st}
              </button>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">{c.grvTable.ticket}</th>
                    <th className="px-4 py-3 font-semibold">{c.grvTable.citizen}</th>
                    <th className="px-4 py-3 font-semibold">{c.grvTable.issue}</th>
                    <th className="px-4 py-3 font-semibold">{c.grvTable.status}</th>
                    <th className="px-4 py-3 font-semibold text-right">{c.grvTable.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredGrievances.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                        {c.grvTable.empty}
                      </td>
                    </tr>
                  ) : (
                    filteredGrievances.map((g) => (
                      <tr key={g.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-[#0B3B6E] tabular-nums whitespace-nowrap">
                          {g.ticket_id}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => void openUserDossier(g.citizen_id, 'complaints')}
                            className="font-semibold text-[#0B3B6E] hover:underline text-left"
                          >
                            {g.citizen_name || `#${g.citizen_id}`}
                          </button>
                          <p className="text-xs text-slate-500">{localizeWardName(g.ward_number, language)}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-xs text-slate-500">{localizeGrievanceCategory(g.category, language)}</p>
                          <p className="font-semibold text-slate-900">{g.subject}</p>
                          <p className="text-xs text-slate-600 line-clamp-2">{g.description}</p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={g.status} language={language} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGrv(g);
                              setGrvStatus(g.status);
                              setGrvRemarks(g.resolution_remarks || '');
                            }}
                            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0B3B6E] rounded-md hover:bg-[#082D54] whitespace-nowrap"
                          >
                            {c.reviewBtn}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateAnnouncement} className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3.5 h-fit">
            <h2 className="font-display text-base font-bold text-[#0B3B6E]">{c.noticesSection.addTitle}</h2>
            <input
              type="text"
              required
              minLength={3}
              placeholder={c.noticesSection.titlePlaceholder}
              value={noticeForm.title}
              onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">{c.noticesSection.categoryLabel}</label>
                <select
                  value={noticeForm.category}
                  onChange={(e) => setNoticeForm({ ...noticeForm, category: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="Public Notice">Public Notice</option>
                  <option value="Gram Sabha">Gram Sabha</option>
                  <option value="Water Supply">Water Supply</option>
                  <option value="Sanitation">Sanitation</option>
                  <option value="Health Camp">Health Camp</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">{c.noticesSection.priorityLabel}</label>
                <select
                  value={noticeForm.priority}
                  onChange={(e) => setNoticeForm({ ...noticeForm, priority: e.target.value as 'Normal' | 'Important' | 'Urgent' })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="Normal">Normal</option>
                  <option value="Important">Important</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>
            <textarea
              required
              minLength={10}
              rows={4}
              placeholder={c.noticesSection.contentPlaceholder}
              value={noticeForm.content}
              onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B6E]"
            />
            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600]"
            >
              {c.noticesSection.publishBtn}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {announcements.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">{c.noticesSection.empty}</p>
            ) : (
              announcements.map((a) => (
                <div key={a.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 tabular-nums">
                      {a.category} · <span className={a.priority === 'Urgent' ? 'text-red-700 font-semibold' : 'text-[#0B3B6E] font-semibold'}>{a.priority}</span> · {a.published_at}
                    </p>
                    <h3 className="font-bold text-sm text-[#0B3B6E] mt-0.5">{getLocalizedNoticeTitle(a)}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{getLocalizedNoticeContent(a)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteNoticeId(a.id)}
                    className="p-1.5 text-red-700 hover:bg-red-50 rounded shrink-0"
                    aria-label={c.noticesSection.deleteBtn}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'schemes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateScheme} className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3 h-fit">
            <h2 className="font-display text-base font-bold text-[#0B3B6E]">{c.schemesSection.addTitle}</h2>
            <input
              type="text"
              required
              minLength={3}
              placeholder={c.schemesSection.titleEnPlaceholder}
              value={schemeForm.title_en}
              onChange={(e) => setSchemeForm({ ...schemeForm, title_en: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder={c.schemesSection.titleMrPlaceholder}
                value={schemeForm.title_mr}
                onChange={(e) => setSchemeForm({ ...schemeForm, title_mr: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                placeholder={c.schemesSection.titleHiPlaceholder}
                value={schemeForm.title_hi}
                onChange={(e) => setSchemeForm({ ...schemeForm, title_hi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <input
              type="text"
              required
              placeholder={c.schemesSection.departmentPlaceholder}
              value={schemeForm.department}
              onChange={(e) => setSchemeForm({ ...schemeForm, department: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={schemeForm.level}
                onChange={(e) =>
                  setSchemeForm({
                    ...schemeForm,
                    level: e.target.value as 'Maharashtra State' | 'Central Government' | 'Gram Panchayat',
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="Maharashtra State">Maharashtra State</option>
                <option value="Central Government">Central Government</option>
                <option value="Gram Panchayat">Gram Panchayat</option>
              </select>
              <input
                type="text"
                required
                placeholder={c.schemesSection.categoryPlaceholder}
                value={schemeForm.category}
                onChange={(e) => setSchemeForm({ ...schemeForm, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <textarea
              required
              minLength={5}
              rows={2}
              placeholder={c.schemesSection.benefitsPlaceholder}
              value={schemeForm.benefits}
              onChange={(e) => setSchemeForm({ ...schemeForm, benefits: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              required
              placeholder={c.schemesSection.eligibilityPlaceholder}
              value={schemeForm.eligibility}
              onChange={(e) => setSchemeForm({ ...schemeForm, eligibility: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              required
              placeholder={c.schemesSection.docsPlaceholder}
              value={schemeForm.required_documents}
              onChange={(e) => setSchemeForm({ ...schemeForm, required_documents: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              required
              placeholder={c.schemesSection.applyPlaceholder}
              value={schemeForm.how_to_apply}
              onChange={(e) => setSchemeForm({ ...schemeForm, how_to_apply: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-sm font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600]"
            >
              <Plus className="w-4 h-4" />
              <span>{c.schemesSection.addBtn}</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {schemes.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">{c.schemesSection.empty}</p>
            ) : (
              schemes.map((s) => (
                <div key={s.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">
                      {s.level} · {s.category} · {s.department}
                    </p>
                    <h3 className="font-bold text-sm text-[#0B3B6E] mt-0.5">
                      {language === 'mr' ? s.title_mr || s.title_en : language === 'hi' ? s.title_hi || s.title_en : s.title_en}
                    </h3>
                    <p className="text-xs text-slate-700 mt-1">{s.benefits}</p>
                    <p className="text-xs text-slate-500 mt-1">{s.required_documents}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteSchemeId(s.id)}
                    className="p-1.5 text-red-700 hover:bg-red-50 rounded shrink-0"
                    aria-label={c.schemesSection.deleteBtn}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateCategory} className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3 h-fit">
            <h2 className="font-display text-base font-bold text-[#0B3B6E]">{c.categoriesSection.addTitle}</h2>
            <input
              type="text"
              required
              placeholder={c.categoriesSection.slugPlaceholder}
              value={catForm.slug}
              onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              required
              placeholder={c.categoriesSection.nameEnPlaceholder}
              value={catForm.name_en}
              onChange={(e) => setCatForm({ ...catForm, name_en: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder={c.categoriesSection.nameMrPlaceholder}
                value={catForm.name_mr}
                onChange={(e) => setCatForm({ ...catForm, name_mr: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                placeholder={c.categoriesSection.nameHiPlaceholder}
                value={catForm.name_hi}
                onChange={(e) => setCatForm({ ...catForm, name_hi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <input
              type="number"
              min={1}
              max={60}
              placeholder={c.categoriesSection.daysPlaceholder}
              value={catForm.processing_days}
              onChange={(e) => setCatForm({ ...catForm, processing_days: Number(e.target.value) || 7 })}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
            />
            <textarea
              required
              rows={2}
              placeholder={c.categoriesSection.descPlaceholder}
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <textarea
              required
              rows={2}
              placeholder={c.categoriesSection.docsPlaceholder}
              value={catForm.required_documents}
              onChange={(e) => setCatForm({ ...catForm, required_documents: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <button type="submit" className="w-full py-2.5 text-sm font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600]">
              {c.categoriesSection.addBtn}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {categories.map((cat) => (
              <div key={cat.id} className="p-4">
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  {cat.slug} · {cat.processing_days} {c.categoriesSection.days}
                </p>
                <p className="font-bold text-sm text-[#0B3B6E] mt-0.5">
                  {cat.name_mr} / {cat.name_hi} / {cat.name_en}
                </p>
                <p className="text-xs text-slate-600 mt-1">{cat.required_documents}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'ai-system' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setAiSubTab('knowledge')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border whitespace-nowrap ${
                aiSubTab === 'knowledge'
                  ? 'bg-[#0B3B6E] text-white border-[#0B3B6E]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{c.kbSection.subTabKb} ({knowledge.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setAiSubTab('logs')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border whitespace-nowrap ${
                aiSubTab === 'logs'
                  ? 'bg-[#0B3B6E] text-white border-[#0B3B6E]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>{c.kbSection.subTabLogs} ({aiLogs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setAiSubTab('mcp')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border whitespace-nowrap ${
                aiSubTab === 'mcp'
                  ? 'bg-[#0B3B6E] text-white border-[#0B3B6E]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>{c.kbSection.subTabSystem}</span>
            </button>
          </div>

          {aiSubTab === 'knowledge' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleAddKnowledge} className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3 h-fit">
                <h2 className="font-display text-base font-bold text-[#0B3B6E]">{c.kbSection.addTitle}</h2>
                <input type="file" accept=".txt,.md" onChange={handleUploadKnowledgeFile} className="block w-full text-xs text-slate-600" />
                <input
                  type="text"
                  required
                  placeholder={c.kbSection.titlePlaceholder}
                  value={kbForm.title}
                  onChange={(e) => setKbForm({ ...kbForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={kbForm.category}
                    onChange={(e) => setKbForm({ ...kbForm, category: e.target.value })}
                    placeholder={c.kbSection.categoryPlaceholder}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                  <select
                    value={kbForm.language}
                    onChange={(e) => setKbForm({ ...kbForm, language: e.target.value as 'en' | 'mr' | 'hi' })}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="mr">मराठी</option>
                    <option value="hi">हिन्दी</option>
                    <option value="en">English</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={kbForm.source_document}
                  onChange={(e) => setKbForm({ ...kbForm, source_document: e.target.value })}
                  placeholder={c.kbSection.sourcePlaceholder}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <textarea
                  required
                  minLength={20}
                  rows={5}
                  placeholder={c.kbSection.contentPlaceholder}
                  value={kbForm.content}
                  onChange={(e) => setKbForm({ ...kbForm, content: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <button type="submit" className="w-full py-2.5 text-sm font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600]">
                  {c.kbSection.saveBtn}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                {knowledge.map((k) => (
                  <div key={k.id} className="p-4 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500 font-mono">
                        {k.language.toUpperCase()} · {k.category} · {k.source_document}
                      </p>
                      <p className="font-bold text-sm text-[#0B3B6E] mt-0.5">{k.title}</p>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-3">{k.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteKbId(k.id)}
                      className="p-1.5 text-red-700 hover:bg-red-50 rounded shrink-0"
                      aria-label={c.kbSection.deleteBtn}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {aiSubTab === 'logs' && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50">
                <h2 className="font-display text-base font-bold text-[#0B3B6E]">{c.aiLogsSection.title}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">{c.aiLogsSection.tool}</th>
                      <th className="px-4 py-3 font-semibold">{c.aiLogsSection.task}</th>
                      <th className="px-4 py-3 font-semibold">{c.aiLogsSection.prompt}</th>
                      <th className="px-4 py-3 font-semibold">{c.aiLogsSection.sources}</th>
                      <th className="px-4 py-3 font-semibold">{c.aiLogsSection.latency}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {aiLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                          {c.aiLogsSection.empty}
                        </td>
                      </tr>
                    ) : (
                      aiLogs.map((l) => (
                        <tr key={l.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{l.ai_tool}</p>
                            <p className="font-mono text-slate-500">{l.model_name}</p>
                          </td>
                          <td className="px-4 py-3">{l.task_performed}</td>
                          <td className="px-4 py-3 max-w-xs truncate">{l.prompt_summary}</td>
                          <td className="px-4 py-3 max-w-xs truncate">{l.sources_used}</td>
                          <td className="px-4 py-3 font-mono tabular-nums">{l.latency_ms}ms</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {aiSubTab === 'mcp' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                <h2 className="font-display text-base font-bold text-[#0B3B6E]">{c.mcpSection.statusTitle}</h2>
                <pre className="p-3 bg-slate-50 border border-slate-200 rounded text-xs font-mono overflow-x-auto">
                  {JSON.stringify(healthInfo, null, 2)}
                </pre>
              </div>

              <form onSubmit={handleRunMcp} className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <h2 className="font-display text-base font-bold text-[#0B3B6E]">{c.mcpSection.toolTitle}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={mcpTool}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMcpTool(val);
                      setMcpArg(
                        val === 'get_application_status'
                          ? 'GS-2026-0001'
                          : val === 'get_announcements'
                            ? 'All'
                            : 'residence certificate'
                      );
                    }}
                    className="px-3 py-2.5 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="get_application_status">get_application_status</option>
                    <option value="get_announcements">get_announcements</option>
                    <option value="get_service_information">get_service_information</option>
                  </select>
                  <input
                    type="text"
                    value={mcpArg}
                    onChange={(e) => setMcpArg(e.target.value)}
                    className="px-3 py-2.5 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <button type="submit" className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B3B6E] rounded-md">
                  {c.mcpSection.runBtn}
                </button>
                {mcpOutput && (
                  <pre className="p-4 bg-slate-900 text-slate-100 rounded-md text-xs font-mono overflow-x-auto max-h-80">
                    {mcpOutput}
                  </pre>
                )}
              </form>
            </div>
          )}
        </div>
      )}

      {/* Add New Citizen / User Modal */}
      {addUserOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="bg-[#0B3B6E] px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-white">{c.addUserModal.title}</h3>
                <p className="text-xs text-slate-200 mt-0.5">{c.addUserModal.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setAddUserOpen(false)}
                className="p-1.5 text-white hover:bg-white/10 rounded"
                aria-label={c.closeBtn}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.fullName}</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={newUserForm.full_name}
                    onChange={(e) => setNewUserForm({ ...newUserForm, full_name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.email}</label>
                  <input
                    type="email"
                    required
                    value={newUserForm.email}
                    onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.phone}</label>
                  <input
                    type="tel"
                    required
                    value={newUserForm.phone}
                    onChange={(e) => setNewUserForm({ ...newUserForm, phone: e.target.value })}
                    placeholder="9823011200"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{c.addUserModal.passwordLabel}</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newUserForm.password}
                    onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                    placeholder={c.addUserModal.passwordPlaceholder}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.role}</label>
                  <select
                    value={newUserForm.role}
                    onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value as UserRole })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="citizen">{c.roleCitizen}</option>
                    <option value="staff">{c.roleStaff}</option>
                    <option value="admin">{c.roleAdmin}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.language}</label>
                  <select
                    value={newUserForm.preferred_language}
                    onChange={(e) => setNewUserForm({ ...newUserForm, preferred_language: e.target.value as AppLanguage })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="mr">मराठी</option>
                    <option value="hi">हिन्दी</option>
                    <option value="en">English</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.ward}</label>
                  <select
                    value={newUserForm.ward_number}
                    onChange={(e) => setNewUserForm({ ...newUserForm, ward_number: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {wardOptions.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.houseNo}</label>
                  <input
                    type="text"
                    value={newUserForm.house_number}
                    onChange={(e) => setNewUserForm({ ...newUserForm, house_number: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.occupation}</label>
                  <input
                    type="text"
                    value={newUserForm.occupation}
                    onChange={(e) => setNewUserForm({ ...newUserForm, occupation: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.aadhaarLast4}</label>
                  <input
                    type="text"
                    maxLength={4}
                    value={newUserForm.aadhaar_last4}
                    onChange={(e) =>
                      setNewUserForm({ ...newUserForm, aadhaar_last4: e.target.value.replace(/\D/g, '').slice(0, 4) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.address}</label>
                <textarea
                  rows={2}
                  value={newUserForm.address}
                  onChange={(e) => setNewUserForm({ ...newUserForm, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAddUserOpen(false)}
                  className="px-4 py-2 text-sm border border-slate-300 rounded-md"
                >
                  {c.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={savingNewUser}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-bold text-white bg-[#E86100] rounded-md disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{c.addUserModal.submitBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Citizen & User Dossier Modal */}
      {dossierOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-slate-200 rounded-lg max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="bg-[#0B3B6E] px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  {dossierData ? dossierData.user.full_name : c.dossier.title}
                </h3>
                {dossierData && (
                  <p className="text-xs text-slate-200 mt-0.5">
                    {dossierData.user.email} · {dossierData.user.phone || '—'} · {dossierData.user.role.toUpperCase()}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDossierOpen(false)}
                className="p-1.5 text-white hover:bg-white/10 rounded"
                aria-label={c.closeBtn}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {dossierLoading || !dossierData ? (
              <div className="p-8 text-center text-sm text-slate-600">{c.dossier.loading}</div>
            ) : (
              <>
                <div className="px-6 pt-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setDossierTab('profile')}
                    className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-t-md border-b-2 ${
                      dossierTab === 'profile'
                        ? 'border-[#E86100] text-[#0B3B6E] bg-white'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {c.dossier.tabProfile}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDossierTab('applications')}
                    className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-t-md border-b-2 ${
                      dossierTab === 'applications'
                        ? 'border-[#E86100] text-[#0B3B6E] bg-white'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {c.dossier.tabApps} ({dossierData.applications.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDossierTab('complaints')}
                    className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-t-md border-b-2 ${
                      dossierTab === 'complaints'
                        ? 'border-[#E86100] text-[#0B3B6E] bg-white'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {c.dossier.tabComplaints} ({dossierData.grievances.length})
                  </button>
                </div>

                <div className="p-6 overflow-y-auto flex-1 space-y-5">
                  {dossierTab === 'profile' && (
                    <form onSubmit={handleSaveDossier} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.fullName}</label>
                          <input
                            type="text"
                            required
                            minLength={2}
                            value={editUserForm.full_name}
                            onChange={(e) => setEditUserForm({ ...editUserForm, full_name: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.email}</label>
                          <input
                            type="text"
                            disabled
                            value={dossierData.user.email}
                            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-slate-100 text-slate-600"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.phone}</label>
                          <input
                            type="text"
                            value={editUserForm.phone}
                            onChange={(e) => setEditUserForm({ ...editUserForm, phone: e.target.value })}
                            className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.language}</label>
                          <select
                            value={editUserForm.preferred_language}
                            onChange={(e) =>
                              setEditUserForm({ ...editUserForm, preferred_language: e.target.value as AppLanguage })
                            }
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                          >
                            <option value="mr">मराठी</option>
                            <option value="hi">हिन्दी</option>
                            <option value="en">English</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.role}</label>
                          <select
                            value={editUserForm.role}
                            disabled={currentUser?.id === dossierData.user.id}
                            onChange={(e) => setEditUserForm({ ...editUserForm, role: e.target.value as UserRole })}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:opacity-60"
                          >
                            <option value="citizen">{c.roleCitizen}</option>
                            <option value="staff">{c.roleStaff}</option>
                            <option value="admin">{c.roleAdmin}</option>
                          </select>
                        </div>
                        <div className="flex items-end pb-2">
                          <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800">
                            <input
                              type="checkbox"
                              disabled={currentUser?.id === dossierData.user.id}
                              checked={editUserForm.is_active}
                              onChange={(e) => setEditUserForm({ ...editUserForm, is_active: e.target.checked })}
                              className="w-4 h-4 accent-[#0B3B6E]"
                            />
                            <span>{c.dossier.activeAccount}</span>
                          </label>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.village}</label>
                          <input
                            type="text"
                            value={editUserForm.village_name}
                            onChange={(e) => setEditUserForm({ ...editUserForm, village_name: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.ward}</label>
                          <select
                            value={editUserForm.ward_number}
                            onChange={(e) => setEditUserForm({ ...editUserForm, ward_number: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                          >
                            {wardOptions.map((w) => (
                              <option key={w.value} value={w.value}>
                                {w.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.houseNo}</label>
                          <input
                            type="text"
                            value={editUserForm.house_number}
                            onChange={(e) => setEditUserForm({ ...editUserForm, house_number: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.occupation}</label>
                          <input
                            type="text"
                            value={editUserForm.occupation}
                            onChange={(e) => setEditUserForm({ ...editUserForm, occupation: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.aadhaarLast4}</label>
                          <input
                            type="text"
                            maxLength={4}
                            value={editUserForm.aadhaar_last4}
                            onChange={(e) =>
                              setEditUserForm({ ...editUserForm, aadhaar_last4: e.target.value.replace(/\D/g, '').slice(0, 4) })
                            }
                            className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.registeredAt}</label>
                          <input
                            type="text"
                            disabled
                            value={dossierData.user.created_at || '—'}
                            className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md bg-slate-100 text-slate-600"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{c.dossier.address}</label>
                        <textarea
                          rows={2}
                          value={editUserForm.address}
                          onChange={(e) => setEditUserForm({ ...editUserForm, address: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                        />
                      </div>

                      <div className="flex justify-end gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setDossierOpen(false)}
                          className="px-4 py-2 text-sm border border-slate-300 rounded-md"
                        >
                          {c.closeBtn}
                        </button>
                        <button
                          type="submit"
                          disabled={savingDossier}
                          className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-bold text-white bg-[#E86100] rounded-md disabled:opacity-60"
                        >
                          <Save className="w-4 h-4" />
                          <span>{c.dossier.saveProfile}</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {dossierTab === 'applications' && (
                    <div className="space-y-4">
                      {dossierData.applications.length === 0 ? (
                        <p className="text-sm text-slate-500 text-center py-8">{c.dossier.noApps}</p>
                      ) : (
                        dossierData.applications.map((a) => (
                          <div key={a.id} className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-2.5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <p className="font-mono text-xs font-bold text-[#0B3B6E] tabular-nums">
                                  {a.tracking_id} · {localizeWardName(a.ward_number, language)} · {a.submitted_at}
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">{getLocalizedService(a)}</p>
                                <h4 className="font-bold text-sm text-slate-900 mt-0.5">{a.subject}</h4>
                              </div>
                              <div className="flex items-center gap-2">
                                <StatusBadge status={a.status} language={language} />
                                <button
                                  type="button"
                                  onClick={() => void openAdminReview(a)}
                                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0B3B6E] rounded-md"
                                >
                                  {c.reviewBtn}
                                </button>
                              </div>
                            </div>

                            <p className="text-xs text-slate-700 whitespace-pre-wrap">{a.description}</p>
                            {a.staff_remarks && (
                              <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded p-2">
                                {a.staff_remarks}
                              </p>
                            )}

                            <div className="pt-1">
                              <p className="text-xs font-semibold text-[#0B3B6E] mb-1.5">
                                {c.reviewModal.attachedDocs} ({a.documents?.length ?? 0})
                              </p>
                              {!a.documents || a.documents.length === 0 ? (
                                <p className="text-xs text-slate-500">{c.dossier.noDocs}</p>
                              ) : (
                                <div className="flex flex-wrap gap-2">
                                  {a.documents.map((doc) => (
                                    <button
                                      key={doc.id}
                                      type="button"
                                      onClick={() => void downloadAdminDoc(a.id, doc.id, doc.original_filename)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded hover:bg-slate-100"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                      <span>{doc.original_filename}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {dossierTab === 'complaints' && (
                    <div className="space-y-5">
                      <div className="space-y-3">
                        {dossierData.grievances.length === 0 ? (
                          <p className="text-sm text-slate-500 text-center py-6">{c.dossier.noComplaints}</p>
                        ) : (
                          dossierData.grievances.map((g) => (
                            <div key={g.id} className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-xs font-bold text-[#0B3B6E] tabular-nums">
                                  {g.ticket_id} · {localizeGrievanceCategory(g.category, language)} ·{' '}
                                  {localizeWardName(g.ward_number, language)}
                                </span>
                                <StatusBadge status={g.status} language={language} />
                              </div>
                              <p className="font-bold text-sm text-slate-900">{g.subject}</p>
                              <p className="text-xs text-slate-700">{g.description}</p>
                              {g.resolution_remarks && (
                                <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded p-2">
                                  {g.resolution_remarks}
                                </p>
                              )}
                            </div>
                          ))
                        )}
                      </div>

                      <div>
                        <h4 className="font-display text-sm font-bold text-[#0B3B6E] mb-2">{c.dossier.recentNotifs}</h4>
                        {dossierData.notifications.length === 0 ? (
                          <p className="text-xs text-slate-500">{c.dossier.noNotifications}</p>
                        ) : (
                          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white">
                            {dossierData.notifications.map((n) => (
                              <div key={n.id} className="p-3 text-xs">
                                <p className="font-semibold text-slate-900">{n.title}</p>
                                <p className="text-slate-600 mt-0.5">{n.message}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Application Review Modal */}
      {reviewApp && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <h3 className="font-display text-lg font-bold text-[#0B3B6E] tabular-nums">
              {c.reviewModal.title}: {reviewApp.tracking_id}
            </h3>
            <div className="mt-3 p-3.5 rounded-md bg-slate-50 border border-slate-200 text-xs space-y-1.5">
              <p>
                <span className="font-semibold">{c.reviewModal.applicant}:</span> {reviewApp.applicant_name} ·{' '}
                <span className="font-semibold">{c.reviewModal.phone}:</span> {reviewApp.applicant_phone || '—'} ·{' '}
                <span className="font-semibold">{c.reviewModal.ward}:</span> {localizeWardName(reviewApp.ward_number, language)}
              </p>
              <p className="tabular-nums">
                <span className="font-semibold">{c.reviewModal.submittedAt}:</span> {reviewApp.submitted_at}
              </p>
              <p className="text-slate-800 whitespace-pre-wrap pt-1">
                <span className="font-semibold">{c.reviewModal.description}:</span> {reviewApp.description}
              </p>
            </div>

            {reviewDocs.length > 0 && (
              <div className="mt-3 p-3 bg-[#EAF1F8] border border-blue-200 rounded-md">
                <p className="text-xs font-semibold text-[#0B3B6E] mb-2">
                  {c.reviewModal.attachedDocs} ({reviewDocs.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {reviewDocs.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => void downloadAdminDoc(reviewApp.id, doc.id, doc.original_filename)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded hover:bg-slate-100"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{doc.original_filename}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {reviewHistory.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-semibold text-slate-700 mb-1.5">{c.reviewModal.historyTitle}</p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs border border-slate-200 rounded-md p-2.5 bg-white">
                  {reviewHistory.map((h) => (
                    <div key={h.id} className="flex items-start justify-between gap-2 border-b last:border-0 border-slate-100 pb-1 last:pb-0">
                      <div>
                        <span className="font-semibold text-[#0B3B6E]">{h.new_status}</span>
                        {h.remarks && <span className="text-slate-600"> — {h.remarks}</span>}
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">{h.changed_at}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleQuickStatus} className="mt-4 space-y-4">
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as ApplicationStatus)}
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-md bg-white"
              >
                <option value="Submitted">Pending — Submitted</option>
                <option value="Under Review">Pending — Under Review</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="Completed">Completed</option>
              </select>
              <textarea
                rows={3}
                required
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={c.reviewModal.remarksPlaceholder}
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-md"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setReviewApp(null)}
                  className="px-4 py-2 text-sm border border-slate-300 rounded-md"
                >
                  {c.cancelBtn}
                </button>
                <button type="submit" className="px-5 py-2 text-sm font-bold text-white bg-[#E86100] rounded-md">
                  {c.saveBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grievance Update Modal */}
      {editingGrv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6">
            <h3 className="font-display text-lg font-bold text-[#0B3B6E] tabular-nums">
              {c.grvTable.updateTitle}: {editingGrv.ticket_id}
            </h3>
            <p className="text-xs text-slate-600 mt-1">{editingGrv.subject}</p>
            <form onSubmit={handleUpdateGrievance} className="mt-4 space-y-4">
              <select
                value={grvStatus}
                onChange={(e) => setGrvStatus(e.target.value as GrievanceStatus)}
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-md bg-white"
              >
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
              </select>
              <textarea
                rows={3}
                required
                value={grvRemarks}
                onChange={(e) => setGrvRemarks(e.target.value)}
                placeholder={c.grvTable.remarksPlaceholder}
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-md"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingGrv(null)}
                  className="px-4 py-2 text-sm border border-slate-300 rounded-md"
                >
                  {c.cancelBtn}
                </button>
                <button type="submit" className="px-5 py-2 text-sm font-bold text-white bg-[#E86100] rounded-md">
                  {c.saveBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteKbId !== null}
        title={c.kbSection.deleteTitle}
        message={c.kbSection.deleteMsg}
        confirmLabel={c.kbSection.deleteBtn}
        destructive
        onConfirm={confirmDeleteKb}
        onCancel={() => setDeleteKbId(null)}
      />

      <ConfirmDialog
        open={deleteNoticeId !== null}
        title={c.noticesSection.deleteTitle}
        message={c.noticesSection.deleteMsg}
        confirmLabel={c.noticesSection.deleteBtn}
        destructive
        onConfirm={confirmDeleteNotice}
        onCancel={() => setDeleteNoticeId(null)}
      />

      <ConfirmDialog
        open={deleteSchemeId !== null}
        title={c.schemesSection.deleteTitle}
        message={c.schemesSection.deleteMsg}
        confirmLabel={c.schemesSection.deleteBtn}
        destructive
        onConfirm={confirmDeleteScheme}
        onCancel={() => setDeleteSchemeId(null)}
      />
    </DashboardShell>
  );
}
