import type { AnnouncementItem, AppLanguage } from '../types';

export interface TranslationBundle {
  govBanner: string;
  brand: string;
  portalSubtitle: string;
  navHome: string;
  navApply: string;
  navTrack: string;
  navComplaint: string;
  navSchemes: string;
  navAssistant: string;
  navProfile: string;
  ctaLogin: string;
  ctaPortal: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  whichServiceHeading: string;
  serviceCards: {
    documents: { title: string; desc: string };
    announcements: { title: string; desc: string };
    complaints: { title: string; desc: string };
    tracking: { title: string; desc: string };
    schemes: { title: string; desc: string };
    assistant: { title: string; desc: string };
  };
  importantNoticesHeading: string;
  headerNoticeLabel: string;
  noticesLoading: string;
  noticesEmpty: string;
  viewAllNotices: string;
  aiBoxTitle: string;
  aiBoxPrompt: string;
  aiBoxPlaceholder: string;
  askBtn: string;
  trackPlaceholder: string;
  trackBtn: string;
  disclaimer: string;
  footerLabel: string;
  statusPending: string;
  statusApproved: string;
  statusRejected: string;
  statusCompleted: string;
  statusOpen: string;
  statusInProgress: string;
  statusResolved: string;
  statusClosed: string;
  assistantTitle: string;
  assistantSubtitle: string;
  drafterTitle: string;
  generateDraftBtn: string;
  voicePrompt: string;
  voiceListening: string;
}

export const TRANSLATIONS: Record<AppLanguage, TranslationBundle> = {
  mr: {
    govBanner: 'महाराष्ट्र शासन | भारत सरकार',
    brand: 'GramSeva AI',
    portalSubtitle: 'खैरी पन्नासे ग्रामपंचायत डिजिटल सेवा पोर्टल',
    navHome: 'मुख्यपृष्ठ',
    navApply: 'दाखले अर्ज',
    navTrack: 'अर्ज स्थिती',
    navComplaint: 'तक्रार नोंदवा',
    navSchemes: 'शासकीय योजना',
    navAssistant: 'AI सहाय्यक',
    navProfile: 'माझी माहिती',
    ctaLogin: 'लॉगिन / पोर्टल',
    ctaPortal: 'माझे पोर्टल',
    welcomeTitle: 'ग्रामसेवा AI मध्ये आपले स्वागत आहे!',
    welcomeSubtitle: 'आपल्या गावातील सर्व सरकारी सेवा आता एकाच ठिकाणी — सोप्या मराठीत.',
    whichServiceHeading: 'आपल्याला कोणती सेवा हवी आहे?',
    serviceCards: {
      documents: {
        title: 'दाखल्यासाठी अर्ज',
        desc: 'जन्म, मृत्यू, रहिवासी व उत्पन्न दाखल्यासाठी अर्ज करा',
      },
      announcements: {
        title: 'गावातील सूचना',
        desc: 'ग्रामसभा बैठका, पाणीपुरवठा व जाहीर सूचना पहा',
      },
      complaints: {
        title: 'तक्रार नोंदवा',
        desc: 'पाणी, पथदिवे, रस्ते किंवा स्वच्छता तक्रार नोंदवा',
      },
      tracking: {
        title: 'अर्जाची स्थिती',
        desc: 'तुमच्या अर्जाचा क्रमांक टाकून स्थिती तपासा',
      },
      schemes: {
        title: 'शासकीय योजना',
        desc: 'घरकुल, जल जीवन, रोजगार व शेतकरी योजना पहा',
      },
      assistant: {
        title: 'AI सहाय्यक',
        desc: 'कागदपत्रे व प्रक्रियेबद्दल मराठीत प्रश्न विचारा',
      },
    },
    importantNoticesHeading: 'महत्त्वाच्या सूचना',
    headerNoticeLabel: 'महत्त्वाची सूचना',
    noticesLoading: 'सूचना लोड होत आहेत...',
    noticesEmpty: 'सध्या कोणतीही नवीन सूचना उपलब्ध नाही.',
    viewAllNotices: 'सर्व सूचना पहा',
    aiBoxTitle: 'AI ग्रामसेवा सहाय्यक',
    aiBoxPrompt: 'दाखल्यासाठी कोणती कागदपत्रे लागतात? मला विचारा किंवा बोलून सांगा.',
    aiBoxPlaceholder: 'तुमचा प्रश्न येथे लिहा (उदा. निवास दाखल्यासाठी कागदपत्रे)...',
    askBtn: 'विचारा',
    trackPlaceholder: 'अर्ज क्रमांक टाका (उदा. GS-2026-0001)',
    trackBtn: 'स्थिती पहा',
    disclaimer:
      'महत्त्वाची सूचना: ग्रामसेवा AI पोर्टलवरील अर्ज खैरी पन्नासे ग्रामपंचायत कार्यालयामार्फत तपासणीसाठी असतात; येथे कोणतेही शासकीय प्रमाणपत्र स्वयंचलितपणे दिले जात नाही.',
    footerLabel: 'GramSeva AI | खैरी पन्नासे ग्रामपंचायत डिजिटल सेवा',
    statusPending: 'प्रलंबित (Pending)',
    statusApproved: 'मंजूर (Approved)',
    statusRejected: 'नाकारले (Rejected)',
    statusCompleted: 'पूर्ण झाले (Completed)',
    statusOpen: 'प्रलंबित (Open)',
    statusInProgress: 'प्रगतीपथावर (In Progress)',
    statusResolved: 'निवारण झाले (Resolved)',
    statusClosed: 'बंद (Closed)',
    assistantTitle: 'AI ग्रामसेवा नागरिक सहाय्यक',
    assistantSubtitle:
      'ग्रामपंचायत सेवांबद्दल प्रश्न विचारा (टायपिंग किंवा आवाजाद्वारे) किंवा अर्जाचा मसुदा तयार करा.',
    drafterTitle: 'अर्जाचा मसुदा तयार करा',
    generateDraftBtn: 'अर्ज मसुदा तयार करा',
    voicePrompt: 'बोलून विचारा',
    voiceListening: 'ऐकत आहे... बोला',
  },
  hi: {
    govBanner: 'महाराष्ट्र शासन | भारत सरकार',
    brand: 'GramSeva AI',
    portalSubtitle: 'खैरी पन्नासे ग्राम पंचायत डिजिटल सेवा पोर्टल',
    navHome: 'मुख्यपृष्ठ',
    navApply: 'दस्तावेज़ आवेदन',
    navTrack: 'आवेदन स्थिति',
    navComplaint: 'शिकायत दर्ज करें',
    navSchemes: 'सरकारी योजनाएं',
    navAssistant: 'AI सहायक',
    navProfile: 'मेरी प्रोफाइल',
    ctaLogin: 'लॉगिन / पोर्टल',
    ctaPortal: 'मेरा पोर्टल',
    welcomeTitle: 'ग्रामसेवा AI में आपका स्वागत है!',
    welcomeSubtitle: 'आपके गांव की सभी सरकारी सेवाएं अब एक ही स्थान पर — सरल भाषा में।',
    whichServiceHeading: 'आपको कौन सी सेवा चाहिए?',
    serviceCards: {
      documents: {
        title: 'दस्तावेज़ आवेदन',
        desc: 'जन्म, मृत्यु, निवास और आय प्रमाण पत्र हेतु आवेदन करें',
      },
      announcements: {
        title: 'गांव की सूचनाएं',
        desc: 'ग्राम सभा बैठक, जल आपूर्ति और सार्वजनिक नोटिस देखें',
      },
      complaints: {
        title: 'शिकायत दर्ज करें',
        desc: 'पानी, स्ट्रीट लाइट, सड़क या सफाई की शिकायत लिखें',
      },
      tracking: {
        title: 'आवेदन की स्थिति',
        desc: 'ट्रैकिंग नंबर डालकर अपने आवेदन की स्थिति देखें',
      },
      schemes: {
        title: 'सरकारी योजनाएं',
        desc: 'आवास, जल जीवन, रोजगार और किसान योजनाएं देखें',
      },
      assistant: {
        title: 'AI सहायक',
        desc: 'दस्तावेज़ और प्रक्रिया के बारे में हिंदी या मराठी में पूछें',
      },
    },
    importantNoticesHeading: 'महत्वपूर्ण सूचनाएं',
    headerNoticeLabel: 'महत्वपूर्ण सूचना',
    noticesLoading: 'सूचनाएं लोड हो रही हैं...',
    noticesEmpty: 'वर्तमान में कोई नई सूचना उपलब्ध नहीं है।',
    viewAllNotices: 'सभी सूचनाएं देखें',
    aiBoxTitle: 'AI ग्रामसेवा सहायक',
    aiBoxPrompt: 'आवेदन के लिए कौन से दस्तावेज़ चाहिए? मुझसे पूछें या बोलकर बताएं।',
    aiBoxPlaceholder: 'अपना प्रश्न यहाँ लिखें (जैसे निवास प्रमाण पत्र के दस्तावेज़)...',
    askBtn: 'पूछें',
    trackPlaceholder: 'ट्रैकिंग आईडी दर्ज करें (जैसे GS-2026-0001)',
    trackBtn: 'स्थिति देखें',
    disclaimer:
      'महत्वपूर्ण सूचना: ग्रामसेवा AI पर जमा आवेदन खैरी पन्नासे ग्राम पंचायत कार्यालय द्वारा जांच के लिए हैं; यह पोर्टल स्वचालित सरकारी प्रमाण पत्र जारी नहीं करता।',
    footerLabel: 'GramSeva AI | खैरी पन्नासे ग्राम पंचायत डिजिटल सेवा',
    statusPending: 'लंबित (Pending)',
    statusApproved: 'स्वीकृत (Approved)',
    statusRejected: 'अस्वीकृत (Rejected)',
    statusCompleted: 'पूर्ण (Completed)',
    statusOpen: 'खुला (Open)',
    statusInProgress: 'प्रगति पर (In Progress)',
    statusResolved: 'समाधान हो गया (Resolved)',
    statusClosed: 'बंद (Closed)',
    assistantTitle: 'AI ग्रामसेवा नागरिक सहायक',
    assistantSubtitle:
      'ग्राम पंचायत सेवाओं के बारे में बोलकर या लिखकर प्रश्न पूछें, या औपचारिक आवेदन पत्र तैयार करें।',
    drafterTitle: 'आवेदन पत्र ड्राफ्ट तैयार करें',
    generateDraftBtn: 'आवेदन ड्राफ्ट बनाएं',
    voicePrompt: 'बोलकर पूछें',
    voiceListening: 'सुन रहे हैं... बोलें',
  },
  en: {
    govBanner: 'Government of Maharashtra | Government of India',
    brand: 'GramSeva AI',
    portalSubtitle: 'Khairee Pannase Gram Panchayat Digital Service Portal',
    navHome: 'Home',
    navApply: 'Apply',
    navTrack: 'Track Status',
    navComplaint: 'Complaints',
    navSchemes: 'Schemes',
    navAssistant: 'AI Assistant',
    navProfile: 'My Profile',
    ctaLogin: 'Citizen Login',
    ctaPortal: 'My Portal',
    welcomeTitle: 'Welcome to GramSeva AI!',
    welcomeSubtitle: 'All Gram Panchayat citizen services in one simple place.',
    whichServiceHeading: 'Which service do you need?',
    serviceCards: {
      documents: {
        title: 'Document Applications',
        desc: 'Apply for Birth, Death, Residence or Income requests',
      },
      announcements: {
        title: 'Village Announcements',
        desc: 'View Gram Sabha meetings, water schedule & notices',
      },
      complaints: {
        title: 'Complaint Registration',
        desc: 'Report water supply, street light or road repair issues',
      },
      tracking: {
        title: 'Application Tracking',
        desc: 'Check live application status using your Tracking ID',
      },
      schemes: {
        title: 'Government Schemes',
        desc: 'Explore rural housing, water, farming & welfare schemes',
      },
      assistant: {
        title: 'AI Assistant',
        desc: 'Ask document or procedure questions in Marathi, Hindi or English',
      },
    },
    importantNoticesHeading: 'Important Announcements',
    headerNoticeLabel: 'Important Notice',
    noticesLoading: 'Loading notices...',
    noticesEmpty: 'No active announcements at the moment.',
    viewAllNotices: 'View All Notices',
    aiBoxTitle: 'AI GramSeva Assistant',
    aiBoxPrompt: 'Not sure which documents are needed? Type or speak your question.',
    aiBoxPlaceholder: 'Type your question here (e.g. Residence certificate documents)...',
    askBtn: 'Ask',
    trackPlaceholder: 'Enter Tracking ID (e.g. GS-2026-0001)',
    trackBtn: 'Check Status',
    disclaimer:
      'Notice: Requests submitted on GramSeva AI are reviewed by Khairee Pannase Gram Panchayat staff and do not automatically issue official government certificates.',
    footerLabel: 'GramSeva AI | Khairee Pannase Gram Panchayat Digital Services',
    statusPending: 'Pending',
    statusApproved: 'Approved',
    statusRejected: 'Rejected',
    statusCompleted: 'Completed',
    statusOpen: 'Pending',
    statusInProgress: 'In Progress',
    statusResolved: 'Completed',
    statusClosed: 'Closed',
    assistantTitle: 'AI GramSeva Citizen Assistant',
    assistantSubtitle:
      'Ask questions by typing or speaking, or prepare a formatted application letter in Marathi, Hindi, or English.',
    drafterTitle: 'Prepare Application Letter Draft',
    generateDraftBtn: 'Generate Application Draft',
    voicePrompt: 'Speak Question',
    voiceListening: 'Listening... Speak now',
  },
};

export function translateStatus(status: string, lang: AppLanguage): string {
  const t = TRANSLATIONS[lang];
  if (status === 'Submitted' || status === 'Under Review' || status === 'Pending') {
    return t.statusPending;
  }
  const map: Record<string, string> = {
    Approved: t.statusApproved,
    Rejected: t.statusRejected,
    Completed: t.statusCompleted,
    Open: t.statusOpen,
    'In Progress': t.statusInProgress,
    Resolved: t.statusResolved,
    Closed: t.statusClosed,
  };
  return map[status] || status;
}

const CATEGORY_MAP: Record<string, { mr: string; hi: string; en: string }> = {
  'Gram Sabha': { mr: 'ग्रामसभा', hi: 'ग्राम सभा', en: 'Gram Sabha' },
  'Water Supply': { mr: 'पाणीपुरवठा', hi: 'जल आपूर्ति', en: 'Water Supply' },
  'Public Notice': { mr: 'जाहीर सूचना', hi: 'सार्वजनिक सूचना', en: 'Public Notice' },
  Sanitation: { mr: 'स्वच्छता', hi: 'स्वच्छता', en: 'Sanitation' },
  Health: { mr: 'आरोग्य', hi: 'स्वास्थ्य', en: 'Health' },
  Agriculture: { mr: 'शेती विषयक', hi: 'कृषि', en: 'Agriculture' },
};

export function getLocalizedAnnouncement(
  ann: AnnouncementItem,
  lang: AppLanguage
): { title: string; content: string; category: string } {
  const title =
    lang === 'mr'
      ? ann.title_mr || ann.title
      : lang === 'hi'
        ? ann.title_hi || ann.title
        : ann.title_en || ann.title;

  const content =
    lang === 'mr'
      ? ann.content_mr || ann.content
      : lang === 'hi'
        ? ann.content_hi || ann.content
        : ann.content_en || ann.content;

  const catMapped = CATEGORY_MAP[ann.category];
  const category =
    lang === 'mr'
      ? ann.category_mr || catMapped?.mr || ann.category
      : lang === 'hi'
        ? ann.category_hi || catMapped?.hi || ann.category
        : catMapped?.en || ann.category;

  return { title, content, category };
}

export function translatePriority(priority: string, lang: AppLanguage): string {
  if (lang === 'mr') {
    if (priority === 'Urgent') return 'तातडीचे';
    if (priority === 'Important') return 'महत्त्वाचे';
    return 'सामान्य';
  }
  if (lang === 'hi') {
    if (priority === 'Urgent') return 'अत्यावश्यक';
    if (priority === 'Important') return 'महत्वपूर्ण';
    return 'सामान्य';
  }
  return priority;
}

const WARD_LABELS: Record<string, { mr: string; hi: string; en: string }> = {
  'Ward 1': { mr: 'प्रभाग १', hi: 'वार्ड 1', en: 'Ward 1' },
  'Ward 2': { mr: 'प्रभाग २', hi: 'वार्ड 2', en: 'Ward 2' },
  'Ward 3': { mr: 'प्रभाग ३', hi: 'वार्ड 3', en: 'Ward 3' },
  'Ward 4': { mr: 'प्रभाग ४', hi: 'वार्ड 4', en: 'Ward 4' },
  'Ward 5': { mr: 'प्रभाग ५', hi: 'वार्ड 5', en: 'Ward 5' },
};

export function getWardOptions(lang: AppLanguage): Array<{ value: string; label: string }> {
  return Object.entries(WARD_LABELS).map(([value, labels]) => ({
    value,
    label: labels[lang] || labels.en,
  }));
}

export function localizeWardName(ward: string, lang: AppLanguage): string {
  return WARD_LABELS[ward]?.[lang] || ward;
}

const GRIEVANCE_CATEGORY_MAP: Record<string, { mr: string; hi: string; en: string }> = {
  'Water Supply': { mr: 'पाणीपुरवठा', hi: 'जल आपूर्ति', en: 'Water Supply' },
  'Drainage & Sanitation': { mr: 'गटार व स्वच्छता', hi: 'जल निकासी व स्वच्छता', en: 'Drainage & Sanitation' },
  'Public Lighting': { mr: 'पथदिवे (स्ट्रीट लाईट)', hi: 'स्ट्रीट लाइट', en: 'Public Lighting' },
  'Road Safety': { mr: 'रस्ते व दुरुस्ती', hi: 'सड़क सुरक्षा व मरम्मत', en: 'Road Safety' },
  'General Civic Issue': { mr: 'इतर नागरी तक्रार', hi: 'अन्य नागरिक शिकायत', en: 'General Civic Issue' },
};

export function getGrievanceCategoryOptions(lang: AppLanguage): Array<{ value: string; label: string }> {
  return Object.entries(GRIEVANCE_CATEGORY_MAP).map(([value, labels]) => ({
    value,
    label: labels[lang] || labels.en,
  }));
}

export function localizeGrievanceCategory(cat: string, lang: AppLanguage): string {
  return GRIEVANCE_CATEGORY_MAP[cat]?.[lang] || cat;
}
