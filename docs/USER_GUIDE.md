# User & Academic Demonstration Guide — GramSeva AI

## 1. Accessing the Platform & Sample Accounts
- **Citizen Registration:** Click **Citizen Portal → Register Citizen Account** (`/register`) to create a real villager account.
- **Academic Demo Mode:** On `/login`, click one of the three Demo launchers to explore pre-seeded `[Demo Data]` immediately:
  - **Citizen Demo:** `Ramesh Patil [Demo]` (`citizen@gramseva.demo`, Ward 2)
  - **Staff Demo:** `Sunita Kulkarni [Demo Staff]` (`staff@gramseva.demo`)
  - **Admin / Sarpanch Demo:** `Sarpanch Rajesh Deshmukh [Demo Admin]` (`admin@gramseva.demo`)

## 2. Step-by-Step Demonstration Walkthrough
1. **Multilingual Landing Page (`/`):** Switch between `English`, `मराठी`, and `हिन्दी`, browse required document checklists for all 8 service categories, and filter Gram Sabha / Water Supply announcements.
2. **Citizen Submission (`/citizen`):** Switch to **New Request**, choose a category (e.g., *Residence Certificate Request*), upload a supporting document, and submit to obtain a live tracking ID (`GS-2026-XXXX`).
3. **Public Tracking (`/track`):** Enter `GS-2026-0001` or your newly created tracking ID to view the status progress bar, staff remarks, and chronological timeline.
4. **AI GramSeva Assistant (`/assistant`):**
   - Ask `"निवास प्रमाणपत्रासाठी कोणती कागदपत्रे लागतात?"` in Marathi or `"What documents are required for a birth certificate request?"` in English to see grounded answers with cited Knowledge Base sources.
   - Switch to **Application Drafter**, enter applicant details, generate a formal letter, edit it inline, and download as `.txt`.
5. **Staff Review Workflow (`/staff`):** Open **Application Queue**, review the submitted request, download attachments, change status to `Under Review` or `Approved` with remarks, and verify the citizen receives an in-app notification.
6. **Admin Governance Console (`/admin`):** Inspect live DB charts, export the CSV report, upload a new Knowledge Base document, view **AI Usage Logs**, and invoke controlled **MCP Tools** (`get_application_status`, `get_announcements`, `get_service_information`).

## 3. Recommended Screenshots for Academic Submission
1. Public Landing Page hero and service categories.
2. Public Application Tracking timeline (`GS-2026-0001`).
3. AI Assistant multilingual RAG response with cited sources and Application Letter Drafter.
4. Citizen Dashboard application submission form and table.
5. Staff Dashboard application review modal.
6. Admin Dashboard analytics charts, AI Usage Logs, and MCP runner.
