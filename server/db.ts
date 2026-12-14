import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let dbInstance: DatabaseSync | null = null;

export function getDbPath(): string {
  if (process.env.GRAMSEVA_DB_PATH) {
    return process.env.GRAMSEVA_DB_PATH;
  }
  const dataDir = process.env.VERCEL
    ? path.join(os.tmpdir(), 'gramseva-data')
    : path.resolve(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return path.join(dataDir, 'gramseva.db');
}

export function getDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }
  const dbPath = getDbPath();
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA synchronous = NORMAL;');
  db.exec('PRAGMA busy_timeout = 5000;');
  initSchema(db);
  seedDemoData(db);
  migrateExistingDatabase(db);
  dbInstance = db;
  return db;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      password_hash TEXT,
      role TEXT NOT NULL CHECK(role IN ('citizen', 'staff', 'admin')) DEFAULT 'citizen',
      preferred_language TEXT NOT NULL CHECK(preferred_language IN ('en', 'mr', 'hi')) DEFAULT 'en',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      phone_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

    CREATE TABLE IF NOT EXISTS citizen_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      village_name TEXT NOT NULL DEFAULT 'Khairee Pannase Gram Panchayat',
      ward_number TEXT NOT NULL DEFAULT 'Ward 1',
      house_number TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      aadhaar_last4 TEXT NOT NULL DEFAULT '',
      occupation TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS application_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_mr TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      description TEXT NOT NULL,
      required_documents TEXT NOT NULL,
      processing_days INTEGER NOT NULL DEFAULT 7,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_id TEXT NOT NULL UNIQUE,
      citizen_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_id INTEGER NOT NULL REFERENCES application_categories(id),
      applicant_name TEXT NOT NULL,
      applicant_phone TEXT NOT NULL,
      ward_number TEXT NOT NULL DEFAULT 'Ward 1',
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Submitted', 'Under Review', 'Approved', 'Rejected', 'Completed')) DEFAULT 'Submitted',
      staff_remarks TEXT NOT NULL DEFAULT '',
      reviewed_by INTEGER REFERENCES users(id),
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_applications_tracking ON applications(tracking_id);
    CREATE INDEX IF NOT EXISTS idx_applications_citizen ON applications(citizen_id);
    CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);

    CREATE TABLE IF NOT EXISTS application_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      original_filename TEXT NOT NULL,
      stored_filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_app_docs_app_id ON application_documents(application_id);

    CREATE TABLE IF NOT EXISTS application_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      old_status TEXT,
      new_status TEXT NOT NULL,
      remarks TEXT NOT NULL DEFAULT '',
      changed_by INTEGER REFERENCES users(id),
      changed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_status_history_app_id ON application_status_history(application_id);

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      title_en TEXT NOT NULL DEFAULT '',
      title_mr TEXT NOT NULL DEFAULT '',
      title_hi TEXT NOT NULL DEFAULT '',
      content_en TEXT NOT NULL DEFAULT '',
      content_mr TEXT NOT NULL DEFAULT '',
      content_hi TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      category_mr TEXT NOT NULL DEFAULT '',
      category_hi TEXT NOT NULL DEFAULT '',
      priority TEXT NOT NULL CHECK(priority IN ('Normal', 'Important', 'Urgent')) DEFAULT 'Normal',
      published_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_announcements_category ON announcements(category);

    CREATE TABLE IF NOT EXISTS grievances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id TEXT NOT NULL UNIQUE,
      citizen_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      ward_number TEXT NOT NULL DEFAULT 'Ward 1',
      status TEXT NOT NULL CHECK(status IN ('Open', 'In Progress', 'Resolved', 'Closed')) DEFAULT 'Open',
      resolution_remarks TEXT NOT NULL DEFAULT '',
      assigned_to INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_grievances_ticket ON grievances(ticket_id);
    CREATE INDEX IF NOT EXISTS idx_grievances_citizen ON grievances(citizen_id);

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      related_tracking_id TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);

    CREATE TABLE IF NOT EXISTS faq_knowledge (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      language TEXT NOT NULL CHECK(language IN ('en', 'mr', 'hi')) DEFAULT 'en',
      content TEXT NOT NULL,
      source_document TEXT NOT NULL,
      chunk_index INTEGER NOT NULL DEFAULT 0,
      embedding_json TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_faq_lang ON faq_knowledge(language);

    CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      ai_tool TEXT NOT NULL,
      model_name TEXT NOT NULL,
      task_performed TEXT NOT NULL,
      prompt_summary TEXT NOT NULL,
      response_summary TEXT NOT NULL,
      sources_used TEXT NOT NULL DEFAULT '',
      latency_ms INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'success',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS government_schemes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title_en TEXT NOT NULL,
      title_mr TEXT NOT NULL,
      title_hi TEXT NOT NULL,
      department TEXT NOT NULL,
      level TEXT NOT NULL CHECK(level IN ('Maharashtra State', 'Central Government', 'Gram Panchayat')) DEFAULT 'Maharashtra State',
      category TEXT NOT NULL,
      benefits TEXT NOT NULL,
      eligibility TEXT NOT NULL,
      required_documents TEXT NOT NULL,
      how_to_apply TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_schemes_category ON government_schemes(category);

    CREATE TABLE IF NOT EXISTS password_reset_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      phone_last10 TEXT NOT NULL,
      otp_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      used INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_pwd_reset_user ON password_reset_requests(user_id, used);

    CREATE TABLE IF NOT EXISTS mobile_otp_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      phone_last10 TEXT NOT NULL,
      purpose TEXT NOT NULL CHECK(purpose IN ('login', 'register')),
      otp_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      used INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_mobile_otp_phone ON mobile_otp_requests(phone_last10, purpose, used);
  `);
}

function seedDemoData(db: DatabaseSync): void {
  seedGovernmentSchemes(db);
  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (existingUsers.count > 0) {
    return;
  }

  // Seed clearly marked [Demo Data] sample accounts without hardcoded plaintext passwords.
  // Users can register real accounts or use Demo Mode / first-run Admin setup.
  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, phone, password_hash, role, preferred_language, is_active, is_demo)
    VALUES (?, ?, ?, NULL, ?, ?, 1, 1)
  `);

  const citizenRes = insertUser.run('Ramesh Patil [Demo]', 'citizen@gramseva.demo', '+91 98230 11201', 'citizen', 'mr');
  const citizen2Res = insertUser.run('Kavita Shinde [Demo]', 'kavita@gramseva.demo', '+91 98230 11202', 'citizen', 'en');
  const staffRes = insertUser.run('Sunita Kulkarni [Demo Staff]', 'staff@gramseva.demo', '+91 98230 22100', 'staff', 'mr');
  const adminRes = insertUser.run('Sarpanch Rajesh Deshmukh [Demo Admin]', 'admin@gramseva.demo', '+91 98230 33001', 'admin', 'en');

  const citizenId = Number(citizenRes.lastInsertRowid);
  const citizen2Id = Number(citizen2Res.lastInsertRowid);
  const staffId = Number(staffRes.lastInsertRowid);
  const adminId = Number(adminRes.lastInsertRowid);

  const insertProfile = db.prepare(`
    INSERT INTO citizen_profiles (user_id, village_name, ward_number, house_number, address, aadhaar_last4, occupation)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertProfile.run(citizenId, 'Khairee Pannase Gram Panchayat', 'Ward 2', 'H-142', 'Near Hanuman Mandir, Khairee Pannase', '4821', 'Farmer');
  insertProfile.run(citizen2Id, 'Khairee Pannase Gram Panchayat', 'Ward 4', 'H-089', 'Main Bazaar Road, Khairee Pannase', '7193', 'Tailor');
  insertProfile.run(staffId, 'Khairee Pannase Gram Panchayat', 'Ward 1', 'GP-02', 'Gram Panchayat Karyalaya, Khairee Pannase', '3304', 'Gramsevak Assistant');
  insertProfile.run(adminId, 'Khairee Pannase Gram Panchayat', 'Ward 1', 'H-001', 'Patil Wada, Khairee Pannase', '1092', 'Sarpanch');

  const categories = [
    ['birth-certificate', 'Birth Certificate Request', 'जन्म प्रमाणपत्र अर्ज', 'जन्म प्रमाण पत्र आवेदन',
      'Digital request to initiate verification and registration for a Gram Panchayat birth record.',
      'Hospital birth slip / discharge summary, Parents Aadhaar cards, Marriage certificate or ration card copy', 7],
    ['death-certificate', 'Death Certificate Request', 'मृत्यू प्रमाणपत्र अर्ज', 'मृत्यु प्रमाण पत्र आवेदन',
      'Digital request to log and verify a death record at the Gram Panchayat office.',
      'Hospital death report or medical certificate, Deceased Aadhaar card, Applicant identity proof', 7],
    ['residence-certificate', 'Residence Certificate Request', 'निवास प्रमाणपत्र अर्ज', 'निवास प्रमाण पत्र आवेदन',
      'Request for Gram Panchayat local residence verification letter.',
      'Aadhaar card, Electricity bill or Water tax receipt (8A extract), Ration card copy', 5],
    ['income-certificate', 'Income Certificate Request', 'उत्पन्न प्रमाणपत्र अर्ज', 'आय प्रमाण पत्र आवेदन',
      'Application forwarding request for household income verification.',
      'Aadhaar card, Ration card, Self-declaration form, Salary slip or 7/12 agricultural extract', 7],
    ['water-supply', 'Water Supply Complaint', 'पाणीपुरवठा तक्रार', 'जल आपूर्ति शिकायत',
      'Report pipeline leaks, irregular tap water supply, or overhead tank maintenance issues.',
      'Ward number, Exact landmark photo (optional)', 3],
    ['street-light', 'Street Light Complaint', 'पथदिवे तक्रार', 'स्ट्रीट लाइट शिकायत',
      'Report non-working LED or solar street lights in village lanes.',
      'Pole location / Ward number, Photo (optional)', 3],
    ['road-repair', 'Road Repair Complaint', 'रस्ते दुरुस्ती तक्रार', 'सड़क मरम्मत शिकायत',
      'Request repair for damaged village roads, potholes, or drainage blockage.',
      'Road name / Ward number, Site photo (optional)', 10],
    ['general-grievance', 'General Grievance', 'सामान्य तक्रार / सूचना', 'सामान्य शिकायत',
      'Submit general civic suggestions, sanitation requests, or Gram Sabha queries.',
      'Supporting letter or photo (optional)', 7]
  ];

  const insertCat = db.prepare(`
    INSERT INTO application_categories (slug, name_en, name_mr, name_hi, description, required_documents, processing_days, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
  `);
  const catIds: Record<string, number> = {};
  for (const c of categories) {
    const res = insertCat.run(c[0], c[1], c[2], c[3], c[4], c[5], c[6]);
    catIds[c[0] as string] = Number(res.lastInsertRowid);
  }

  const insertApp = db.prepare(`
    INSERT INTO applications (tracking_id, citizen_id, category_id, applicant_name, applicant_phone, ward_number, subject, description, status, staff_remarks, reviewed_by, submitted_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))
  `);
  const insertHist = db.prepare(`
    INSERT INTO application_status_history (application_id, old_status, new_status, remarks, changed_by, changed_at)
    VALUES (?, ?, ?, ?, ?, datetime('now', ?))
  `);

  const a1 = Number(insertApp.run(
    'GS-2026-0001', citizenId, catIds['residence-certificate'], 'Ramesh Patil [Demo]', '+91 98230 11201', 'Ward 2',
    'Residence Verification for PM-KISAN Renewal [Demo]',
    'Requesting residence verification document for Ward 2 House H-142 for agricultural subsidy renewal.',
    'Approved', 'Address verified against Gram Panchayat tax register #142. Ready for office counter collection.', staffId, '-6 days'
  ).lastInsertRowid);
  insertHist.run(a1, null, 'Submitted', 'Application submitted online via GramSeva AI.', citizenId, '-6 days');
  insertHist.run(a1, 'Submitted', 'Under Review', 'Assigned to Ward 2 clerk for tax register check.', staffId, '-4 days');
  insertHist.run(a1, 'Under Review', 'Approved', 'Address verified against Gram Panchayat tax register #142. Ready for office counter collection.', staffId, '-2 days');

  const a2 = Number(insertApp.run(
    'GS-2026-0002', citizenId, catIds['water-supply'], 'Ramesh Patil [Demo]', '+91 98230 11201', 'Ward 2',
    'Low Water Pressure Near Hanuman Mandir Lane [Demo]',
    'Morning tap supply pressure has dropped significantly for the last 3 days in Ward 2.',
    'Under Review', 'Plumber inspection scheduled for tomorrow 9:00 AM.', staffId, '-3 days'
  ).lastInsertRowid);
  insertHist.run(a2, null, 'Submitted', 'Water supply complaint logged.', citizenId, '-3 days');
  insertHist.run(a2, 'Submitted', 'Under Review', 'Plumber inspection scheduled for tomorrow 9:00 AM.', staffId, '-1 days');

  const a3 = Number(insertApp.run(
    'GS-2026-0003', citizen2Id, catIds['birth-certificate'], 'Kavita Shinde [Demo]', '+91 98230 11202', 'Ward 4',
    'Birth Record Verification Request [Demo]',
    'Submitting hospital birth slip for daughter born on 14 Nov 2026 at Primary Health Centre.',
    'Submitted', 'Awaiting initial document check by Gramsevak.', null, '-1 days'
  ).lastInsertRowid);
  insertHist.run(a3, null, 'Submitted', 'Application submitted with hospital details.', citizen2Id, '-1 days');

  const a4 = Number(insertApp.run(
    'GS-2026-0004', citizen2Id, catIds['street-light'], 'Kavita Shinde [Demo]', '+91 98230 11202', 'Ward 4',
    'Solar Street Light Pole #18 Not Lighting [Demo]',
    'Solar LED pole near Main Bazaar turning has been off since heavy winds.',
    'Completed', 'Battery terminal replaced and LED tested at 7:00 PM.', staffId, '-9 days'
  ).lastInsertRowid);
  insertHist.run(a4, null, 'Submitted', 'Complaint registered.', citizen2Id, '-9 days');
  insertHist.run(a4, 'Submitted', 'Under Review', 'Technician dispatched.', staffId, '-8 days');
  insertHist.run(a4, 'Under Review', 'Completed', 'Battery terminal replaced and LED tested at 7:00 PM.', staffId, '-7 days');

  const a5 = Number(insertApp.run(
    'GS-2026-0005', citizenId, catIds['income-certificate'], 'Ramesh Patil [Demo]', '+91 98230 11201', 'Ward 2',
    'Income Verification Request — Missing 7/12 Extract [Demo]',
    'Requesting household income verification for college scholarship.',
    'Rejected', 'Please attach updated 7/12 agricultural extract and re-submit request.', staffId, '-12 days'
  ).lastInsertRowid);
  insertHist.run(a5, null, 'Submitted', 'Submitted by citizen.', citizenId, '-12 days');
  insertHist.run(a5, 'Submitted', 'Rejected', 'Please attach updated 7/12 agricultural extract and re-submit request.', staffId, '-10 days');

  const insertAnn = db.prepare(`
    INSERT INTO announcements (
      title, content, title_en, title_mr, title_hi, content_en, content_mr, content_hi,
      category, category_mr, category_hi, priority, published_at, expires_at, is_active, created_by
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?), datetime('now', ?), 1, ?)
  `);
  for (const a of getSeededAnnouncements()) {
    insertAnn.run(
      a.title_en, a.content_en,
      a.title_en, a.title_mr, a.title_hi,
      a.content_en, a.content_mr, a.content_hi,
      a.category, a.category_mr, a.category_hi,
      a.priority, a.pubOffset, a.expOffset,
      a.byRole === 'admin' ? adminId : staffId
    );
  }

  const insertGrv = db.prepare(`
    INSERT INTO grievances (ticket_id, citizen_id, category, subject, description, ward_number, status, resolution_remarks, assigned_to, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))
  `);
  insertGrv.run('GRV-2026-001', citizenId, 'Drainage & Sanitation', 'Blocked storm drain near Ward 2 school gate [Demo]',
    'Rainwater accumulates near the primary school entrance because silt has blocked the side culvert.', 'Ward 2',
    'In Progress', 'Sanitation crew scheduled to clear culvert on Friday morning.', staffId, '-4 days');
  insertGrv.run('GRV-2026-002', citizen2Id, 'Road Safety', 'Speed breaker paint faded near Bazaar Chowk [Demo]',
    'White reflective paint on speed breaker has worn off, creating risk for two-wheelers at dusk.', 'Ward 4',
    'Open', '', null, '-1 days');
  insertGrv.run('GRV-2026-003', citizenId, 'Public Lighting', 'Main Temple Courtyard floodlight flickering [Demo]',
    'Floodlight timer relay was loose and caused flickering after 8 PM.', 'Ward 2',
    'Resolved', 'Replaced timer switch and verified voltage stability.', staffId, '-8 days');

  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, title, message, type, related_tracking_id, is_read)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertNotif.run(citizenId, 'Application Approved: GS-2026-0001', 'Your Residence Certificate request has been verified by Khairee Pannase Gram Panchayat staff and is ready at Counter 1.', 'success', 'GS-2026-0001', 0);
  insertNotif.run(citizenId, 'Inspection Scheduled: GS-2026-0002', 'Plumber inspection scheduled for Ward 2 water pressure complaint.', 'info', 'GS-2026-0002', 0);
  insertNotif.run(citizen2Id, 'Street Light Resolved: GS-2026-0004', 'Solar pole #18 repair has been marked Completed.', 'success', 'GS-2026-0004', 1);

  const insertKb = db.prepare(`
    INSERT INTO faq_knowledge (title, category, language, content, source_document, chunk_index, is_active, created_by)
    VALUES (?, ?, ?, ?, ?, 0, 1, ?)
  `);
  for (const k of getExpandedKnowledgeEntries()) {
    insertKb.run(k[0], k[1], k[2], k[3], k[4], adminId);
  }
}

function getSeededAnnouncements() {
  return [
    {
      title_en: 'Monthly Gram Sabha Meeting & Jal Jeevan Review — Khairee Pannase',
      title_mr: 'मासिक ग्रामसभा बैठक व जल जीवन पाणीपुरवठा आढावा — खैरी पन्नासे',
      title_hi: 'मासिक ग्राम सभा बैठक एवं जल जीवन समीक्षा — खैरी पन्नासे',
      content_en:
        'All villagers of Khairee Pannase are invited to the monthly Gram Sabha meeting on Sunday at 10:00 AM in the Gram Panchayat Courtyard. Agenda includes drinking water tank maintenance, solar street light audit, and Kharif agricultural inputs.',
      content_mr:
        'खैरी पन्नासे गावातील सर्व ग्रामस्थांना कळविण्यात येते की, रविवार सकाळी १०:०० वाजता ग्रामपंचायत प्रांगणात मासिक ग्रामसभा आयोजित करण्यात आली आहे. पिण्याच्या पाण्याची टाकी देखभाल, सोलर पथदिवे आणि खरीप हंगाम नियोजन यावर चर्चा होईल.',
      content_hi:
        'खैरी पन्नासे के सभी ग्रामवासियों को सूचित किया जाता है कि रविवार प्रातः 10:00 बजे ग्राम पंचायत प्रांगण में मासिक ग्राम सभा बैठक आयोजित की गई है। पेयजल टंकी रखरखाव, सोलर स्ट्रीट लाइट और खरीफ कृषि कार्यों पर चर्चा होगी।',
      category: 'Gram Sabha',
      category_mr: 'ग्रामसभा',
      category_hi: 'ग्राम सभा',
      priority: 'Important',
      pubOffset: '-2 days',
      expOffset: '+15 days',
      byRole: 'admin',
    },
    {
      title_en: 'Overhead Water Tank Cleaning Schedule — Khairee Pannase Ward 1 to 4',
      title_mr: 'पाण्याच्या टाकीची स्वच्छता सूचना — खैरी पन्नासे प्रभाग १ ते ४',
      title_hi: 'पानी की टंकी की सफाई सूचना — खैरी पन्नासे वार्ड 1 से 4',
      content_en:
        'Piped water supply in Khairee Pannase will remain paused on Wednesday between 11:00 AM and 4:00 PM for quarterly chlorination and tank cleaning. Citizens are requested to store sufficient drinking water beforehand.',
      content_mr:
        'खैरी पन्नासे ग्रामपंचायत अंतर्गत प्रभाग १ ते ४ मध्ये बुधवारी सकाळी ११:०० ते दुपारी ४:०० वाजेपर्यंत पाण्याच्या टाकीच्या स्वच्छतेमुळे पाणीपुरवठा बंद राहील. नागरिकांनी आवश्यक पिण्याचे पाणी आधीच भरून ठेवावे.',
      content_hi:
        'खैरी पन्नासे ग्राम पंचायत के वार्ड 1 से 4 में बुधवार सुबह 11:00 बजे से शाम 4:00 बजे तक पानी की टंकी की सफाई के कारण जल आपूर्ति बंद रहेगी। नागरिकों से अनुरोध है कि पहले से पर्याप्त पानी भरकर रखें।',
      category: 'Water Supply',
      category_mr: 'पाणीपुरवठा',
      category_hi: 'जल आपूर्ति',
      priority: 'Urgent',
      pubOffset: '-1 days',
      expOffset: '+5 days',
      byRole: 'staff',
    },
    {
      title_en: 'Digital Application Help Desk Timings — Khairee Pannase',
      title_mr: 'ऑनलाईन अर्ज मदत कक्ष वेळ — खैरी पन्नासे ग्रामपंचायत',
      title_hi: 'डिजिटल आवेदन सहायता केंद्र समय — खैरी पन्नासे',
      content_en:
        'Citizens needing help scanning documents or submitting online requests on GramSeva AI can visit Counter 1 at Khairee Pannase Gram Panchayat office Monday to Saturday, 10:00 AM to 2:00 PM.',
      content_mr:
        'ज्या नागरिकांना कागदपत्रे स्कॅन करण्यासाठी किंवा ग्रामसेवा AI वर अर्ज भरण्यासाठी मदतीची गरज आहे, त्यांनी खैरी पन्नासे ग्रामपंचायत कार्यालयातील खिडकी क्र. १ वर सोमवार ते शनिवार सकाळी १०:०० ते दुपारी २:०० दरम्यान भेट द्यावी.',
      content_hi:
        'जिन नागरिकों को दस्तावेज़ स्कैन करने या ग्रामसेवा AI पर ऑनलाइन आवेदन करने में सहायता चाहिए, वे सोमवार से शनिवार सुबह 10:00 बजे से दोपहर 2:00 बजे तक खैरी पन्नासे ग्राम पंचायत कार्यालय के काउंटर 1 पर संपर्क करें।',
      category: 'Public Notice',
      category_mr: 'जाहीर सूचना',
      category_hi: 'सार्वजनिक सूचना',
      priority: 'Normal',
      pubOffset: '-5 days',
      expOffset: '+30 days',
      byRole: 'staff',
    },
    {
      title_en: 'Swachhata & Plastic-Free Village Drive — Khairee Pannase',
      title_mr: 'स्वच्छ गाव व प्लास्टिकमुक्त मोहीम — खैरी पन्नासे',
      title_hi: 'स्वच्छ गांव एवं प्लास्टिक-मुक्त अभियान — खैरी पन्नासे',
      content_en:
        'Door-to-door wet and dry waste collection in Khairee Pannase begins at 7:30 AM daily. Please segregate compostable kitchen waste separately.',
      content_mr:
        'खैरी पन्नासे गावात दररोज सकाळी ७:३० वाजता घंटागाडीद्वारे ओला व सुका कचरा संकलन केले जाते. नागरिकांनी कृपया ओला व सुका कचरा वेगवेगळा ठेवावा.',
      content_hi:
        'खैरी पन्नासे गांव में प्रतिदिन सुबह 7:30 बजे कचरा संग्रहण वाहन आता है। कृपया गीला और सूखा कचरा अलग-अलग रखें।',
      category: 'Sanitation',
      category_mr: 'स्वच्छता',
      category_hi: 'स्वच्छता',
      priority: 'Normal',
      pubOffset: '-4 days',
      expOffset: '+20 days',
      byRole: 'admin',
    },
  ];
}

function getExpandedKnowledgeEntries(): Array<[string, string, 'en' | 'mr' | 'hi', string, string]> {
  return [
    // 1. Khairee Pannase Overview & Office Hours
    ['Khairee Pannase Gram Panchayat Services & Office Hours', 'General Info', 'en',
      'Khairee Pannase Gram Panchayat office operates Monday to Saturday from 10:00 AM to 5:30 PM (Digital Help Desk Counter 1: 10:00 AM to 2:00 PM). Citizens can apply online on GramSeva AI for Birth, Death, Residence, Income forwarding, Property Tax (8A), Tap Water, and Building/Shop NOC, submit ward complaints (water, street lights, roads, sanitation), view announcements, explore government schemes, and track application status anytime.',
      'Khairee_Pannase_Citizen_Charter_EN.txt'],
    ['खैरी पन्नासे ग्रामपंचायत सेवा व कार्यालयीन वेळ (Marathi)', 'General Info', 'mr',
      'खैरी पन्नासे ग्रामपंचायत कार्यालय सोमवार ते शनिवार सकाळी १०:०० ते सायंकाळी ५:३० वाजेपर्यंत सुरू असते (ऑनलाईन अर्ज मदत कक्ष: सकाळी १० ते दुपारी २). नागरिक ग्रामसेवा AI द्वारे जन्म, मृत्यू, विवाह, रहिवासी व उत्पन्न दाखले, घरपट्टी व नमुना ८अ उतारा, नवीन नळ जोडणी, बांधकाम/व्यवसाय ना-हरकत प्रमाणपत्र, तसेच पाणी, पथदिवे व रस्ते तक्रारी ऑनलाईन नोंदवू शकतात.',
      'Khairee_Pannase_Citizen_Charter_MR.txt'],
    ['खैरी पन्नासे ग्राम पंचायत सेवाएं और कार्यालय समय (Hindi)', 'General Info', 'hi',
      'खैरी पन्नासे ग्राम पंचायत कार्यालय सोमवार से शनिवार सुबह 10:00 से शाम 5:30 बजे तक खुला रहता है (सहायता केंद्र काउंटर 1: सुबह 10 से दोपहर 2 बजे)। नागरिक ग्रामसेवा AI पर जन्म, मृत्यु, विवाह, निवास और आय प्रमाण पत्र अनुरोध, गृह कर (8A), नल कनेक्शन, निर्माण एनओसी तथा पानी, स्ट्रीट लाइट और सड़क शिकायतें ऑनलाइन दर्ज कर सकते हैं।',
      'Khairee_Pannase_Citizen_Charter_HI.txt'],

    // 2. Birth Certificate
    ['Birth Certificate Application Process', 'Certificates', 'en',
      'To apply for a Birth Certificate at Khairee Pannase Gram Panchayat: select "Birth Certificate Request", enter child and parent details, attach hospital birth slip/discharge summary and both parents Aadhaar cards (plus ration card or marriage proof if available), and submit. Processing takes approximately 7 working days after Gramsevak verification. Digital submission logs a GS-2026-XXXX tracking ID and does not auto-issue official certificates.',
      'Khairee_Pannase_Citizen_Charter_EN.txt'],
    ['जन्म दाखला अर्ज व आवश्यक कागदपत्रे (Marathi)', 'Certificates', 'mr',
      'खैरी पन्नासे ग्रामपंचायतीमध्ये जन्म दाखल्यासाठी (Birth Certificate) अर्ज करताना आवश्यक कागदपत्रे: १) रुग्णालयाची जन्म नोंद स्लिप किंवा डिस्चार्ज कार्ड, २) आई व वडिलांचे आधार कार्ड, ३) रेशन कार्ड किंवा विवाह नोंदणीची प्रत (उपलब्ध असल्यास). अर्ज केल्यावर GS-2026-XXXX हा ट्रॅकिंग क्रमांक मिळतो आणि ग्रामसेवक पडताळणीनंतर साधारण ७ कामकाजाच्या दिवसांत दाखला दिला जातो.',
      'Khairee_Pannase_Citizen_Charter_MR.txt'],
    ['जन्म प्रमाण पत्र आवेदन प्रक्रिया (Hindi)', 'Certificates', 'hi',
      'खैरी पन्नासे ग्राम पंचायत में जन्म प्रमाण पत्र के लिए आवश्यक दस्तावेज़: 1) अस्पताल की जन्म पर्ची या डिस्चार्ज कार्ड, 2) माता-पिता के आधार कार्ड, 3) राशन कार्ड की प्रति। ऑनलाइन आवेदन पर GS-2026-XXXX ट्रैकिंग नंबर मिलता है और ग्रामसेवक जांच के बाद लगभग 7 कार्य दिवसों में प्रमाण पत्र जारी होता है।',
      'Khairee_Pannase_Citizen_Charter_HI.txt'],

    // 3. Death Certificate
    ['Death Certificate Application Process', 'Certificates', 'en',
      'For a Death Certificate at Khairee Pannase Gram Panchayat, submit the "Death Certificate Request" with: (1) Hospital death summary or Medical Officer certificate (Cause of Death Form 4/4A), (2) Deceased Aadhaar card, (3) Applicant identity proof and address proof. Staff verify the Gram Panchayat register within about 7 working days.',
      'Khairee_Pannase_Citizen_Charter_EN.txt'],
    ['मृत्यू दाखला अर्ज व कागदपत्रे (Marathi)', 'Certificates', 'mr',
      'खैरी पन्नासे ग्रामपंचायतीकडे मृत्यू दाखल्यासाठी (Death Certificate) अर्ज करताना लागणारी कागदपत्रे: १) रुग्णालयाचा मृत्यू अहवाल किंवा वैद्यकीय अधिकाऱ्याचे प्रमाणपत्र, २) मृत व्यक्तीचे आधार कार्ड, ३) अर्जदाराचे आधार कार्ड व नातेसंबंध तपशील. ग्रामपंचायत नोंदवही तपासणीनंतर साधारण ७ कामकाजाच्या दिवसांत दाखला मिळतो.',
      'Khairee_Pannase_Citizen_Charter_MR.txt'],
    ['मृत्यु प्रमाण पत्र आवेदन और दस्तावेज़ (Hindi)', 'Certificates', 'hi',
      'मृत्यु प्रमाण पत्र के लिए आवश्यक दस्तावेज़: 1) अस्पताल की मृत्यु रिपोर्ट या चिकित्सा प्रमाण पत्र, 2) मृतक का आधार कार्ड, 3) आवेदक का पहचान पत्र। खैरी पन्नासे ग्राम पंचायत कार्यालय द्वारा पंजीकरण जांच के बाद लगभग 7 कार्य दिवसों में प्रमाण पत्र दिया जाता है।',
      'Khairee_Pannase_Citizen_Charter_HI.txt'],

    // 4. Marriage Certificate
    ['Marriage Registration Certificate Guidance', 'Certificates', 'en',
      'To register a marriage at Khairee Pannase Gram Panchayat: bring (1) Marriage invitation card (Lagna Patrika) or Priest/Kazi certificate, (2) Bride and Groom Aadhaar cards and age proof (school leaving/birth certificate), (3) Joint passport photos and wedding photo, (4) Two witnesses with Aadhaar cards. Both partners and witnesses visit the Gramsevak office for signature.',
      'Khairee_Pannase_Citizen_Charter_EN.txt'],
    ['विवाह नोंदणी दाखला (Marriage Certificate) (Marathi)', 'Certificates', 'mr',
      'खैरी पन्नासे ग्रामपंचायतीत विवाह नोंदणी प्रमाणपत्रासाठी लागणारी कागदपत्रे: १) लग्नपत्रिका किंवा पुरोहित/धार्मिक दाखला, २) वधू व वराचे आधार कार्ड आणि वयाचा पुरावा (शाळा सोडल्याचा किंवा जन्म दाखला), ३) दोघांचे संयुक्त फोटो व लग्नाचा फोटो, ४) दोन साक्षीदार व त्यांचे आधार कार्ड. नोंदणीसाठी पती-पत्नी व साक्षीदारांची कार्यालयात स्वाक्षरी आवश्यक असते.',
      'Khairee_Pannase_Citizen_Charter_MR.txt'],
    ['विवाह पंजीकरण प्रमाण पत्र जानकारी (Hindi)', 'Certificates', 'hi',
      'विवाह प्रमाण पत्र हेतु आवश्यक दस्तावेज़: 1) विवाह निमंत्रण पत्र (लग्न पत्रिका), 2) वर-वधू के आधार कार्ड एवं आयु प्रमाण, 3) संयुक्त पासपोर्ट फोटो और विवाह का फोटो, 4) दो गवाहों के आधार कार्ड। खैरी पन्नासे ग्राम पंचायत कार्यालय में वर-वधू और गवाहों के हस्ताक्षर आवश्यक हैं।',
      'Khairee_Pannase_Citizen_Charter_HI.txt'],

    // 5. Residence Certificate
    ['Residence Certificate Required Documents', 'Certificates', 'en',
      'For a Residence Certificate at Khairee Pannase Gram Panchayat, required documents are: (1) Applicant Aadhaar Card, (2) Latest Electricity Bill or Gram Panchayat House Tax / 8A receipt, and (3) Ration Card copy. Processing takes approximately 5 working days after staff verification.',
      'Khairee_Pannase_Citizen_Charter_EN.txt'],
    ['निवास प्रमाणपत्र (रहिवासी दाखला) आणि कागदपत्रे (Marathi)', 'Certificates', 'mr',
      'रहिवासी दाखला (Residence Certificate) मिळवण्यासाठी लागणारी कागदपत्रे: १) अर्जदाराचे आधार कार्ड, २) वीज बिल किंवा खैरी पन्नासे ग्रामपंचायतीची घरपट्टी पावती (नमुना ८अ), ३) रेशन कार्डची प्रत. ग्रामसेवा AI वर अर्ज केल्यानंतर तुम्हाला GS-2026-XXXX हा ट्रॅकिंग क्रमांक मिळतो व साधारण ५ कामकाजाच्या दिवसांत दाखला मिळतो.',
      'Khairee_Pannase_Citizen_Charter_MR.txt'],
    ['निवास प्रमाण पत्र प्रक्रिया और दस्तावेज़ (Hindi)', 'Certificates', 'hi',
      'निवास प्रमाण पत्र (Residence Certificate) के लिए आवश्यक दस्तावेज: 1) आवेदक का आधार कार्ड, 2) बिजली बिल या खैरी पन्नासे ग्राम पंचायत गृह कर रसीद (8A), 3) राशन कार्ड की प्रति। जांच के बाद लगभग 5 कार्य दिवसों में प्रमाण पत्र तैयार होता है।',
      'Khairee_Pannase_Citizen_Charter_HI.txt'],

    // 6. Income Certificate Forwarding
    ['Income Certificate Request Guidance', 'Certificates', 'en',
      'To submit an Income Certificate Request forwarding dossier at Khairee Pannase, prepare: Aadhaar Card, Ration Card, self-declaration of annual family income, and salary slip or 7/12 agricultural extract. Statutory fees and Tehsil MahaOnline issuance rules are confirmed directly at the Gram Panchayat / Setu counter.',
      'Khairee_Pannase_Citizen_Charter_EN.txt'],
    ['उत्पन्नाचा दाखला व ७/१२ माहिती (Marathi)', 'Certificates', 'mr',
      'उत्पन्नाचा दाखला (Income Certificate) शिफारस अर्जासाठी लागणारी कागदपत्रे: १) आधार कार्ड, २) रेशन कार्ड, ३) वार्षिक कौटुंबिक उत्पन्नाचे स्वयंघोषणापत्र, ४) शेती असल्यास ७/१२ उतारा किंवा नोकरीची पगार स्लिप. अंतिम दाखला आपले सरकार / तहसील कार्यालयामार्फत दिला जातो.',
      'Khairee_Pannase_Citizen_Charter_MR.txt'],
    ['आय प्रमाण पत्र आवेदन मार्गदर्शन (Hindi)', 'Certificates', 'hi',
      'आय प्रमाण पत्र के लिए आवश्यक दस्तावेज़: आधार कार्ड, राशन कार्ड, वार्षिक आय का स्व-घोषणा पत्र, और खेती के लिए 7/12 भूमि अभिलेख या वेतन पर्ची। खैरी पन्नासे ग्राम पंचायत द्वारा सत्यापन के बाद तहसील/आपले सरकार केंद्र से प्रमाण पत्र जारी होता है।',
      'Khairee_Pannase_Citizen_Charter_HI.txt'],

    // 7. Property Tax & Namuna 8A
    ['Property Tax, Water Tax & Namuna 8A Extract', 'Taxes & Records', 'en',
      'Citizens of Khairee Pannase can request their Namuna 8A (House Assessment Extract) or verify Property Tax (Gharpatti) and Water Tax (Panipatti) balances using their House Number, Ward Number, and Aadhaar Card at Counter 1 or via online service request. Keep previous tax receipts for quick verification.',
      'Khairee_Pannase_Tax_Guide_EN.txt'],
    ['घरपट्टी, पाणीपट्टी व नमुना ८अ उतारा (Marathi)', 'Taxes & Records', 'mr',
      'खैरी पन्नासे ग्रामपंचायतीतील मालमत्ता धारक घरपट्टी, पाणीपट्टी व नमुना ८अ (घर उतारा) मिळवण्यासाठी प्रभाग क्रमांक, घर क्रमांक, जुनी कर पावती आणि आधार कार्ड वापरून अर्ज करू शकतात. कर भरणा पावती व अद्ययावत नोंद ग्रामपंचायत कार्यालयातील खिडकी क्र. १ वर मिळते.',
      'Khairee_Pannase_Tax_Guide_MR.txt'],
    ['गृह कर (घरपट्टी), जल कर और नमूना 8A उतारा (Hindi)', 'Taxes & Records', 'hi',
      'खैरी पन्नासे ग्राम पंचायत के नागरिक नमूना 8A (गृह संपत्ति उतारा), घरपट्टी और पानीपट्टी की जानकारी व रसीद के लिए वार्ड नंबर, मकान नंबर, पुरानी रसीद और आधार कार्ड के साथ आवेदन कर सकते हैं।',
      'Khairee_Pannase_Tax_Guide_HI.txt'],

    // 8. Building Permission & NOC
    ['Building Permission & Business NOC', 'Permits & NOC', 'en',
      'To obtain Gram Panchayat Building Permission or Business/Shop NOC in Khairee Pannase, submit an application with: Namuna 8A / 7/12 ownership proof, simple site sketch/layout, up-to-date house tax clearance receipt, and Aadhaar card. Gram Panchayat verifies setback/road rules before issuing NOC.',
      'Khairee_Pannase_Permits_EN.txt'],
    ['बांधकाम परवानगी व व्यवसाय ना-हरकत दाखला (NOC) (Marathi)', 'Permits & NOC', 'mr',
      'खैरी पन्नासे गावात नवीन घर बांधकाम परवानगी किंवा दुकान/व्यवसाय ना-हरकत प्रमाणपत्रासाठी (NOC) लागणारी कागदपत्रे: १) मालकी हक्काचा नमुना ८अ किंवा ७/१२ उतारा, २) जागेचा कच्चा नकाशा, ३) घरपट्टी थकबाकी नसल्याची पावती, ४) आधार कार्ड. ग्रामपंचायत तपासणीनंतर परवानगी दिली जाते.',
      'Khairee_Pannase_Permits_MR.txt'],
    ['निर्माण अनुमति और व्यवसाय एनओसी (Hindi)', 'Permits & NOC', 'hi',
      'खैरी पन्नासे में भवन निर्माण अनुमति या दुकान/व्यवसाय एनओसी के लिए नमूना 8A या 7/12 स्वामित्व अभिलेख, भूमि का नक्शा, अद्यतन गृह कर रसीद और आधार कार्ड जमा करें। ग्राम पंचायत जांच के बाद अनुमति प्रदान करती है।',
      'Khairee_Pannase_Permits_HI.txt'],

    // 9. New Tap Water Connection & Jal Jeevan Mission
    ['Tap Water Connection & Jal Jeevan Mission', 'Water & Sanitation', 'en',
      'Under Jal Jeevan Mission (Har Ghar Jal), households in Khairee Pannase can apply for a tap water connection by providing Aadhaar Card, Namuna 8A house tax receipt, and Ward/House number. For low water pressure, pipeline leaks, or valve faults, submit a Water Supply Complaint for inspection within 3 working days.',
      'Khairee_Pannase_Infrastructure_EN.txt'],
    ['नवीन नळ जोडणी, जल जीवन मिशन व पाणी तक्रार (Marathi)', 'Water & Sanitation', 'mr',
      'खैरी पन्नासे गावात जल जीवन मिशन अंतर्गत नवीन घरगुती नळ जोडणीसाठी आधार कार्ड, घरपट्टी पावती (नमुना ८अ) आणि प्रभाग/घर क्रमांक आवश्यक असतो. पाणी न येणे, कमी दाब किंवा पाईपलाईन गळती असल्यास "तक्रार नोंदवा" मध्ये पाणीपुरवठा तक्रार नोंदवा; ३ दिवसांत पाहणी केली जाते.',
      'Khairee_Pannase_Infrastructure_MR.txt'],
    ['नया नल कनेक्शन, जल जीवन मिशन और पानी शिकायत (Hindi)', 'Water & Sanitation', 'hi',
      'जल जीवन मिशन के तहत खैरी पन्नासे में नए नल कनेक्शन के लिए आधार कार्ड, नमूना 8A गृह कर रसीद और वार्ड नंबर आवश्यक है। पानी की कमी या पाइप लीकेज की शिकायत दर्ज करने पर 3 कार्य दिवसों में जांच की जाती है।',
      'Khairee_Pannase_Infrastructure_HI.txt'],

    // 10. Street Light, Road Repair & Sanitation Complaints
    ['Water, Street Light, Road & Sanitation Complaints', 'Civic Infrastructure', 'en',
      'Citizens can register complaints on GramSeva AI for non-working solar/LED street lights, road potholes, blocked drainage culverts, or waste collection issues in Khairee Pannase. Include your Ward Number and nearest landmark. You get a tracking ID (GS-2026-XXXX or GRV-2026-XXX) and typical inspection turnaround is 3 to 7 working days.',
      'Khairee_Pannase_Infrastructure_EN.txt'],
    ['पाणी, पथदिवे, रस्ते व स्वच्छता तक्रार प्रक्रिया (Marathi)', 'Civic Infrastructure', 'mr',
      'खैरी पन्नासे गावातील बंद पथदिवे, खराब रस्ते, तुंबलेली गटारे किंवा कचरा संकलनाबाबत तक्रार नोंदवण्यासाठी "तक्रार नोंदवा" विभागात जाऊन प्रभाग क्रमांक व जवळची खूण (उदा. शाळा किंवा मंदिर जवळ) लिहा. तक्रार नोंदवल्यानंतर तुम्हाला ट्रॅकिंग क्रमांक मिळतो आणि कर्मचारी ३ ते ७ दिवसांत कार्यवाही करतात.',
      'Khairee_Pannase_Infrastructure_MR.txt'],
    ['सड़क, स्ट्रीट लाइट, नाली और स्वच्छता शिकायत प्रक्रिया (Hindi)', 'Civic Infrastructure', 'hi',
      'खैरी पन्नासे में बंद स्ट्रीट लाइट, सड़क मरम्मत, नाली जाम या सफाई से जुड़ी शिकायत के लिए अपना वार्ड नंबर और नजदीकी स्थान दर्ज करें। शिकायत दर्ज होने पर ट्रैकिंग नंबर मिलता है और 3 से 7 दिनों में कार्रवाई की जाती है।',
      'Khairee_Pannase_Infrastructure_HI.txt'],

    // 11. Gram Sabha Meetings
    ['Gram Sabha & Ward Sabha Information', 'Governance', 'en',
      'Gram Sabha meetings in Khairee Pannase are held regularly in the Gram Panchayat Courtyard and announced on the GramSeva AI Important Announcements board and header bar. All registered adult villagers can participate in development planning, scheme beneficiary verification (such as PMAY Gharkul), and water/sanitation reviews.',
      'Khairee_Pannase_Governance_EN.txt'],
    ['ग्रामसभा व प्रभाग सभा माहिती (Marathi)', 'Governance', 'mr',
      'खैरी पन्नासे ग्रामपंचायतीची ग्रामसभा बैठक ग्रामपंचायत प्रांगणात आयोजित केली जाते व त्याची तारीख व वेळ पोर्टलवरील "महत्त्वाच्या सूचना" आणि वरच्या हेडर पट्टीवर प्रसिद्ध केली जाते. गावातील सर्व नोंदणीकृत प्रौढ नागरिक ग्रामसभेत विकास कामे, घरकुल लाभार्थी यादी व पाणी नियोजनावर मत मांडू शकतात.',
      'Khairee_Pannase_Governance_MR.txt'],
    ['ग्राम सभा और वार्ड सभा की जानकारी (Hindi)', 'Governance', 'hi',
      'खैरी पन्नासे ग्राम पंचायत की ग्राम सभा बैठक की सूचना पोर्टल के मुख्य हेडर और महत्वपूर्ण सूचना अनुभाग में दी जाती है। सभी वयस्क ग्रामवासी बैठक में भाग लेकर विकास योजनाओं और लाभार्थी सूची पर चर्चा कर सकते हैं।',
      'Khairee_Pannase_Governance_HI.txt'],

    // 12. PMAY Gharkul, MGNREGA & Swachh Bharat
    ['PM Awas Yojana (Gharkul), MGNREGA & Toilet Scheme', 'Government Schemes', 'en',
      'Rural schemes available through Khairee Pannase Gram Panchayat: (1) PM Awas Yojana Gramin (Gharkul) for pucca housing — requires Aadhaar, Bank passbook, Job card, 8A/land proof, and Gram Sabha priority listing; (2) MGNREGA guaranteeing 100 days of wage work — requires Job Card registration with Gram Rojgar Sevak; (3) Swachh Bharat Mission individual household toilet incentive.',
      'Khairee_Pannase_Schemes_EN.txt'],
    ['घरकुल योजना (PMAY), मनरेगा व स्वच्छ भारत शौचालय योजना (Marathi)', 'Government Schemes', 'mr',
      'खैरी पन्नासे ग्रामपंचायत स्तरावरील प्रमुख योजना: १) प्रधानमंत्री आवास योजना (ग्रामीण घरकुल): पात्र लाभार्थ्यांना पक्के घर बांधण्यासाठी अनुदान — आधार कार्ड, बँक पासबुक, जॉब कार्ड, नमुना ८अ व ग्रामसभा मान्यता आवश्यक. २) मनरेगा (MGNREGA): वर्षातून किमान १०० दिवसांच्या कामाची हमी — ग्राम रोजगार सेवकाकडे जॉब कार्ड नोंदणी करा. ३) स्वच्छ भारत मिशन: वैयक्तिक शौचालय बांधकाम सहाय्य.',
      'Khairee_Pannase_Schemes_MR.txt'],
    ['प्रधानमंत्री आवास (घरकुल), मनरेगा और स्वच्छ भारत योजना (Hindi)', 'Government Schemes', 'hi',
      'खैरी पन्नासे ग्राम पंचायत की प्रमुख योजनाएं: 1) पीएम आवास योजना ग्रामीण (घरकुल) — आधार कार्ड, बैंक पासबुक, जॉब कार्ड और ग्राम सभा सूची आवश्यक। 2) मनरेगा — ग्रामीण परिवार को 100 दिन का रोजगार, ग्राम रोजगार सेवक के पास जॉब कार्ड बनवाएं। 3) स्वच्छ भारत मिशन — शौचालय निर्माण प्रोत्साहन सहायता।',
      'Khairee_Pannase_Schemes_HI.txt'],

    // 13. Farmer, Women & Pension Schemes
    ['PM-KISAN, Namo Shetkari, Ladki Bahin & Pension Schemes', 'Government Schemes', 'en',
      'Support desks at Khairee Pannase: (1) PM-KISAN & Namo Shetkari farmer honorarium — requires 7/12 & 8A land extract, Aadhaar-linked bank account, and e-KYC; (2) Mukhyamantri Majhi Ladki Bahin Yojana for eligible Maharashtra women aged 21-65; (3) Sanjay Gandhi Niradhar & Shravanbal senior/widow/disability pension — submit Residence and Income proof from Gram Panchayat and apply via Tehsil/Aaple Sarkar.',
      'Khairee_Pannase_Schemes_EN.txt'],
    ['पीएम-किसान, नमो शेतकरी, लाडकी बहीण व पेन्शन योजना (Marathi)', 'Government Schemes', 'mr',
      'शेतकरी, महिला व ज्येष्ठ नागरिकांसाठी योजना: १) पीएम-किसान व नमो शेतकरी सन्मान निधी: ७/१२ व ८अ उतारा, आधार-लिंक्ड बँक खाते व ई-केवायसी आवश्यक. २) मुख्यमंत्री माझी लाडकी बहीण योजना: २१ ते ६५ वयोगटातील पात्र महिलांसाठी आर्थिक मदत (आधार, रहिवासी, बँक पासबुक). ३) संजय गांधी निराधार व श्रावणबाळ पेन्शन: वयाचा, उत्पन्नाचा व रहिवासी दाखला जोडून तहसील / आपले सरकार केंद्रात अर्ज करा.',
      'Khairee_Pannase_Schemes_MR.txt'],
    ['पीएम-किसान, नमो शेतकरी, लाड़की बहिन और पेंशन योजनाएं (Hindi)', 'Government Schemes', 'hi',
      'किसान, महिला और वरिष्ठ नागरिक योजनाएं: 1) पीएम-किसान व नमो शेतकरी निधि — 7/12 भूमि अभिलेख, आधार लिंक बैंक खाता व ई-केवाईसी। 2) मुख्यमंत्री माझी लाड़की बहिन योजना — पात्र महिलाओं हेतु आर्थिक सहायता। 3) संजय गांधी निराधार और वृद्धावस्था पेंशन — आय, आयु व निवास प्रमाण पत्र के साथ तहसील/आपले सरकार में आवेदन करें।',
      'Khairee_Pannase_Schemes_HI.txt'],

    // 14. Online Login, Application & Tracking Guide
    ['How to Log In, Apply & Track Application Status', 'Tracking & Grievances', 'en',
      'Citizens can sign in quickly on GramSeva AI using just their 10-digit Mobile Number (no complicated registration needed) or Email/Password. After submitting an application, you receive a Tracking ID (e.g. GS-2026-0001). Track progress anytime on the Track Status page across 4 clear statuses: Pending, Approved, Rejected, or Completed.',
      'Khairee_Pannase_Tracking_Guide_EN.txt'],
    ['मोबाईल लॉगिन व अर्जाची स्थिती कशी तपासायची (Marathi)', 'Tracking & Grievances', 'mr',
      'ग्रामसेवा AI वर नागरिक फक्त त्यांचा १० अंकी मोबाईल क्रमांक टाकून सहज लॉगिन करू शकतात. अर्ज जमा केल्यानंतर मिळणारा ट्रॅकिंग क्रमांक (उदा. GS-2026-0001) "अर्जाची स्थिती" पृष्ठावर टाकून तुम्हाला चार स्पष्ट स्थिती दिसतात: प्रलंबित (Pending), मंजूर (Approved), नाकारले (Rejected) किंवा पूर्ण झाले (Completed).',
      'Khairee_Pannase_Tracking_Guide_MR.txt'],
    ['मोबाइल लॉगिन और आवेदन स्थिति कैसे जांचें (Hindi)', 'Tracking & Grievances', 'hi',
      'नागरिक ग्रामसेवा AI पर केवल अपना 10 अंकों का मोबाइल नंबर डालकर आसानी से लॉगिन कर सकते हैं। आवेदन जमा करने के बाद प्राप्त ट्रैकिंग आईडी (जैसे GS-2026-0001) को "आवेदन स्थिति" पृष्ठ पर दर्ज कर चार स्पष्ट स्थितियां देख सकते हैं: लंबित (Pending), स्वीकृत (Approved), अस्वीकृत (Rejected) या पूर्ण (Completed)।',
      'Khairee_Pannase_Tracking_Guide_HI.txt'],
  ];
}

function migrateExistingDatabase(db: DatabaseSync): void {
  const userCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  const existingUserColNames = new Set(userCols.map((c) => c.name));
  if (!existingUserColNames.has('phone_verified')) {
    db.exec('ALTER TABLE users ADD COLUMN phone_verified INTEGER NOT NULL DEFAULT 0;');
  }

  const annCols = db.prepare('PRAGMA table_info(announcements)').all() as Array<{ name: string }>;
  const existingColNames = new Set(annCols.map((c) => c.name));
  const missingCols: Array<[string, string]> = [
    ['title_en', "TEXT NOT NULL DEFAULT ''"],
    ['title_mr', "TEXT NOT NULL DEFAULT ''"],
    ['title_hi', "TEXT NOT NULL DEFAULT ''"],
    ['content_en', "TEXT NOT NULL DEFAULT ''"],
    ['content_mr', "TEXT NOT NULL DEFAULT ''"],
    ['content_hi', "TEXT NOT NULL DEFAULT ''"],
    ['category_mr', "TEXT NOT NULL DEFAULT ''"],
    ['category_hi', "TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [col, def] of missingCols) {
    if (!existingColNames.has(col)) {
      db.exec(`ALTER TABLE announcements ADD COLUMN ${col} ${def};`);
    }
  }

  // Update village name in existing profiles and notifications from earlier name to Khairee Pannase
  db.prepare(`
    UPDATE citizen_profiles
    SET village_name = 'Khairee Pannase Gram Panchayat',
        address = REPLACE(address, 'Shivapur', 'Khairee Pannase')
    WHERE village_name LIKE '%Shivapur%' OR address LIKE '%Shivapur%'
  `).run();

  // Backfill multilingual fields for the 4 default announcements when missing or still referencing old demo titles
  const seededAnns = getSeededAnnouncements();
  const updateSeeded = db.prepare(`
    UPDATE announcements
    SET title = ?, content = ?, title_en = ?, title_mr = ?, title_hi = ?,
        content_en = ?, content_mr = ?, content_hi = ?,
        category_mr = ?, category_hi = ?
    WHERE category = ? AND (title LIKE '%[Demo]%' OR title_mr = '')
  `);
  for (const a of seededAnns) {
    updateSeeded.run(
      a.title_en, a.content_en,
      a.title_en, a.title_mr, a.title_hi,
      a.content_en, a.content_mr, a.content_hi,
      a.category_mr, a.category_hi,
      a.category
    );
  }

  // Ensure any remaining custom announcement without localized columns has fallback copies
  db.prepare(`
    UPDATE announcements
    SET title_en = CASE WHEN title_en = '' THEN title ELSE title_en END,
        title_mr = CASE WHEN title_mr = '' THEN title ELSE title_mr END,
        title_hi = CASE WHEN title_hi = '' THEN title ELSE title_hi END,
        content_en = CASE WHEN content_en = '' THEN content ELSE content_en END,
        content_mr = CASE WHEN content_mr = '' THEN content ELSE content_mr END,
        content_hi = CASE WHEN content_hi = '' THEN content ELSE content_hi END
    WHERE title_mr = '' OR title_hi = '' OR title_en = ''
  `).run();

  // Ensure Shankar Khode is configured as an active primary admin account if registered
  db.prepare(`
    UPDATE users
    SET role = 'admin', is_active = 1, is_demo = 0, updated_at = datetime('now')
    WHERE LOWER(TRIM(full_name)) = 'shankar khode'
  `).run();

  db.prepare(`
    INSERT INTO citizen_profiles (user_id)
    SELECT id FROM users
    WHERE LOWER(TRIM(full_name)) = 'shankar khode'
      AND id NOT IN (SELECT user_id FROM citizen_profiles)
  `).run();

  // Upsert expanded Khairee Pannase FAQ knowledge entries so existing DBs get rich multilingual answers
  const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1").get() as { id: number } | undefined;
  const checkKb = db.prepare('SELECT id FROM faq_knowledge WHERE title = ? AND language = ?');
  const insertKb = db.prepare(`
    INSERT INTO faq_knowledge (title, category, language, content, source_document, chunk_index, is_active, created_by)
    VALUES (?, ?, ?, ?, ?, 0, 1, ?)
  `);
  for (const k of getExpandedKnowledgeEntries()) {
    const found = checkKb.get(k[0], k[2]);
    if (!found) {
      insertKb.run(k[0], k[1], k[2], k[3], k[4], adminRow?.id ?? null);
    }
  }
}

function seedGovernmentSchemes(db: DatabaseSync): void {
  const existingSchemes = db.prepare('SELECT COUNT(*) as count FROM government_schemes').get() as { count: number };
  if (existingSchemes.count > 0) {
    return;
  }

  const schemes = [
    [
      'ladki-bahin-yojana',
      'Mukhyamantri Majhi Ladki Bahin Yojana [Demo Info]',
      'मुख्यमंत्री माझी लाडकी बहीण योजना [माहिती]',
      'मुख्यमंत्री माझी लाडकी बहिण योजना [जानकारी]',
      'Women & Child Development Dept., Govt. of Maharashtra',
      'Maharashtra State',
      'Women & Welfare',
      'Monthly financial assistance for eligible women in Maharashtra to support family health, nutrition, and economic independence.',
      'Women residents of Maharashtra aged 21 to 65 years meeting state family income and household criteria.',
      'Aadhaar Card, Residence / Domicile Certificate (or 15-year proof), Bank Passbook (Aadhaar seeded), Ration Card, Passport Photo',
      'Verify residence details at Gram Panchayat counter and submit application through the official state portal / Setu / Anganwadi worker.',
    ],
    [
      'pmay-gramin-gharkul',
      'Pradhan Mantri Awas Yojana – Gramin (Gharkul) [Demo Info]',
      'प्रधानमंत्री आवास योजना – ग्रामीण (घरकुल) [माहिती]',
      'प्रधानमंत्री आवास योजना – ग्रामीण (घरकुल) [जानकारी]',
      'Rural Development Dept., Govt. of Maharashtra & Govt. of India',
      'Central Government',
      'Housing',
      'Financial grant in installments for construction of a pucca rural house with basic sanitation and water connection.',
      'Houseless rural households or families living in kutcha/dilapidated houses listed in Gram Sabha verified Awas+ / SECC priority list.',
      'Aadhaar Card, Bank Account Details, Job Card (MGNREGA), Land/8A Extract, Gram Sabha Resolution Reference',
      'Check Gram Sabha beneficiary priority list at the Gram Panchayat office and submit verification documents to the Gramsevak.',
    ],
    [
      'pm-kisan-samman-nidhi',
      'PM-KISAN & Namo Shetkari Mahasanman Nidhi [Demo Info]',
      'पीएम-किसान व नमो शेतकरी महासन्मान निधी [माहिती]',
      'पीएम-किसान और नमो शेतकरी महासन्मान निधि [जानकारी]',
      'Agriculture Dept., Govt. of Maharashtra & Govt. of India',
      'Maharashtra State',
      'Agriculture',
      'Direct income support transferred to eligible landholding farmer bank accounts in seasonal installments.',
      'Landholding farmer families in Maharashtra with valid 7/12 land records and completed Aadhaar e-KYC.',
      'Aadhaar Card, 7/12 & 8A Land Extract, Aadhaar-linked Bank Account, Mobile Number for e-KYC',
      'Complete e-KYC via CSC / Gram Panchayat helpdesk and confirm land seeding with the Talathi / Agriculture Assistant.',
    ],
    [
      'sanjay-gandhi-niradhar',
      'Sanjay Gandhi Niradhar Anudan Yojana [Demo Info]',
      'संजय गांधी निराधार अनुदान योजना [माहिती]',
      'संजय गांधी निराधार अनुदान योजना [जानकारी]',
      'Social Justice & Special Assistance Dept., Govt. of Maharashtra',
      'Maharashtra State',
      'Pension & Social Security',
      'Monthly social security pension for destitute senior citizens, widows, persons with disabilities, and vulnerable citizens.',
      'Maharashtra residents meeting age/category and annual family income thresholds set by the state department.',
      'Aadhaar Card, Age Proof, Income Certificate, Residence Certificate, Bank Passbook, Category/Medical Certificate (if applicable)',
      'Obtain Residence and Income verification requests from Gram Panchayat and apply through Tehsil Sanjay Gandhi Yojana desk / Aaple Sarkar.',
    ],
    [
      'jal-jeevan-har-ghar-jal',
      'Jal Jeevan Mission — Har Ghar Jal Connection [Demo Info]',
      'जल जीवन मिशन — हर घर जल नळ जोडणी [माहिती]',
      'जल जीवन मिशन — हर घर जल नल कनेक्शन [जानकारी]',
      'Water Supply & Sanitation Dept., Govt. of Maharashtra',
      'Gram Panchayat',
      'Water & Sanitation',
      'Functional household tap connection providing safe piped drinking water at village household level.',
      'All permanent residential households within the Gram Panchayat jurisdiction.',
      'Aadhaar Card, House Tax / 8A Assessment Receipt, Ward Number & Location Details',
      'Submit a Gram Panchayat water connection or supply request through GramSeva AI or the Village Water & Sanitation Committee counter.',
    ],
    [
      'mahatma-phule-jan-arogya',
      'Mahatma Jyotirao Phule Jan Arogya Yojana (MJPJAY) [Demo Info]',
      'महात्मा ज्योतिराव फुले जन आरोग्य योजना [माहिती]',
      'महात्मा ज्योतिराव फुले जन आरोग्य योजना [जानकारी]',
      'Public Health Dept., Govt. of Maharashtra',
      'Maharashtra State',
      'Healthcare',
      'Cashless tertiary healthcare and hospitalization coverage across empanelled hospitals in Maharashtra.',
      'Eligible ration card holders and Maharashtra domiciled families as per state public health guidelines.',
      'Yellow / Orange / Antyodaya Ration Card (or Domicile + Aadhaar as per latest state circular)',
      'Verify Ration Card / Aadhaar details and visit the nearest empanelled hospital Aarogyamitra desk or Primary Health Centre.',
    ],
  ];

  const insertScheme = db.prepare(`
    INSERT INTO government_schemes (slug, title_en, title_mr, title_hi, department, level, category, benefits, eligibility, required_documents, how_to_apply)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of schemes) {
    insertScheme.run(s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], s[8], s[9], s[10]);
  }
}
