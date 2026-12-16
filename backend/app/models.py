"""SQLAlchemy Core table definitions for the Ticket Management System."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy import (
    Table,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
)

from .database import Base

# ---------------------------------------------------------------------------
# Users table (for authentication & RBAC)
# ---------------------------------------------------------------------------

users = Table(
    "users",
    Base.metadata,
    Column("id", Integer, primary_key=True, index=True),
    Column("username", String(50), unique=True, nullable=False),
    Column("email", String(150), unique=True, nullable=True),
    Column("hashed_password", String(255), nullable=False),
    Column("role", String(20), nullable=False),  # e.g., "staff" or "customer"
)

# ---------------------------------------------------------------------------
# Ticket Types table (static reference data)
# ---------------------------------------------------------------------------

ticket_types = Table(
    "ticket_types",
    Base.metadata,
    Column("id", Integer, primary_key=True, index=True),
    Column("name", String(50), unique=True, nullable=False),
    Column("price", Integer, nullable=False),  # price in Rs
)

# ---------------------------------------------------------------------------
# Tickets table (main entity)
# ---------------------------------------------------------------------------

tickets = Table(
    "tickets",
    Base.metadata,
    Column("id", Integer, primary_key=True, index=True),
    Column("event_name", String(150), nullable=False, server_default="Colombo Music Carnival & Baila Night"),
    Column("customer_name", String(100), nullable=False),
    Column("contact_number", String(20), nullable=False),
    Column("type_id", Integer, ForeignKey("ticket_types.id"), nullable=False),
    Column("ticket_price", Integer, nullable=False),
    Column("booked_at", DateTime, server_default=func.now(), nullable=False),
    Column("is_used", Integer, server_default="0", nullable=False),  # 0: unused, 1: used/admitted
    Column("scanned_at", DateTime, nullable=True),
)

# ---------------------------------------------------------------------------
# Events & Event Ticket Prices tables
# ---------------------------------------------------------------------------

events = Table(
    "events",
    Base.metadata,
    Column("id", Integer, primary_key=True, index=True),
    Column("title", String(150), unique=True, nullable=False),
    Column("category", String(50), nullable=False, server_default="Concert"),
    Column("date", String(50), nullable=False),
    Column("time", String(50), nullable=False),
    Column("venue", String(150), nullable=False),
    Column("city", String(80), nullable=False, server_default="Colombo"),
    Column("image", String(255), nullable=False, server_default="/pic 1.png"),
    Column("description", Text, nullable=False, server_default=""),
    Column("is_closed", Integer, server_default="0", nullable=False),  # 0: open, 1: closed
    Column("created_at", DateTime, server_default=func.now(), nullable=False),
)

event_ticket_prices = Table(
    "event_ticket_prices",
    Base.metadata,
    Column("id", Integer, primary_key=True, index=True),
    Column("event_id", Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
    Column("type_id", Integer, ForeignKey("ticket_types.id"), nullable=False),
    Column("price", Integer, nullable=False),
)

# Note: No ORM relationships – queries will join on ``type_id`` manually.

