"""Pydantic schemas for request and response models.

These schemas are used by FastAPI to validate inbound data and to shape the
JSON returned to the client. They mirror the SQLAlchemy Core tables defined in
``models.py`` but expose only the fields needed for the API.
"""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, validator


class TicketTypeBase(BaseModel):
    name: str = Field(..., max_length=50)

    class Config:
        orm_mode = True


class TicketTypeCreate(TicketTypeBase):
    pass


class TicketTypeRead(TicketTypeBase):
    id: int
    price: int


class TicketBase(BaseModel):
    event_name: Optional[str] = Field("Colombo Music Carnival & Baila Night", max_length=150)
    customer_name: str = Field(..., max_length=100)
    contact_number: str = Field(..., max_length=20)
    type_id: int
    # The price is derived from the ticket type – client does not send it.
    # It is optional for input; FastAPI will fill it in via the CRUD logic.
    ticket_price: Optional[int] = Field(
        None,
        gt=0,
        description="Ticket price – calculated from the ticket type.",
    )
    booked_at: Optional[datetime] = None

    class Config:
        orm_mode = True


class TicketCreate(TicketBase):
    event_name: Optional[str] = "Colombo Music Carnival & Baila Night"


class TicketRead(TicketBase):
    id: int
    event_name: str
    booked_at: datetime
    type: TicketTypeRead
    is_used: bool = False
    scanned_at: Optional[datetime] = None
    qr_token: Optional[str] = None


class DigitalTicketResponse(BaseModel):
    ticket: TicketRead
    is_authentic: bool
    is_used: bool
    scanned_at: Optional[datetime] = None
    message: str


# ---------------------------------------------------------------------------
# User schemas (Authentication & Registration)
# ---------------------------------------------------------------------------

class UserBase(BaseModel):
    username: str = Field(..., min_length=3, max_length=50, description="Unique username")
    email: Optional[str] = Field(None, max_length=150, description="User email address")


class UserCreate(UserBase):
    email: str = Field(..., max_length=150, description="User email address")
    password: str = Field(..., min_length=6, max_length=100, description="Plain text password (min 6 characters)")


class UserRead(UserBase):
    id: int
    role: str

    class Config:
        orm_mode = True


class ForgotPasswordRequest(BaseModel):
    identifier: str = Field(..., max_length=150)


class ResetPasswordRequest(BaseModel):
    identifier: str = Field(..., max_length=150)
    code: str = Field(..., min_length=6, max_length=6)
    new_password: str = Field(..., min_length=6, max_length=100)


# ---------------------------------------------------------------------------
# Event Management schemas
# ---------------------------------------------------------------------------

class EventPriceInput(BaseModel):
    type_id: int
    price: int = Field(..., gt=0)


class EventPriceRead(BaseModel):
    type_id: int 
    type_name: str
    price: int


class EventBase(BaseModel):
    title: str = Field(..., min_length=2, max_length=150)
    category: str = Field("Concert", max_length=50)
    date: str = Field(..., max_length=50)
    time: str = Field(..., max_length=50)
    venue: str = Field(..., max_length=150)
    city: str = Field("Colombo", max_length=80)
    image: str = Field("/pic 1.png", max_length=255)
    description: str = Field("")


class EventCreate(EventBase):
    prices: list[EventPriceInput] = Field(default_factory=list)


class EventUpdate(EventBase):
    prices: list[EventPriceInput] = Field(default_factory=list)


class EventRead(EventBase):
    id: int
    is_closed: bool = False
    created_at: datetime
    prices: list[EventPriceRead] = Field(default_factory=list)



