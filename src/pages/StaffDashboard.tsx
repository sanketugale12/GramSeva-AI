import React, { useCallback, useEffect, useState } from 'react';
import { LayoutDashboard, ClipboardCheck, MessageSquareWarning, Megaphone, X, Download } from 'lucide-react';
import { DashboardShell, type SidebarItem } from '../components/DashboardShell';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { getLocalizedAnnouncement, translatePriority } from '../i18n/translations';
import { api, extractApiError } from '../services/api';
import type {
  AnnouncementItem,
  ApplicationDocument,
  ApplicationItem,
  ApplicationStatus,
  DashboardStatsResponse,
  GrievanceItem,
  GrievanceStatus,
  StatusHistoryItem,
} from '../types';

export function StaffDashboard() {
  const { language } = useAuth();
  const [tab, setTab] = useState('overview');

  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [grievances, setGrievances] = useState<GrievanceItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [reviewing, setReviewing] = useState<{
    application: ApplicationItem;
    documents: ApplicationDocument[];
    history: StatusHistoryItem[];
  } | null>(null);
  const [nextStatus, setNextStatus] = useState<ApplicationStatus>('Under Review');
  const [staffRemarks, setStaffRemarks] = useState('');

  const [editingGrv, setEditingGrv] = useState<GrievanceItem | null>(null);
  const [grvStatus, setGrvStatus] = useState<GrievanceStatus>('In Progress');
  const [grvRemarks, setGrvRemarks] = useState('');

  const [annForm, setAnnForm] = useState({
    id: null as number | null,
    title: '',
    content: '',
    category: 'Public Notice',
    priority: 'Normal' as 'Normal' | 'Important' | 'Urgent',
  });
  const [deleteAnnId, setDeleteAnnId] = useState<number | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [statsRes, appsRes, grvRes, annRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/applications'),
        api.get('/grievances'),
        api.get('/announcements?include_inactive=true'),
      ]);
      setStats(statsRes.data);
      setApplications(appsRes.data.applications || []);
      setGrievances(grvRes.data.grievances || []);
      setAnnouncements(annRes.data.announcements || []);
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err, 'Failed to load staff dashboard.') });
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openReview = async (id: number) => {
    const res = await api.get(`/applications/${id}`);
    setReviewing(res.data);
    setNextStatus(res.data.application.status);
    setStaffRemarks(res.data.application.staff_remarks || '');
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewing) return;
    try {
      const res = await api.patch(`/applications/${reviewing.application.id}/status`, {
        status: nextStatus,
        remarks: staffRemarks,
      });
      setBanner({
        type: 'ok',
        text: `Updated ${reviewing.application.tracking_id} to ${nextStatus}. (${res.data.automation?.message || 'Citizen notified'})`,
      });
      setReviewing(null);
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const downloadAttachment = async (appId: number, doc: ApplicationDocument) => {
    try {
      const res = await api.get(`/applications/${appId}/documents/${doc.id}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.original_filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err, 'Unable to download attachment.') });
    }
  };

  const handleUpdateGrievance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGrv) return;
    try {
      await api.patch(`/grievances/${editingGrv.id}`, {
        status: grvStatus,
        resolution_remarks: grvRemarks,
      });
      setBanner({ type: 'ok', text: `Grievance ${editingGrv.ticket_id} updated.` });
      setEditingGrv(null);
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (annForm.id) {
        await api.put(`/announcements/${annForm.id}`, annForm);
        setBanner({ type: 'ok', text: 'सूचना अद्यतनित केली.' });
      } else {
        await api.post('/announcements', annForm);
        setBanner({ type: 'ok', text: 'नवीन सूचना प्रसिद्ध केली.' });
      }
      setAnnForm({ id: null, title: '', content: '', category: 'Public Notice', priority: 'Normal' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const confirmDeleteAnnouncement = async () => {
    if (!deleteAnnId) return;
    try {
      await api.delete(`/announcements/${deleteAnnId}`);
      setBanner({ type: 'ok', text: 'सूचना काढून टाकली.' });
      setDeleteAnnId(null);
      await loadAll();
    } catch (err) {
      setBanner({ type: 'err', text: extractApiError(err) });
    }
  };

  const filteredApps = applications.filter((a) => {
    const matchStatus = statusFilter === 'All' || a.status === statusFilter;
    const q = searchQ.trim().toLowerCase();
    const matchQ =
      !q ||
      a.tracking_id.toLowerCase().includes(q) ||
      a.applicant_name.toLowerCase().includes(q) ||
      a.subject.toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  const navItems: SidebarItem[] = [
    { id: 'overview', label: language === 'mr' ? 'सारांश' : 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'queue', label: language === 'mr' ? 'अर्ज तपासणी' : 'Application Queue', icon: <ClipboardCheck className="w-4 h-4" /> },
    { id: 'grievances', label: language === 'mr' ? 'तक्रार निवारण' : 'Complaints', icon: <MessageSquareWarning className="w-4 h-4" /> },
    { id: 'announcements', label: language === 'mr' ? 'सूचना व्यवस्थापन' : 'Announcements', icon: <Megaphone className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      title={language === 'mr' ? 'ग्रामपंचायत कर्मचारी पोर्टल' : 'Gram Panchayat Staff Portal'}
      breadcrumb="GramSeva AI / कर्मचारी कक्ष"
      items={navItems}
      activeTab={tab}
      onSelectTab={setTab}
    >
      {banner && (
        <div
          className={`mb-5 p-3.5 rounded-md border text-sm font-medium flex items-center justify-between ${
            banner.type === 'ok' ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-xs underline ml-4">
            बंद करा
          </button>
        </div>
      )}

      {tab === 'overview' && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-300 rounded-lg p-4">
              <p className="text-xs font-semibold text-slate-600">नोंदणीकृत नागरिक</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0B3B6E] tabular-nums">{stats.stats.totalCitizens}</p>
            </div>
            <div className="bg-white border border-slate-300 rounded-lg p-4">
              <p className="text-xs font-semibold text-slate-600">एकूण अर्ज</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0B3B6E] tabular-nums">{stats.stats.totalApplications}</p>
            </div>
            <div className="bg-white border border-slate-300 rounded-lg p-4">
              <p className="text-xs font-semibold text-amber-800">प्रलंबित (Pending)</p>
              <p className="mt-1 font-mono text-2xl font-bold text-amber-800 tabular-nums">{stats.stats.pendingApplications}</p>
            </div>
            <div className="bg-white border border-slate-300 rounded-lg p-4">
              <p className="text-xs font-semibold text-emerald-800">मंजूर / पूर्ण</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-800 tabular-nums">{stats.stats.approvedApplications}</p>
            </div>
            <div className="bg-white border border-slate-300 rounded-lg p-4">
              <p className="text-xs font-semibold text-red-800">प्रलंबित तक्रारी</p>
              <p className="mt-1 font-mono text-2xl font-bold text-red-800 tabular-nums">{stats.stats.openComplaints}</p>
            </div>
          </div>

          <div className="bg-white border border-slate-300 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-[#FAFBFD]">
              <h2 className="font-display text-base font-bold text-[#0B3B6E]">अलीकडील अर्ज</h2>
              <button type="button" onClick={() => setTab('queue')} className="text-xs font-bold text-[#E86100] hover:underline">
                सर्व अर्ज पहा →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-100 border-b border-slate-300 text-xs text-slate-700">
                  <tr>
                    <th className="px-4 py-3 font-bold">क्रमांक</th>
                    <th className="px-4 py-3 font-bold">अर्जदार</th>
                    <th className="px-4 py-3 font-bold">विषय</th>
                    <th className="px-4 py-3 font-bold">स्थिती</th>
                    <th className="px-4 py-3 font-bold text-right">कार्यवाही</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {stats.recentApplications.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-[#0B3B6E] tabular-nums">{a.tracking_id}</td>
                      <td className="px-4 py-3 text-slate-800">{a.applicant_name}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{a.subject}</td>
                      <td className="px-4 py-3"><StatusBadge status={a.status} language={language} /></td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openReview(a.id)}
                          className="px-3.5 py-1.5 text-xs font-bold text-white bg-[#0B3B6E] rounded-md hover:bg-[#082D54]"
                        >
                          तपासा
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'queue' && (
        <div className="bg-white border border-slate-300 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-3 justify-between bg-[#FAFBFD]">
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="अर्ज क्रमांक, नाव किंवा विषय शोधा..."
              className="px-3.5 py-2 text-sm bg-white border border-slate-400 rounded-md sm:w-80"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3.5 py-2 text-sm bg-white border border-slate-400 rounded-md"
            >
              <option value="All">सर्व स्थिती</option>
              <option value="Submitted">Submitted (Pending)</option>
              <option value="Under Review">Under Review (Pending)</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 border-b border-slate-300 text-xs text-slate-700">
                <tr>
                  <th className="px-4 py-3 font-bold">क्रमांक</th>
                  <th className="px-4 py-3 font-bold">अर्जदार व प्रभाग</th>
                  <th className="px-4 py-3 font-bold">विषय व सेवा</th>
                  <th className="px-4 py-3 font-bold">स्थिती</th>
                  <th className="px-4 py-3 font-bold text-right">कार्यवाही</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredApps.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-[#0B3B6E] tabular-nums">{a.tracking_id}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{a.applicant_name}</p>
                      <p className="text-xs text-slate-500">{a.ward_number}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{a.subject}</p>
                      <p className="text-xs text-slate-500">{a.category_name_mr || a.category_name}</p>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={a.status} language={language} /></td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openReview(a.id)}
                        className="px-3.5 py-2 text-xs font-bold text-white bg-[#0B3B6E] rounded-md hover:bg-[#082D54]"
                      >
                        स्थिती बदला
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'grievances' && (
        <div className="bg-white border border-slate-300 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-[#FAFBFD]">
            <h2 className="font-display text-base font-bold text-[#0B3B6E]">नागरिक तक्रार निवारण कक्ष</h2>
          </div>
          <div className="divide-y divide-slate-200">
            {grievances.map((g) => (
              <div key={g.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-xs text-slate-500 tabular-nums">
                    {g.ticket_id} · {g.citizen_name} · {g.ward_number} · {g.category}
                  </p>
                  <p className="mt-1 font-bold text-sm text-slate-900">{g.subject}</p>
                  <p className="mt-1 text-xs text-slate-700">{g.description}</p>
                  {g.resolution_remarks && (
                    <p className="mt-1.5 text-xs text-emerald-900">शेरा: {g.resolution_remarks}</p>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusBadge status={g.status} language={language} />
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGrv(g);
                      setGrvStatus(g.status);
                      setGrvRemarks(g.resolution_remarks || '');
                    }}
                    className="px-3.5 py-2 text-xs font-bold border border-[#0B3B6E] text-[#0B3B6E] rounded-md hover:bg-[#EAF1F8]"
                  >
                    निराकरण करा
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSaveAnnouncement} className="lg:col-span-5 bg-white border border-slate-300 rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0B3B6E]">
              {annForm.id ? 'सूचना संपादित करा' : 'नवीन सूचना प्रसिद्ध करा'}
            </h2>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">शीर्षक *</label>
              <input
                type="text"
                required
                minLength={3}
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">प्रकार</label>
                <select
                  value={annForm.category}
                  onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })}
                  className="w-full px-3 py-2.5 text-sm border border-slate-400 rounded-md bg-white"
                >
                  <option>Public Notice</option>
                  <option>Gram Sabha</option>
                  <option>Water Supply</option>
                  <option>Sanitation</option>
                  <option>Infrastructure</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">प्राधान्य</label>
                <select
                  value={annForm.priority}
                  onChange={(e) => setAnnForm({ ...annForm, priority: e.target.value as 'Normal' | 'Important' | 'Urgent' })}
                  className="w-full px-3 py-2.5 text-sm border border-slate-400 rounded-md bg-white"
                >
                  <option value="Normal">Normal</option>
                  <option value="Important">Important</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">सविस्तर सूचना *</label>
              <textarea
                required
                minLength={10}
                rows={4}
                value={annForm.content}
                onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
                className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
              />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="flex-1 py-3 text-base font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600]">
                {annForm.id ? 'जतन करा' : 'सूचना प्रसिद्ध करा'}
              </button>
              {annForm.id && (
                <button
                  type="button"
                  onClick={() => setAnnForm({ id: null, title: '', content: '', category: 'Public Notice', priority: 'Normal' })}
                  className="px-4 py-2 text-sm border border-slate-300 rounded-md"
                >
                  रद्द करा
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-300 rounded-lg divide-y divide-slate-200">
            {announcements.map((a) => {
              const loc = getLocalizedAnnouncement(a, language);
              return (
                <div key={a.id} className="p-5 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">
                      {loc.category} · {translatePriority(a.priority, language)} ·{' '}
                      <span className="font-mono tabular-nums">{a.published_at.slice(0, 10)}</span>
                    </p>
                    <h3 className="mt-1 font-bold text-sm text-slate-900">{loc.title}</h3>
                    <p className="mt-1 text-xs text-slate-700">{loc.content}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setAnnForm({
                          id: a.id,
                          title: loc.title,
                          content: loc.content,
                          category: a.category,
                          priority: a.priority,
                        })
                      }
                      className="px-3 py-1.5 text-xs font-semibold border border-slate-400 rounded-md hover:bg-slate-50"
                    >
                      {language === 'mr' ? 'संपादित' : language === 'hi' ? 'संपादित' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteAnnId(a.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-300 rounded-md hover:bg-red-50"
                    >
                      {language === 'mr' ? 'काढा' : language === 'hi' ? 'हटाएं' : 'Delete'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {reviewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white border-2 border-[#0B3B6E] rounded-lg max-w-xl w-full max-h-[88vh] overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <p className="font-mono text-xs text-slate-500">{reviewing.application.tracking_id} · {reviewing.application.applicant_name}</p>
                <h3 className="font-display text-lg font-bold text-[#0B3B6E]">{reviewing.application.subject}</h3>
              </div>
              <button type="button" onClick={() => setReviewing(null)} className="p-1.5 rounded hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <p className="text-sm text-slate-800">{reviewing.application.description}</p>

              {reviewing.documents.length > 0 && (
                <div className="p-3 bg-[#EAF1F8] border border-blue-200 rounded-md">
                  <p className="text-xs font-bold text-[#0B3B6E] mb-2">जोडलेली कागदपत्रे</p>
                  <div className="flex flex-wrap gap-2">
                    {reviewing.documents.map((doc) => (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => downloadAttachment(reviewing.application.id, doc)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded hover:bg-slate-100"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{doc.original_filename}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleUpdateStatus} className="space-y-4 pt-2 border-t border-slate-200">
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1">स्थिती निवडा</label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as ApplicationStatus)}
                    className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md bg-white"
                  >
                    <option value="Submitted">Pending — Submitted</option>
                    <option value="Under Review">Pending — Under Review</option>
                    <option value="Approved">Approved (मंजूर)</option>
                    <option value="Rejected">Rejected (नाकारले)</option>
                    <option value="Completed">Completed (पूर्ण झाले)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1">कर्मचारी शेरा</label>
                  <textarea
                    rows={3}
                    required
                    value={staffRemarks}
                    onChange={(e) => setStaffRemarks(e.target.value)}
                    placeholder="कागदपत्र तपासणीबद्दल शेरा लिहा..."
                    className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <button type="button" onClick={() => setReviewing(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-md">
                    रद्द करा
                  </button>
                  <button type="submit" className="px-5 py-2 text-sm font-bold text-white bg-[#E86100] rounded-md hover:bg-[#cf5600]">
                    जतन करा
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {editingGrv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white border-2 border-[#0B3B6E] rounded-lg max-w-lg w-full p-6">
            <h3 className="font-display text-lg font-bold text-[#0B3B6E]">तक्रार अद्यतनित करा: {editingGrv.ticket_id}</h3>
            <form onSubmit={handleUpdateGrievance} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">स्थिती</label>
                <select
                  value={grvStatus}
                  onChange={(e) => setGrvStatus(e.target.value as GrievanceStatus)}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md bg-white"
                >
                  <option value="Open">Open (Pending)</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved (Completed)</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">निराकरण शेरा</label>
                <textarea
                  rows={3}
                  value={grvRemarks}
                  onChange={(e) => setGrvRemarks(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-base border border-slate-400 rounded-md"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setEditingGrv(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-md">
                  रद्द करा
                </button>
                <button type="submit" className="px-5 py-2 text-sm font-bold text-white bg-[#0B3B6E] rounded-md">
                  जतन करा
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteAnnId !== null}
        title="सूचना काढून टाका"
        message="तुम्हाला ही जाहीर सूचना खरोखर काढून टाकायची आहे का?"
        confirmLabel="काढून टाका"
        destructive
        onConfirm={confirmDeleteAnnouncement}
        onCancel={() => setDeleteAnnId(null)}
      />
    </DashboardShell>
  );
}
