from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import relationship

from app.database.session import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(150), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    phone = Column(String(30), default="", nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), default="citizen", nullable=False, index=True)
    preferred_language = Column(String(5), default="en", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    profile = relationship("CitizenProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    applications = relationship("Application", foreign_keys="Application.citizen_id", back_populates="citizen")


class CitizenProfile(Base):
    __tablename__ = "citizen_profiles"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    village_name = Column(String(150), default="Shivapur Gram Panchayat", nullable=False)
    ward_number = Column(String(50), default="Ward 1", nullable=False)
    house_number = Column(String(50), default="", nullable=False)
    address = Column(Text, default="", nullable=False)
    aadhaar_last4 = Column(String(4), default="", nullable=False)
    occupation = Column(String(100), default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="profile")


class ApplicationCategory(Base):
    __tablename__ = "application_categories"

    id = Column(Integer, primary_key=True)
    slug = Column(String(100), unique=True, nullable=False)
    name_en = Column(String(150), nullable=False)
    name_mr = Column(String(150), nullable=False)
    name_hi = Column(String(150), nullable=False)
    description = Column(Text, nullable=False)
    required_documents = Column(Text, nullable=False)
    processing_days = Column(Integer, default=7, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Application(Base):
    __tablename__ = "applications"
    __table_args__ = (Index("ix_applications_status_citizen", "status", "citizen_id"),)

    id = Column(Integer, primary_key=True)
    tracking_id = Column(String(32), unique=True, nullable=False, index=True)
    citizen_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    category_id = Column(Integer, ForeignKey("application_categories.id"), nullable=False)
    applicant_name = Column(String(150), nullable=False)
    applicant_phone = Column(String(30), default="", nullable=False)
    ward_number = Column(String(50), default="Ward 1", nullable=False)
    subject = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    status = Column(String(32), default="Submitted", nullable=False, index=True)
    staff_remarks = Column(Text, default="", nullable=False)
    reviewed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    submitted_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    citizen = relationship("User", foreign_keys=[citizen_id], back_populates="applications")
    category = relationship("ApplicationCategory")
    documents = relationship("ApplicationDocument", back_populates="application", cascade="all, delete-orphan")
    history = relationship("ApplicationStatusHistory", back_populates="application", cascade="all, delete-orphan")


class ApplicationDocument(Base):
    __tablename__ = "application_documents"

    id = Column(Integer, primary_key=True)
    application_id = Column(Integer, ForeignKey("applications.id", ondelete="CASCADE"), nullable=False, index=True)
    original_filename = Column(String(255), nullable=False)
    stored_filename = Column(String(255), nullable=False)
    mime_type = Column(String(100), nullable=False)
    file_size_bytes = Column(Integer, nullable=False)
    uploaded_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    application = relationship("Application", back_populates="documents")


class ApplicationStatusHistory(Base):
    __tablename__ = "application_status_history"

    id = Column(Integer, primary_key=True)
    application_id = Column(Integer, ForeignKey("applications.id", ondelete="CASCADE"), nullable=False, index=True)
    old_status = Column(String(32), nullable=True)
    new_status = Column(String(32), nullable=False)
    remarks = Column(Text, default="", nullable=False)
    changed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    changed_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    application = relationship("Application", back_populates="history")


class Announcement(Base):
    __tablename__ = "announcements"

    id = Column(Integer, primary_key=True)
    title = Column(String(255), nullable=False)
    content = Column(Text, nullable=False)
    category = Column(String(100), nullable=False, index=True)
    priority = Column(String(30), default="Normal", nullable=False)
    published_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Grievance(Base):
    __tablename__ = "grievances"

    id = Column(Integer, primary_key=True)
    ticket_id = Column(String(32), unique=True, nullable=False, index=True)
    citizen_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    category = Column(String(100), nullable=False)
    subject = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    ward_number = Column(String(50), default="Ward 1", nullable=False)
    status = Column(String(32), default="Open", nullable=False)
    resolution_remarks = Column(Text, default="", nullable=False)
    assigned_to = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(30), default="info", nullable=False)
    related_tracking_id = Column(String(32), nullable=True)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class FaqKnowledge(Base):
    __tablename__ = "faq_knowledge"

    id = Column(Integer, primary_key=True)
    title = Column(String(255), nullable=False)
    category = Column(String(100), nullable=False)
    language = Column(String(5), default="en", nullable=False, index=True)
    content = Column(Text, nullable=False)
    source_document = Column(String(255), nullable=False)
    chunk_index = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class AiUsageLog(Base):
    __tablename__ = "ai_usage_logs"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    ai_tool = Column(String(120), nullable=False)
    model_name = Column(String(120), nullable=False)
    task_performed = Column(String(200), nullable=False)
    prompt_summary = Column(String(300), nullable=False)
    response_summary = Column(String(400), nullable=False)
    sources_used = Column(String(300), default="", nullable=False)
    latency_ms = Column(Integer, default=0, nullable=False)
    status = Column(String(40), default="success", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
