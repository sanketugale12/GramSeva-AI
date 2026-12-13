import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

process.env.GRAMSEVA_DB_PATH = ':memory:';
process.env.DEMO_MODE = 'true';

import { createApp } from '../../server.ts';
import { closeDb } from '../db.ts';

let server: http.Server;
let baseUrl = '';
let citizenToken = '';
let staffToken = '';
let createdTrackingId = '';
let createdAppId = 0;

async function req(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<{ status: number; data: Record<string, any> }> {
  const headers: Record<string, string> = {};
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json()) as Record<string, any>;
  return { status: res.status, data };
}

describe('GramSeva AI End-to-End API Integration Suite', () => {
  before(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    closeDb();
  });

  it('TC-01: Citizen registration verifies mobile OTP and creates account, profile, and JWT', async () => {
    const unverified = await req('/api/auth/register', {
      method: 'POST',
      body: {
        full_name: 'Meena Jadhav',
        email: 'meena@village.test',
        phone: '+91 98230 55441',
        password: 'SecurePassword123',
      },
    });
    assert.equal(unverified.status, 400);

    const otpReq = await req('/api/auth/mobile-otp/request', {
      method: 'POST',
      body: { phone: '+91 98230 55441', purpose: 'register' },
    });
    assert.equal(otpReq.status, 200);
    assert.match(String(otpReq.data.preview_otp), /^\d{6}$/);

    const otpVerify = await req('/api/auth/register-otp/verify', {
      method: 'POST',
      body: { phone: '9823055441', otp: otpReq.data.preview_otp },
    });
    assert.equal(otpVerify.status, 200);
    assert.ok(otpVerify.data.phone_verification_token);

    const res = await req('/api/auth/register', {
      method: 'POST',
      body: {
        full_name: 'Meena Jadhav',
        email: 'meena@village.test',
        phone: '+91 98230 55441',
        phone_verification_token: otpVerify.data.phone_verification_token,
        password: 'SecurePassword123',
        preferred_language: 'mr',
        ward_number: 'Ward 3',
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.user.role, 'citizen');
    assert.equal(res.data.user.phone_verified, 1);
    assert.ok(res.data.access_token);
  });

  it('TC-02: User login with valid credentials succeeds', async () => {
    const res = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'meena@village.test', password: 'SecurePassword123' },
    });
    assert.equal(res.status, 200);
    assert.ok(res.data.access_token);
    citizenToken = res.data.access_token;
  });

  it('TC-03: Login with invalid credentials fails with 401', async () => {
    const res = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'meena@village.test', password: 'WrongPassword!' },
    });
    assert.equal(res.status, 401);
  });

  it('TC-04: Unauthorized access to protected endpoints is rejected with 401/403', async () => {
    const unauthApps = await req('/api/applications');
    assert.equal(unauthApps.status, 401);

    const unauthAnnouncements = await req('/api/announcements');
    assert.equal(unauthAnnouncements.status, 401);

    const unauthCategories = await req('/api/categories');
    assert.equal(unauthCategories.status, 401);

    const unauthAi = await req('/api/ai/chat', {
      method: 'POST',
      body: { question: 'Need residence certificate documents', language: 'en' },
    });
    assert.equal(unauthAi.status, 401);

    const unauthTranscribe = await req('/api/ai/transcribe', {
      method: 'POST',
      body: { audioBase64: '', language: 'mr' },
    });
    assert.equal(unauthTranscribe.status, 401);

    const forbidden = await req('/api/admin/users', { token: citizenToken });
    assert.equal(forbidden.status, 403);
  });

  it('TC-05: Citizen submits a new online application and receives tracking ID', async () => {
    const res = await req('/api/applications', {
      method: 'POST',
      token: citizenToken,
      body: {
        category_id: 3,
        applicant_name: 'Meena Jadhav',
        applicant_phone: '+91 98230 55441',
        ward_number: 'Ward 3',
        subject: 'Residence Verification for College Admission',
        description: 'Requesting residence certificate verification for Ward 3 house.',
      },
    });
    assert.equal(res.status, 201);
    assert.match(res.data.application.tracking_id, /^GS-\d{4}-\d{4}$/);
    createdTrackingId = res.data.application.tracking_id;
    createdAppId = res.data.application.id;
  });

  it('TC-06: Registered user tracks an application using its tracking ID', async () => {
    const unauthTrack = await req(`/api/tracking/${createdTrackingId}`);
    assert.equal(unauthTrack.status, 401);

    const res = await req(`/api/tracking/${createdTrackingId}`, { token: citizenToken });
    assert.equal(res.status, 200);
    assert.equal(res.data.application.tracking_id, createdTrackingId);
    assert.equal(res.data.application.status, 'Submitted');
    assert.ok(Array.isArray(res.data.history));
    assert.equal(res.data.history.length, 1);
  });

  it('TC-07: Authorized staff updates application status and appends history', async () => {
    const staffSession = await req('/api/auth/demo-session', {
      method: 'POST',
      body: { role: 'staff' },
    });
    assert.equal(staffSession.status, 200);
    staffToken = staffSession.data.access_token;

    const patchRes = await req(`/api/applications/${createdAppId}/status`, {
      method: 'PATCH',
      token: staffToken,
      body: { status: 'Approved', remarks: 'Verified house tax register record.' },
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.data.application.status, 'Approved');

    const trackAfter = await req(`/api/tracking/${createdTrackingId}`, { token: citizenToken });
    assert.equal(trackAfter.data.history.length, 2);
  });

  it('TC-08: Staff creates an announcement and signed-in citizens retrieve it', async () => {
    const postRes = await req('/api/announcements', {
      method: 'POST',
      token: staffToken,
      body: {
        title: 'Special Vaccination & Health Camp',
        content: 'Health checkup camp at Gram Panchayat hall on Saturday 9 AM.',
        category: 'Public Notice',
        priority: 'Important',
      },
    });
    assert.equal(postRes.status, 201);

    const listRes = await req('/api/announcements', { token: citizenToken });
    assert.equal(listRes.status, 200);
    assert.ok(listRes.data.announcements.some((a: any) => a.title === 'Special Vaccination & Health Camp'));
  });

  it('TC-09: AI chatbot answers using grounded knowledge base sources (EN & MR)', async () => {
    const resEn = await req('/api/ai/chat', {
      method: 'POST',
      token: citizenToken,
      body: { question: 'What documents are required for a residence certificate?', language: 'en' },
    });
    assert.equal(resEn.status, 200);
    assert.ok(resEn.data.answer.length > 20);
    assert.ok(resEn.data.sources.length >= 1);

    const resMr = await req('/api/ai/chat', {
      method: 'POST',
      token: citizenToken,
      body: { question: 'निवास प्रमाणपत्रासाठी कोणती कागदपत्रे लागतात?', language: 'mr' },
    });
    assert.equal(resMr.status, 200);
    assert.ok(resMr.data.sources.length >= 1);
  });

  it('TC-10: Citizen submits a grievance and retrieves it', async () => {
    const postRes = await req('/api/grievances', {
      method: 'POST',
      token: citizenToken,
      body: {
        category: 'Water Supply',
        ward_number: 'Ward 3',
        subject: 'Broken tap valve near Primary School',
        description: 'Community standpost valve has been leaking continuously since yesterday.',
      },
    });
    assert.equal(postRes.status, 201);
    assert.match(postRes.data.grievance.ticket_id, /^GRV-\d{4}-\d{3}$/);

    const getRes = await req('/api/grievances', { token: citizenToken });
    assert.equal(getRes.status, 200);
    assert.ok(getRes.data.grievances.some((g: any) => g.subject === 'Broken tap valve near Primary School'));
  });

  it('TC-11: Controlled MCP server validates input and returns application status safely', async () => {
    const invalid = await req('/api/mcp/call', {
      method: 'POST',
      token: citizenToken,
      body: { tool: 'get_application_status', arguments: { tracking_id: 'BAD-ID' } },
    });
    assert.equal(invalid.status, 400);

    const valid = await req('/api/mcp/call', {
      method: 'POST',
      token: citizenToken,
      body: { tool: 'get_application_status', arguments: { tracking_id: createdTrackingId } },
    });
    assert.equal(valid.status, 200);
    assert.equal(valid.data.result.status, 'Approved');
    assert.equal(valid.data.result.applicant_phone, undefined);
  });

  it('TC-12: Mobile login requires real-time OTP verification for registered citizens only', async () => {
    const bad = await req('/api/auth/mobile-otp/request', {
      method: 'POST',
      body: { phone: '12345', purpose: 'login' },
    });
    assert.equal(bad.status, 400);

    const unregistered = await req('/api/auth/mobile-otp/request', {
      method: 'POST',
      body: { phone: '9823099887', purpose: 'login' },
    });
    assert.equal(unregistered.status, 404);

    // Register Suresh with verified mobile OTP first
    const regOtpReq = await req('/api/auth/mobile-otp/request', {
      method: 'POST',
      body: { phone: '9823011223', purpose: 'register' },
    });
    assert.equal(regOtpReq.status, 200);

    const regOtpVer = await req('/api/auth/register-otp/verify', {
      method: 'POST',
      body: { phone: '9823011223', otp: regOtpReq.data.preview_otp },
    });
    assert.equal(regOtpVer.status, 200);

    const reg = await req('/api/auth/register', {
      method: 'POST',
      body: {
        full_name: 'Suresh Kulkarni',
        email: 'suresh@village.test',
        phone: '9823011223',
        phone_verification_token: regOtpVer.data.phone_verification_token,
        password: 'SecurePassword123',
        preferred_language: 'mr',
        ward_number: 'Ward 2',
      },
    });
    assert.equal(reg.status, 201);

    // Unverified mobile-login without OTP must be rejected
    const noOtp = await req('/api/auth/mobile-login', {
      method: 'POST',
      body: { phone: '+91 98230 11223' },
    });
    assert.equal(noOtp.status, 400);

    // Request login OTP
    const loginOtpReq = await req('/api/auth/mobile-otp/request', {
      method: 'POST',
      body: { phone: '+91 98230 11223', purpose: 'login' },
    });
    assert.equal(loginOtpReq.status, 200);
    assert.match(String(loginOtpReq.data.preview_otp), /^\d{6}$/);

    // Wrong OTP rejected
    const badOtp = await req('/api/auth/mobile-otp/verify', {
      method: 'POST',
      body: { phone: '9823011223', otp: '000000' },
    });
    assert.equal(badOtp.status, 400);

    // Correct OTP succeeds
    const signedIn = await req('/api/auth/mobile-otp/verify', {
      method: 'POST',
      body: { phone: '+91 98230 11223', otp: loginOtpReq.data.preview_otp },
    });
    assert.equal(signedIn.status, 200);
    assert.equal(signedIn.data.user.role, 'citizen');
    assert.equal(signedIn.data.user.id, reg.data.user.id);
    assert.ok(signedIn.data.access_token);
  });

  it('TC-13: Announcements include MR/HI/EN translations and AI covers Khairee Pannase queries in selected language', async () => {
    const annRes = await req('/api/announcements', { token: citizenToken });
    assert.equal(annRes.status, 200);
    const first = annRes.data.announcements[0];
    assert.ok(first.title_mr && first.title_mr.includes('खैरी पन्नासे'));
    assert.ok(first.title_hi && first.title_hi.includes('खैरी पन्नासे'));
    assert.ok(first.title_en && first.title_en.includes('Khairee Pannase'));

    const aiMr = await req('/api/ai/chat', {
      method: 'POST',
      token: citizenToken,
      body: { question: 'विवाह नोंदणी किंवा घरपट्टी ८अ साठी काय लागते?', language: 'mr' },
    });
    assert.equal(aiMr.status, 200);
    assert.ok(aiMr.data.answer.length > 20);
    assert.ok(
      aiMr.data.answer.includes('खैरी पन्नासे') ||
        aiMr.data.answer.includes('विवाह') ||
        aiMr.data.answer.includes('घरपट्टी') ||
        aiMr.data.answer.includes('ग्रामपंचायत')
    );
    assert.ok(aiMr.data.sources.length >= 1);

    const aiHi = await req('/api/ai/chat', {
      method: 'POST',
      token: citizenToken,
      body: { question: 'मृत्यु प्रमाण पत्र और नल कनेक्शन की जानकारी दें', language: 'hi' },
    });
    assert.equal(aiHi.status, 200);
    assert.ok(aiHi.data.answer.length > 20);
    assert.ok(
      aiHi.data.answer.includes('खैरी पन्नासे') ||
        aiHi.data.answer.includes('मृत्यु') ||
        aiHi.data.answer.includes('ग्राम पंचायत')
    );
    assert.ok(aiHi.data.sources.length >= 1);
  });

  it('TC-14: Speech transcription endpoint rejects empty audio payload', async () => {
    const res = await req('/api/ai/transcribe', {
      method: 'POST',
      token: citizenToken,
      body: { audioBase64: '', language: 'mr' },
    });
    assert.equal(res.status, 400);
    assert.ok(String(res.data.detail).toLowerCase().includes('no audio'));
  });

  it('TC-15: Forgot password supports verification via Email OR Mobile OTP (or both)', async () => {
    // Legacy both-check mismatch still rejected
    const mismatch = await req('/api/auth/forgot-password/request', {
      method: 'POST',
      body: { method: 'both', email: 'meena@village.test', phone: '9999999999' },
    });
    assert.equal(mismatch.status, 400);

    // 1. Reset using Email verification alone
    const emailReq = await req('/api/auth/forgot-password/request', {
      method: 'POST',
      body: { method: 'email', email: 'meena@village.test' },
    });
    assert.equal(emailReq.status, 200);
    assert.equal(emailReq.data.sent, true);
    assert.equal(emailReq.data.method, 'email');
    assert.match(String(emailReq.data.preview_otp), /^\d{6}$/);

    const badOtp = await req('/api/auth/forgot-password/reset', {
      method: 'POST',
      body: {
        method: 'email',
        email: 'meena@village.test',
        otp: '000000',
        new_password: 'EmailResetPassword1',
      },
    });
    assert.equal(badOtp.status, 400);

    const emailReset = await req('/api/auth/forgot-password/reset', {
      method: 'POST',
      body: {
        method: 'email',
        email: 'meena@village.test',
        otp: emailReq.data.preview_otp,
        new_password: 'EmailResetPassword1',
      },
    });
    assert.equal(emailReset.status, 200);
    assert.equal(emailReset.data.ok, true);

    const oldLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'meena@village.test', password: 'SecurePassword123' },
    });
    assert.equal(oldLogin.status, 401);

    // 2. Reset using Mobile OTP verification alone
    const otpReq = await req('/api/auth/forgot-password/request', {
      method: 'POST',
      body: { method: 'otp', phone: '9823055441' },
    });
    assert.equal(otpReq.status, 200);
    assert.equal(otpReq.data.sent, true);
    assert.equal(otpReq.data.method, 'otp');
    assert.match(String(otpReq.data.preview_otp), /^\d{6}$/);

    const otpReset = await req('/api/auth/forgot-password/reset', {
      method: 'POST',
      body: {
        method: 'otp',
        phone: '9823055441',
        otp: otpReq.data.preview_otp,
        new_password: 'NewSecurePassword99',
      },
    });
    assert.equal(otpReset.status, 200);
    assert.equal(otpReset.data.ok, true);

    const newLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'meena@village.test', password: 'NewSecurePassword99' },
    });
    assert.equal(newLogin.status, 200);
    assert.ok(newLogin.data.access_token);
  });

  it('TC-16: User profile page endpoints read/update profile and change password securely', async () => {
    const meRes = await req('/api/auth/me', { token: citizenToken });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.user.email, 'meena@village.test');
    assert.equal(meRes.data.user.phone_verified, 1);

    const updateRes = await req('/api/auth/profile', {
      method: 'PUT',
      token: citizenToken,
      body: {
        full_name: 'Meena R. Jadhav',
        preferred_language: 'mr',
        village_name: 'Khairee Pannase Gram Panchayat',
        ward_number: 'Ward 4',
        house_number: '218',
        occupation: 'Farmer',
        address: 'Near Hanuman Mandir, Khairee Pannase',
        aadhaar_last4: '4321',
      },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.user.full_name, 'Meena R. Jadhav');
    assert.equal(updateRes.data.profile.house_number, '218');
    assert.equal(updateRes.data.profile.aadhaar_last4, '4321');

    const badPw = await req('/api/auth/change-password', {
      method: 'POST',
      token: citizenToken,
      body: { current_password: 'WrongPassword123', new_password: 'FinalPassword777' },
    });
    assert.equal(badPw.status, 401);

    const goodPw = await req('/api/auth/change-password', {
      method: 'POST',
      token: citizenToken,
      body: { current_password: 'NewSecurePassword99', new_password: 'FinalPassword777' },
    });
    assert.equal(goodPw.status, 200);
    assert.equal(goodPw.data.ok, true);
  });

  it('TC-17: Concise rural application and grievance forms submit cleanly without strict length blocks', async () => {
    const shortApp = await req('/api/applications', {
      method: 'POST',
      token: citizenToken,
      body: {
        category_id: 3,
        applicant_name: 'Meena R. Jadhav',
        applicant_phone: '9823055441',
        ward_number: 'Ward 4',
        description: 'अर्ज आहे',
      },
    });
    assert.equal(shortApp.status, 201);
    assert.match(shortApp.data.application.tracking_id, /^GS-\d{4}-\d{4}$/);

    const shortGrv = await req('/api/grievances', {
      method: 'POST',
      token: citizenToken,
      body: {
        category: 'Water Supply',
        ward_number: 'Ward 4',
        subject: 'नळ बंद',
        description: 'पाणी नाही',
      },
    });
    assert.equal(shortGrv.status, 201);
    assert.match(shortGrv.data.grievance.ticket_id, /^GRV-\d{4}-\d{3}$/);
  });

  it('TC-18: Citizen can upload multiple document files with one application', async () => {
    const fd = new FormData();
    fd.append('category_id', '3');
    fd.append('applicant_name', 'Meena R. Jadhav');
    fd.append('applicant_phone', '9823055441');
    fd.append('ward_number', 'Ward 4');
    fd.append('description', 'Multiple certificates attached for residence proof.');
    fd.append('attachments', new Blob(['Aadhaar copy content'], { type: 'text/plain' }), 'aadhaar.txt');
    fd.append('attachments', new Blob(['Electricity bill content'], { type: 'text/plain' }), 'light_bill.txt');
    fd.append('attachments', new Blob(['Ration card content'], { type: 'text/plain' }), 'ration_card.txt');

    const uploadRes = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${citizenToken}` },
      body: fd,
    });
    assert.equal(uploadRes.status, 201);
    const body = (await uploadRes.json()) as Record<string, any>;
    assert.equal(body.documents.length, 3);

    const detailRes = await req(`/api/applications/${body.application.id}`, { token: citizenToken });
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.data.documents.length, 3);
    const names = detailRes.data.documents.map((d: any) => d.original_filename);
    assert.ok(names.includes('aadhaar.txt'));
    assert.ok(names.includes('light_bill.txt'));
    assert.ok(names.includes('ration_card.txt'));

    const docDownload = await fetch(
      `${baseUrl}/api/applications/${body.application.id}/documents/${detailRes.data.documents[0].id}`,
      { headers: { Authorization: `Bearer ${citizenToken}` } }
    );
    assert.equal(docDownload.status, 200);
  });

  it('TC-19: Citizen Login and Admin Login enforce portal role separation', async () => {
    // Citizen trying Admin Login is rejected with 403
    const citizenOnAdminPortal = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'meena@village.test', password: 'FinalPassword777', portal: 'admin' },
    });
    assert.equal(citizenOnAdminPortal.status, 403);

    // Citizen on Citizen Login succeeds
    const citizenOnCitizenPortal = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'meena@village.test', password: 'FinalPassword777', portal: 'citizen' },
    });
    assert.equal(citizenOnCitizenPortal.status, 200);
    assert.equal(citizenOnCitizenPortal.data.user.role, 'citizen');

    // Claim Admin account (first-run setup) and test Admin Login vs Citizen Login
    const claimed = await req('/api/auth/claim-admin', {
      method: 'POST',
      body: {
        full_name: 'Sarpanch Khairee Pannase',
        email: 'sarpanch.admin@village.test',
        password: 'AdminPassword123',
      },
    });
    assert.equal(claimed.status, 201);
    assert.equal(claimed.data.user.role, 'admin');

    const adminOnCitizenPortal = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'sarpanch.admin@village.test', password: 'AdminPassword123', portal: 'citizen' },
    });
    assert.equal(adminOnCitizenPortal.status, 403);

    const adminOnAdminPortal = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'sarpanch.admin@village.test', password: 'AdminPassword123', portal: 'admin' },
    });
    assert.equal(adminOnAdminPortal.status, 200);
    assert.equal(adminOnAdminPortal.data.user.role, 'admin');
  });

  it('TC-20: Admin can store and view complete citizen records, applications, documents, and complaints', async () => {
    const adminLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'sarpanch.admin@village.test', password: 'AdminPassword123', portal: 'admin' },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.access_token as string;

    // Non-admin citizen must be denied dossier access
    const forbiddenDossier = await req('/api/admin/users/5/details', { token: citizenToken });
    assert.equal(forbiddenDossier.status, 403);

    // Admin users list includes profile fields and per-user counts
    const usersRes = await req('/api/admin/users', { token: adminToken });
    assert.equal(usersRes.status, 200);
    const meenaRow = (usersRes.data.users as Array<Record<string, any>>).find((u) => u.email === 'meena@village.test');
    assert.ok(meenaRow);
    assert.equal(meenaRow.house_number, '218');
    assert.equal(meenaRow.occupation, 'Farmer');
    assert.equal(meenaRow.aadhaar_last4, '4321');
    assert.ok(Number(meenaRow.application_count) >= 2);
    assert.ok(Number(meenaRow.document_count) >= 3);
    assert.ok(Number(meenaRow.grievance_count) >= 1);

    // Admin full dossier endpoint returns profile, applications + documents, grievances, notifications
    const dossierRes = await req(`/api/admin/users/${meenaRow.id}/details`, { token: adminToken });
    assert.equal(dossierRes.status, 200);
    assert.equal(dossierRes.data.user.email, 'meena@village.test');
    assert.equal(dossierRes.data.profile.house_number, '218');
    assert.ok(Array.isArray(dossierRes.data.applications) && dossierRes.data.applications.length >= 2);
    const appWithDocs = (dossierRes.data.applications as Array<Record<string, any>>).find(
      (a) => Array.isArray(a.documents) && a.documents.length === 3
    );
    assert.ok(appWithDocs);
    assert.ok(Array.isArray(dossierRes.data.grievances) && dossierRes.data.grievances.length >= 1);

    // Admin can update and store citizen details via PUT /api/admin/users/:id
    const updateRes = await req(`/api/admin/users/${meenaRow.id}`, {
      method: 'PUT',
      token: adminToken,
      body: {
        ward_number: 'Ward 5',
        house_number: '219-A',
        occupation: 'Dairy Farmer',
        address: 'Ward 5, Khairee Pannase',
      },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.user.ward_number, 'Ward 5');
    assert.equal(updateRes.data.user.house_number, '219-A');
    assert.equal(updateRes.data.user.occupation, 'Dairy Farmer');
  });

  it('TC-21: Admin can create and persist all entry types (users, schemes, announcements, categories) and non-admins are blocked', async () => {
    const adminLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'sarpanch.admin@village.test', password: 'AdminPassword123', portal: 'admin' },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.access_token as string;

    // Non-admin citizen cannot create users or schemes
    const citizenCreateUser = await req('/api/admin/users', {
      method: 'POST',
      token: citizenToken,
      body: {
        full_name: 'Blocked User',
        email: 'blocked@village.test',
        phone: '9823099988',
        password: 'Password123',
      },
    });
    assert.equal(citizenCreateUser.status, 403);

    const citizenCreateScheme = await req('/api/schemes', {
      method: 'POST',
      token: citizenToken,
      body: {
        title_en: 'Blocked Scheme',
        department: 'Dept',
        category: 'Housing',
        benefits: 'Benefits text',
        eligibility: 'Residents',
        required_documents: 'Aadhaar',
        how_to_apply: 'Office',
      },
    });
    assert.equal(citizenCreateScheme.status, 403);

    // Admin creates & stores a new citizen record with full profile
    const createdUser = await req('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        full_name: 'Suresh Patil',
        email: 'suresh.patil@village.test',
        phone: '9823012345',
        password: 'SureshPassword123',
        role: 'citizen',
        preferred_language: 'mr',
        ward_number: 'Ward 3',
        house_number: '412',
        occupation: 'Shopkeeper',
        aadhaar_last4: '9876',
        address: 'Main Road, Ward 3, Khairee Pannase',
      },
    });
    assert.equal(createdUser.status, 201);
    assert.equal(createdUser.data.user.full_name, 'Suresh Patil');
    assert.equal(createdUser.data.user.house_number, '412');
    assert.equal(createdUser.data.user.occupation, 'Shopkeeper');

    // Newly stored citizen can immediately sign in
    const sureshLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'suresh.patil@village.test', password: 'SureshPassword123', portal: 'citizen' },
    });
    assert.equal(sureshLogin.status, 200);

    // Admin creates & stores a new Government Scheme
    const createdScheme = await req('/api/schemes', {
      method: 'POST',
      token: adminToken,
      body: {
        title_en: 'Gram Solar Streetlight Subsidy',
        title_mr: 'ग्राम सोलर पथदिवे अनुदान योजना',
        title_hi: 'ग्राम सोलर स्ट्रीट लाइट योजना',
        department: 'Maharashtra Energy Development Agency',
        level: 'Gram Panchayat',
        category: 'Clean Energy',
        benefits: 'Solar pole installation in rural wards with zero maintenance cost for 5 years.',
        eligibility: 'Khairee Pannase Gram Panchayat wards and public squares.',
        required_documents: 'Ward Resolution, Gram Sabha Approval',
        how_to_apply: 'Submit ward request at Gram Panchayat Counter 1.',
      },
    });
    assert.equal(createdScheme.status, 201);
    const schemeId = createdScheme.data.scheme.id as number;

    const schemesList = await req('/api/schemes');
    assert.equal(schemesList.status, 200);
    assert.ok((schemesList.data.schemes as Array<{ id: number }>).some((s) => s.id === schemeId));

    // Dashboard stats reflect stored announcements, schemes, categories, and documents
    const statsRes = await req('/api/dashboard/stats', { token: adminToken });
    assert.equal(statsRes.status, 200);
    assert.ok(Number(statsRes.data.stats.totalSchemes) >= 7);
    assert.ok(Number(statsRes.data.stats.totalAnnouncements) >= 4);
    assert.ok(Number(statsRes.data.stats.totalCategories) >= 1);

    // Clean up test scheme delete endpoint
    const delScheme = await req(`/api/schemes/${schemeId}`, { method: 'DELETE', token: adminToken });
    assert.equal(delScheme.status, 200);
  });
});

