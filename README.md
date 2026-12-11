# Ticket Management System (TMS)

A full-stack Event & Ticket Management System (**Ticketz Sri Lanka**) built with **FastAPI**, **PostgreSQL**, and **Next.js**.

---

## Architecture Overview

- **Backend**: FastAPI with SQLAlchemy Core (functional CRUD approach), Pydantic v2 schemas, HMAC-SHA256 QR signatures, and Gmail SMTP email dispatch.
- **Database**: PostgreSQL 16 with custom initialization scripts, startup auto-migrations, and timezone support (`Asia/Kolkata`).
- **Authentication & RBAC**: JWT Bearer tokens with bcrypt password hashing, Role-Based Access Control (`staff` vs. `customer`), dual username/email login for customers, and 6-digit email OTP password reset.
- **Digital Tickets & QR Verification**: Scannable QR codes with cryptographic signatures and two-step gate staff check-in.
- **Containerization & CI/CD**: Docker Compose orchestrating database, backend, and frontend, plus GitHub Actions CI (`.github/workflows/ci.yml`).

---

## Getting Started

### 1. Prerequisites
- [Docker](https://www.docker.com/) & Docker Compose
- Node.js 20+ (for local frontend dev, optional)
- Python 3.12 (for local backend dev, optional)

### 2. Environment Configuration
Create a `.env` file in the project root:
```env
JWT_SECRET=your-secure-random-secret-key

# Gmail SMTP (for Forgot Password 6-digit OTP emails)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your_gmail@gmail.com
SMTP_PASSWORD=your_16_char_google_app_password
SMTP_FROM=your_gmail@gmail.com
```

### 3. Build & Run with Docker Compose
```powershell
# Build and start all services in the background
docker compose up -d --build
```

The services will be available at:
- **Backend API**: http://localhost:8000
- **Interactive API Docs (Swagger UI)**: http://localhost:8000/docs
- **Frontend App**: http://localhost:3000

---

## Authentication & Role-Based Access Control (RBAC)

- **Customers** can register with a `username`, `email`, and `password`, and log in using either their **username or email**.
- **Staff** must log in strictly using their **username**.
- **Forgot Password**: Clicking **Forgot password?** on `/login` uses the entered username/email to send a **6-digit OTP** to the account's registered email via Gmail SMTP, displays a masked email hint (e.g., `************2025@gmail.com`), and includes a **15-second resend countdown**.

### Seeded Users
| Username | Password | Role | Permissions |
|---|---|---|---|
| `admin` | `adminpass` | `staff` | Full CRUD on tickets, ticket types, search, and QR gate check-in |
| `customer1` | `customerpass` | `customer` | Can book tickets, view own bookings, and view digital QR passes |

### Role Permissions Matrix
| Endpoint | Method | Role Allowed | Description |
|---|---|---|---|
| `/auth/login` | POST | Public | Authenticate (username or email for customers; username only for staff) |
| `/auth/register` | POST | Public | Register a new customer account (requires `username`, `email`, `password`) |
| `/auth/forgot-password` | POST | Public | Send 6-digit OTP to registered email |
| `/auth/reset-password` | POST | Public | Verify 6-digit OTP and update password |
| `/tickets/` | POST | `customer`, `staff` | Book/create a new ticket |
| `/tickets/my-tickets` | GET | `customer` | Retrieve tickets booked by the logged-in customer |
| `/tickets/digital/{id}` | GET | Public | Verify QR signature (`?sig=...`) and return digital ticket pass details |
| `/tickets/{id}/check-in` | POST | `staff` only | Two-step gate admission: mark ticket as used and record `scanned_at` |
| `/tickets/` | GET | `staff` only | List tickets (with pagination) |
| `/tickets/{id}` | GET | `staff` only | Retrieve a specific ticket |
| `/tickets/search` | GET | `staff` only | Search tickets by ID, name, contact, or event |
| `/tickets/{id}` | PUT | `staff` only | Update ticket details |
| `/tickets/{id}` | DELETE | `staff` only | Delete a ticket |
| `/ticket-types/` | GET | `staff` only | List ticket types and prices |

---

## Digital Ticket & QR Code Verification

1. **QR Generation (`/my-bookings`)**: Each booked ticket card has a **View Digital Ticket** button that opens a modal with a scannable QR code (`qrcode.react`) encoding `${baseUrl}/digital-ticket/${id}?sig=${qr_token}` (using `/api/network-ip` for local Wi-Fi mobile scanning).
2. **Cryptographic Integrity**: The `sig` parameter is an HMAC-SHA256 signature generated from `JWT_SECRET` so ticket URLs cannot be forged.
3. **View-Only Pass & Staff Check-In (`/digital-ticket/[id]`)**:
   - **Customers / Guests** see a clean, view-only event pass (and a friendly *"Ticket Admitted"* banner once checked in).
   - **Logged-in Staff** see **Gate Staff Controls** with an **Admit Attendee / Check In** button to confirm entry and prevent duplicate use.

---

## Running Automated Tests & CI/CD

### Local Tests
```powershell
docker compose exec backend pytest
```

### GitHub Actions CI
The repository includes `.github/workflows/ci.yml`, which automatically runs on pushes and pull requests to `master`/`main`:
- **Backend**: Installs Python 3.12 dependencies and runs `pytest`.
- **Frontend**: Installs Node.js 20 dependencies and runs `npm run build`.
- **Docker**: Verifies `docker compose build`.
