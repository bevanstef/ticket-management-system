import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from .database import engine, Base
from . import models
from sqlalchemy import text

# Ensure all database tables exist on startup
Base.metadata.create_all(bind=engine)

# Safely add is_used and scanned_at columns if not already present in existing databases
with engine.connect() as conn:
    conn.execute(text("ALTER TABLE tickets ADD COLUMN IF NOT EXISTS is_used INTEGER DEFAULT 0 NOT NULL;"))
    conn.execute(text("ALTER TABLE tickets ADD COLUMN IF NOT EXISTS scanned_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NULL;"))
    conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(150) UNIQUE;"))
    conn.commit()

app = FastAPI(title="Ticket Management API", version="1.0.0")

# Import routers
from .routers import tickets, ticket_types, auth, events

# Include routers
app.include_router(ticket_types.router)
app.include_router(tickets.router)
app.include_router(auth.router)
app.include_router(events.router)

# CORS setup for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"message": "Welcome to Ticket Management API"}

@app.get("/health")
def health_check():
    return {"status": "ok"}

