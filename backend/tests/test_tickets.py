import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

@pytest.fixture(scope="module")
def staff_token():
    """Obtain a JWT token for the staff user."""
    response = client.post("/auth/login", json={"username": "admin", "password": "adminpass"})
    assert response.status_code == 200
    return response.json()["access_token"]

@pytest.fixture(scope="module")
def customer_token():
    """Obtain a JWT token for the customer user."""
    response = client.post("/auth/login", json={"username": "customer1", "password": "customerpass"})
    assert response.status_code == 200
    return response.json()["access_token"]

@pytest.fixture(scope="module")
def staff_headers(staff_token):
    return {"Authorization": f"Bearer {staff_token}"}

@pytest.fixture(scope="module")
def customer_headers(customer_token):
    return {"Authorization": f"Bearer {customer_token}"}

@pytest.fixture(scope="module", autouse=True)
def setup_test_data(staff_headers):
    """Create a ticket that can be searched.
    The fixture runs once per test session using staff credentials.
    """
    payload = {
        "customer_name": "TestUser",
        "contact_number": "1234567890",
        "type_id": 1,
    }
    client.post("/tickets/", json=payload, headers=staff_headers)
    yield

# ==================== AUTHENTICATION TESTS ====================

def test_register_success():
    """Registering a new user should succeed and return customer token."""
    import time
    unique_username = f"newuser_{int(time.time() * 1000)}"
    unique_email = f"{unique_username}@example.com"
    response = client.post(
        "/auth/register",
        json={"username": unique_username, "email": unique_email, "password": "securepassword123"},
    )
    assert response.status_code == 201
    data = response.json()
    assert "access_token" in data
    assert data["username"] == unique_username
    assert data["email"] == unique_email
    assert data["role"] == "customer"


def test_register_duplicate_username():
    """Registering with an existing username should return 400 Bad Request."""
    response = client.post(
        "/auth/register",
        json={"username": "admin", "email": "duplicate_test@example.com", "password": "anotherpassword"},
    )
    assert response.status_code == 400
    assert "already registered" in response.json()["detail"].lower()


def test_login_success():
    """Valid credentials should return an access token."""
    response = client.post("/auth/login", json={"username": "admin", "password": "adminpass"})
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"

def test_login_invalid_password():
    """Invalid credentials should return 401 Unauthorized."""
    response = client.post("/auth/login", json={"username": "admin", "password": "wrongpassword"})
    assert response.status_code == 401
    assert response.json()["detail"] == "Incorrect username or password"

def test_unauthenticated_request_rejected():
    """Calling protected endpoints without token should return 401 Unauthorized."""
    response = client.get("/tickets/search")
    assert response.status_code == 401

# ==================== RBAC TESTS ====================

def test_customer_can_create_ticket(customer_headers):
    """Customers should be allowed to create tickets."""
    payload = {
        "customer_name": "CustomerOrder",
        "contact_number": "9876543210",
        "type_id": 1,
    }
    response = client.post("/tickets/", json=payload, headers=customer_headers)
    assert response.status_code == 201
    assert response.json()["customer_name"] == "CustomerOrder"

def test_customer_forbidden_from_staff_endpoints(customer_headers):
    """Customers should receive 403 Forbidden when calling staff-only endpoints."""
    # Attempt search
    response_search = client.get("/tickets/search", headers=customer_headers)
    assert response_search.status_code == 403

    # Attempt list tickets
    response_list = client.get("/tickets/", headers=customer_headers)
    assert response_list.status_code == 403

    # Attempt list ticket types
    response_types = client.get("/ticket-types/", headers=customer_headers)
    assert response_types.status_code == 403

def test_staff_can_search_tickets(staff_headers):
    """Staff members should be allowed to search tickets."""
    response = client.get("/tickets/search?name=testuser", headers=staff_headers)
    assert response.status_code == 200
    results = response.json()
    assert isinstance(results, list)
    assert any(ticket["customer_name"].lower() == "testuser" for ticket in results)

def test_staff_can_list_ticket_types(staff_headers):
    """Staff members should be allowed to list ticket types."""
    response = client.get("/ticket-types/", headers=staff_headers)
    assert response.status_code == 200
    assert len(response.json()) > 0


# ==================== EVENT MANAGEMENT TESTS ====================

def test_staff_event_lifecycle_and_closed_booking_rejected(staff_headers, customer_headers):
    """Staff can create, edit, and close an event; closed events reject bookings."""
    import time
    unique_title = f"Test Concert {int(time.time() * 1000)}"

    # Create event with custom prices
    create_resp = client.post(
        "/events/",
        json={
            "title": unique_title,
            "category": "Concert",
            "date": "Dec 30, 2026",
            "time": "7:00 PM - 11:00 PM",
            "venue": "Main Arena",
            "city": "Colombo",
            "image": "/pic 1.png",
            "description": "Integration test event",
            "prices": [
                {"type_id": 1, "price": 2500},
                {"type_id": 2, "price": 4000},
            ],
        },
        headers=staff_headers,
    )
    assert create_resp.status_code == 201
    event_data = create_resp.json()
    event_id = event_data["id"]
    assert event_data["title"] == unique_title
    assert event_data["is_closed"] is False

    # Customer cannot create an event
    forbidden_resp = client.post(
        "/events/",
        json={
            "title": f"Forbidden {unique_title}",
            "date": "Dec 31, 2026",
            "time": "8:00 PM",
            "venue": "Hall A",
        },
        headers=customer_headers,
    )
    assert forbidden_resp.status_code == 403

    # Update event
    update_resp = client.put(
        f"/events/{event_id}",
        json={
            "title": unique_title,
            "category": "Festival",
            "date": "Dec 30, 2026",
            "time": "6:30 PM - 11:30 PM",
            "venue": "Main Arena",
            "city": "Colombo",
            "image": "/pic 1.png",
            "description": "Updated description",
            "prices": [{"type_id": 1, "price": 3000}],
        },
        headers=staff_headers,
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["category"] == "Festival"

    # Close event
    close_resp = client.patch(f"/events/{event_id}/close?is_closed=true", headers=staff_headers)
    assert close_resp.status_code == 200
    assert close_resp.json()["is_closed"] is True

    # Booking a closed event must fail with 400
    book_resp = client.post(
        "/tickets/",
        json={
            "event_name": unique_title,
            "customer_name": "ClosedEventBuyer",
            "contact_number": "0771234567",
            "type_id": 1,
        },
        headers=customer_headers,
    )
    assert book_resp.status_code == 400
    assert "closed" in book_resp.json()["detail"].lower()
