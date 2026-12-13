# Product Requirements Document (PRD) — GramSeva AI

## 1. Product Vision & Problem Statement
In rural villages, citizens frequently travel to the Gram Panchayat office repeatedly just to ask which documents are required, submit routine certificate or infrastructure requests, check application status, or read notice board announcements. This creates avoidable delays for villagers and manual paperwork overhead for Gram Panchayat clerks.

**GramSeva AI** provides an accessible, multilingual web platform connecting villagers, Gram Panchayat staff, and the Sarpanch/Administrator through structured digital workflows and grounded AI assistance.

## 2. Target Users & Roles
- **Villagers / Citizens (`citizen`):** Register/sign in, browse service checklists, submit applications with document attachments, track requests publicly by tracking ID, submit ward grievances, receive notifications, and use the multilingual AI Assistant.
- **Gram Panchayat Staff (`staff`):** View dashboard queues, inspect attached citizen documents, update application statuses (`Submitted` → `Under Review` → `Approved` / `Rejected` / `Completed`) with remarks, resolve grievances, and publish announcements.
- **Administrator / Sarpanch (`admin`):** Manage user roles and account activation, configure service categories, upload/manage RAG knowledge documents, inspect AI usage logs, test MCP tools, and export CSV reports.

## 3. Scope & Non-Goals
- **In Scope:** Digital request intake, transparent status tracking, grievance ticketing, public announcements, multilingual RAG service guidance (Marathi, Hindi, English), application letter drafting, and workflow automation webhooks.
- **Explicit Boundary:** Online submissions do **not** automatically grant legal approval or auto-issue government certificates; every request requires human staff verification at the Gram Panchayat level.

## 4. Functional Requirements Summary
- **FR-01 Auth & RBAC:** Secure registration, password hashing, JWT tokens, and protected role routes.
- **FR-02 Applications:** 8 core categories, attachment upload (PDF/PNG/JPG/TXT <= 5MB), unique `GS-YYYY-NNNN` IDs.
- **FR-03 AI Assistant:** Ollama-primary RAG Q&A (never inventing rules/fees), source citations, and editable/downloadable letter drafting.
- **FR-04 Announcements:** Filtered notices + in-app alerts + n8n webhook trigger.
- **FR-05 Tracking & Grievances:** Public status lookup with chronological timeline and `GRV-YYYY-NNN` tickets.
- **FR-06 Admin Analytics:** Real-time DB metrics, category/status charts, CSV export, and AI audit logging.
