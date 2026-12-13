# REST API Documentation — GramSeva AI

All endpoints return JSON, enforce Pydantic / server-side validation, and return standard HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`). When running the FastAPI backend, interactive Swagger UI is available at `/docs`.

## 1. Authentication & Profile APIs
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register new Citizen account + create `citizen_profiles` row |
| `POST` | `/api/auth/login` | Public | Verify email/password and issue HS256 Bearer JWT |
| `POST` | `/api/auth/claim-admin` | Public (1-time) | First-run Admin password claim when `ADMIN_PASSCODE` is unset |
| `POST` | `/api/auth/demo-session` | Public (Demo) | Issue session token for `[Demo]` Citizen/Staff/Admin accounts |
| `GET` | `/api/auth/me` | Bearer JWT | Return current user and citizen profile |
| `PUT` | `/api/auth/profile` | Bearer JWT | Update contact details, language preference, and profile |

## 2. Application Management APIs
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/categories` | Public | List active application categories and document checklists |
| `POST` | `/api/categories` | Admin | Create new Gram Panchayat service category |
| `POST` | `/api/applications` | Bearer JWT | Submit online application (supports multipart `attachment` <= 5MB) |
| `GET` | `/api/applications` | Bearer JWT | Citizen sees own applications; Staff/Admin see all with filters |
| `GET` | `/api/applications/{id}` | Bearer JWT | Get application detail, documents, and chronological history |
| `GET` | `/api/applications/{id}/documents/{docId}` | Bearer JWT | Download attached citizen document (owner/staff only) |
| `PATCH` | `/api/applications/{id}/status` | Staff / Admin | Update status, log history, notify citizen, trigger n8n webhook |

## 3. Announcement & Notification APIs
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/announcements` | Public | List active announcements filtered by category |
| `POST` | `/api/announcements` | Staff / Admin | Publish announcement & notify citizens on Important/Urgent |
| `PUT` | `/api/announcements/{id}` | Staff / Admin | Update existing announcement |
| `DELETE` | `/api/announcements/{id}` | Staff / Admin | Delete announcement |
| `GET` | `/api/notifications` | Bearer JWT | Fetch current user's in-app notifications |
| `PATCH` | `/api/notifications/{id}/read` | Bearer JWT | Mark notification as read |

## 4. AI Assistant & RAG Knowledge APIs
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/ai/chat` | Optional JWT | Multilingual RAG Q&A returning grounded answer + source citations |
| `POST` | `/api/ai/generate-application` | Optional JWT | Draft formal application letter in English, Marathi, or Hindi |
| `GET` | `/api/knowledge` | Public | List active knowledge base chunks |
| `POST` | `/api/knowledge` | Staff / Admin | Chunk and index new FAQ/policy knowledge document |
| `DELETE` | `/api/knowledge/{id}` | Staff / Admin | Remove knowledge base chunk |

## 5. Tracking, Grievance, Admin & MCP APIs
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tracking/{tracking_id}` | Public | Lookup application status, staff remarks, and timeline |
| `POST` | `/api/grievances` | Bearer JWT | Submit new grievance (`GRV-YYYY-NNN`) |
| `GET` | `/api/grievances` | Bearer JWT | List own grievances (Citizen) or all (Staff/Admin) |
| `PATCH` | `/api/grievances/{id}` | Staff / Admin | Update grievance status & resolution remarks |
| `GET` | `/api/dashboard/stats` | Staff / Admin | Live database metrics and category/status aggregations |
| `GET` | `/api/admin/users` | Admin | List users and profiles |
| `PATCH` | `/api/admin/users/{id}` | Admin | Change user role or active status |
| `GET` | `/api/admin/ai-logs` | Staff / Admin | View sanitized `ai_usage_logs` |
| `GET` | `/api/mcp/tools` | Public | List controlled MCP tool definitions |
| `POST` | `/api/mcp/call` | Optional JWT | Execute validated MCP tool with PII redaction |
