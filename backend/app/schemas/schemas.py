from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone: str = ""
    password: str = Field(..., min_length=8, max_length=128)
    preferred_language: Literal["en", "mr", "hi"] = "en"
    village_name: str = "Shivapur Gram Panchayat"
    ward_number: str = "Ward 1"
    address: str = ""


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class ApplicationStatusUpdate(BaseModel):
    status: Literal["Submitted", "Under Review", "Approved", "Rejected", "Completed"]
    remarks: str = ""


class AnnouncementCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    content: str = Field(..., min_length=10)
    category: str = "Public Notice"
    priority: Literal["Normal", "Important", "Urgent"] = "Normal"
    expires_at: Optional[str] = None


class GrievanceCreate(BaseModel):
    category: str = Field(..., min_length=2, max_length=100)
    subject: str = Field(..., min_length=4, max_length=255)
    description: str = Field(..., min_length=8)
    ward_number: str = "Ward 1"


class AiChatRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=1000)
    language: Literal["en", "mr", "hi"] = "en"


class AiDraftRequest(BaseModel):
    application_type: str = Field(..., min_length=2)
    applicant_name: str = Field(..., min_length=2)
    village_name: str = "Shivapur Gram Panchayat"
    ward_number: str = "Ward 1"
    phone: str = ""
    details: str = Field(..., min_length=5)
    language: Literal["en", "mr", "hi"] = "en"
