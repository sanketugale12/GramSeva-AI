# Database Schema — GramSeva AI

The database enforces normalized relational integrity across **11 tables**, implemented identically in both `server/db.ts` (SQLite runtime) and `backend/app/models/models.py` (PostgreSQL + SQLAlchemy + Alembic).

## Mermaid Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o| citizen_profiles : has
    users ||--o{ applications : submits
    users ||--o{ grievances : logs
    users ||--o{ notifications : receives
    users ||--o{ announcements : publishes
    users ||--o{ faq_knowledge : authors
    users ||--o{ ai_usage_logs : triggers
    application_categories ||--o{ applications : classifies
    applications ||--o{ application_documents : attaches
    applications ||--o{ application_status_history : records

    users {
        int id PK
        string full_name
        string email UK
        string phone
        string password_hash
        string role
        string preferred_language
        bool is_active
        datetime created_at
        datetime updated_at
    }
    citizen_profiles {
        int id PK
        int user_id FK
        string village_name
        string ward_number
        string house_number
        string address
        string aadhaar_last4
        string occupation
    }
    application_categories {
        int id PK
        string slug UK
        string name_en
        string name_mr
        string name_hi
        text description
        text required_documents
        int processing_days
    }
    applications {
        int id PK
        string tracking_id UK
        int citizen_id FK
        int category_id FK
        string applicant_name
        string ward_number
        string subject
        text description
        string status
        text staff_remarks
        int reviewed_by FK
        datetime submitted_at
    }
    application_documents {
        int id PK
        int application_id FK
        string original_filename
        string stored_filename
        string mime_type
        int file_size_bytes
    }
    application_status_history {
        int id PK
        int application_id FK
        string old_status
        string new_status
        text remarks
        int changed_by FK
        datetime changed_at
    }
    announcements {
        int id PK
        string title
        text content
        string category
        string priority
        datetime published_at
        datetime expires_at
        int created_by FK
    }
    grievances {
        int id PK
        string ticket_id UK
        int citizen_id FK
        string category
        string subject
        text description
        string ward_number
        string status
        text resolution_remarks
        int assigned_to FK
    }
    notifications {
        int id PK
        int user_id FK
        string title
        text message
        string type
        string related_tracking_id
        bool is_read
    }
    faq_knowledge {
        int id PK
        string title
        string category
        string language
        text content
        string source_document
        int chunk_index
    }
    ai_usage_logs {
        int id PK
        int user_id FK
        string ai_tool
        string model_name
        string task_performed
        string prompt_summary
        string response_summary
        string sources_used
        int latency_ms
        string status
    }
```

## Sample Demo Data Note
Initial records seeded on first boot are clearly marked `[Demo]` / `[Demo Data]` so evaluators can distinguish demonstration data from newly created citizen submissions.
