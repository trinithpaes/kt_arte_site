import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: str
    is_active: bool
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=6, max_length=128)


class StoreSettingsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    store_name: str
    cnpj: str
    tagline: str
    whatsapp_number: str
    instagram_handle: str
    email: str
    address: str
    about_text: str
    updated_at: datetime


class StoreSettingsUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    store_name: str = Field(min_length=1, max_length=120)
    cnpj: str = Field(max_length=30, default="")
    tagline: str = Field(max_length=255, default="")
    whatsapp_number: str = Field(max_length=30, default="")
    instagram_handle: str = Field(max_length=80, default="")
    email: str = Field(max_length=255, default="")
    address: str = Field(max_length=255, default="")
    about_text: str = Field(default="")
