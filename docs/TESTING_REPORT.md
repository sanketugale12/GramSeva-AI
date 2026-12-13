# Software Testing Report — GramSeva AI

## 1. Test Execution Summary
- **Live Server Integration Suite (`npm test` -> `tsx --test server/tests/api.test.ts`):** **11 / 11 Passed** against an isolated in-memory SQLite relational database (`:memory:`) and live Express HTTP listener.
- **Python Backend Syntax Check (`python3 -m py_compile`):** **12 / 12 Python modules compiled** cleanly without syntax errors.
- **Python Pytest Suite (`backend/tests/test_api.py`):** Implemented with 10 matching test cases (`test_tc01` to `test_tc10`) and configured in `.github/workflows/ci.yml`. *(Not executed inside this sandbox container because `pip`, `fastapi`, and `pytest` are not installed in the base Node.js container.)*

## 2. Executed Integration Test Cases (`npm test`)

| Test ID | Test Scenario | Input | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Citizen registration | `POST /api/auth/register` with valid name, email, password, `mr` language | HTTP `201`, role=`citizen`, JWT issued | HTTP `201`, citizen & profile created, JWT returned | **PASS** |
| **TC-02** | Login with valid credentials | `POST /api/auth/login` with registered email & password | HTTP `200` with `access_token` | HTTP `200`, valid HS256 JWT returned | **PASS** |
| **TC-03** | Login with invalid credentials | `POST /api/auth/login` with wrong password | HTTP `401 Unauthorized` | HTTP `401`, login rejected | **PASS** |
| **TC-04** | Unauthorized access to protected routes | `GET /api/applications` (no token) & `GET /api/admin/users` (citizen token) | HTTP `401` and `403` respectively | HTTP `401` & HTTP `403` returned | **PASS** |
| **TC-05** | Submit new application | `POST /api/applications` with category, ward, subject, description | HTTP `201` with unique `GS-YYYY-NNNN` ID | HTTP `201`, generated tracking ID `GS-2026-0006` | **PASS** |
| **TC-06** | Track application by tracking ID | `GET /api/tracking/{tracking_id}` | HTTP `200`, status `Submitted`, 1 history entry | HTTP `200`, matching tracking ID & timeline | **PASS** |
| **TC-07** | Staff updates application status | `PATCH /api/applications/{id}/status` as Staff to `Approved` | HTTP `200`, status=`Approved`, 2nd history entry added | HTTP `200`, history length increased to 2 | **PASS** |
| **TC-08** | Create and retrieve announcement | `POST /api/announcements` as Staff, then `GET /api/announcements` | HTTP `201`, appears in active public list | HTTP `201` & `200`, announcement retrieved | **PASS** |
| **TC-09** | AI chatbot RAG response (EN & MR) | `POST /api/ai/chat` in English and Marathi | HTTP `200`, grounded answer + knowledge sources | HTTP `200`, cited sources returned for both | **PASS** |
| **TC-10** | Submit and retrieve grievance | `POST /api/grievances` & `GET /api/grievances` as Citizen | HTTP `201` with `GRV-YYYY-NNN` ticket, retrieved in list | HTTP `201` & `200`, ticket listed | **PASS** |
| **TC-11** | Controlled MCP tool validation & PII redaction | `POST /api/mcp/call` with invalid ID then valid ID | `400` on invalid ID; `200` with redacted phone | `400` & `200`, `applicant_phone` omitted | **PASS** |
