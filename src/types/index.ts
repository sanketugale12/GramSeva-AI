export type UserRole = 'citizen' | 'staff' | 'admin';
export type AppLanguage = 'en' | 'mr' | 'hi';
export type ApplicationStatus = 'Submitted' | 'Under Review' | 'Approved' | 'Rejected' | 'Completed';
export type GrievanceStatus = 'Open' | 'In Progress' | 'Resolved' | 'Closed';

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  preferred_language: AppLanguage;
  is_active: number;
  is_demo?: number;
  phone_verified?: number;
  created_at?: string;
  village_name?: string;
  ward_number?: string;
}

export interface CitizenProfile {
  village_name: string;
  ward_number: string;
  house_number: string;
  address: string;
  aadhaar_last4: string;
  occupation: string;
}

export interface ApplicationCategory {
  id: number;
  slug: string;
  name_en: string;
  name_mr: string;
  name_hi: string;
  description: string;
  required_documents: string;
  processing_days: number;
}

export interface ApplicationItem {
  id: number;
  tracking_id: string;
  citizen_id: number;
  category_id: number;
  category_name?: string;
  category_name_mr?: string;
  category_name_hi?: string;
  applicant_name: string;
  applicant_phone: string;
  ward_number: string;
  subject: string;
  description: string;
  status: ApplicationStatus;
  staff_remarks: string;
  submitted_at: string;
  updated_at: string;
  document_count?: number;
  required_documents?: string;
  processing_days?: number;
}

export interface ApplicationDocument {
  id: number;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  uploaded_at: string;
}

export interface StatusHistoryItem {
  id: number;
  old_status: string | null;
  new_status: string;
  remarks: string;
  changed_by_name?: string;
  changed_at: string;
}

export interface AnnouncementItem {
  id: number;
  title: string;
  content: string;
  title_en?: string;
  title_mr?: string;
  title_hi?: string;
  content_en?: string;
  content_mr?: string;
  content_hi?: string;
  category: string;
  category_mr?: string;
  category_hi?: string;
  priority: 'Normal' | 'Important' | 'Urgent';
  published_at: string;
  expires_at: string | null;
  is_active: number;
  author_name?: string;
}

export interface GrievanceItem {
  id: number;
  ticket_id: string;
  citizen_id: number;
  citizen_name?: string;
  category: string;
  subject: string;
  description: string;
  ward_number: string;
  status: GrievanceStatus;
  resolution_remarks: string;
  assigned_to_name?: string;
  created_at: string;
  updated_at: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  related_tracking_id: string | null;
  is_read: number;
  created_at: string;
}

export interface KnowledgeDoc {
  id: number;
  title: string;
  category: string;
  language: AppLanguage;
  content: string;
  source_document: string;
  chunk_index: number;
  created_at: string;
}

export interface AiUsageLogItem {
  id: number;
  ai_tool: string;
  model_name: string;
  task_performed: string;
  prompt_summary: string;
  response_summary: string;
  sources_used: string;
  latency_ms: number;
  status: string;
  user_name?: string;
  created_at: string;
}

export interface AdminUserRecord extends User {
  updated_at?: string;
  house_number?: string;
  address?: string;
  aadhaar_last4?: string;
  occupation?: string;
  application_count?: number;
  pending_application_count?: number;
  grievance_count?: number;
  document_count?: number;
}

export interface AdminUserApplication extends ApplicationItem {
  documents?: Array<ApplicationDocument & { application_id?: number }>;
}

export interface AdminUserDetailResponse {
  user: AdminUserRecord;
  profile: CitizenProfile & { updated_at?: string | null };
  applications: AdminUserApplication[];
  grievances: GrievanceItem[];
  notifications: NotificationItem[];
}

export interface DashboardStatsResponse {
  stats: {
    totalCitizens: number;
    totalUsers?: number;
    registeredUsers?: number;
    totalApplications: number;
    pendingApplications: number;
    approvedApplications: number;
    rejectedApplications: number;
    openComplaints: number;
    totalGrievances?: number;
    totalDocuments?: number;
    knowledgeCount: number;
    aiQueriesCount: number;
    totalAnnouncements?: number;
    totalSchemes?: number;
    totalCategories?: number;
  };
  byStatus: Array<{ status: string; count: number }>;
  byCategory: Array<{ category: string; count: number }>;
  recentApplications: ApplicationItem[];
  recentUsers?: AdminUserRecord[];
}

export interface GovernmentScheme {
  id: number;
  slug: string;
  title_en: string;
  title_mr: string;
  title_hi: string;
  department: string;
  level: 'Maharashtra State' | 'Central Government' | 'Gram Panchayat';
  category: string;
  benefits: string;
  eligibility: string;
  required_documents: string;
  how_to_apply: string;
  is_active: number;
  created_at: string;
}
