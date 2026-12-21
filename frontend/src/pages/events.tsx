import Head from "next/head";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import ProtectedRoute from "../components/ProtectedRoute";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import styles from "../styles/Events.module.css";

interface TicketType {
  id: number;
  name: string;
  price: number;
}

interface EventPrice {
  type_id: number;
  type_name: string;
  price: number;
}

interface EventRecord {
  id: number;
  title: string;
  category: string;
  date: string;
  time: string;
  venue: string;
  city: string;
  image: string;
  description: string;
  is_closed: boolean;
  created_at: string;
  prices: EventPrice[];
}

const DEFAULT_TICKET_TYPES: TicketType[] = [
  { id: 1, name: "Regular", price: 1500 },
  { id: 2, name: "Premium", price: 2000 },
  { id: 3, name: "VIP", price: 3500 },
  { id: 4, name: "VVIP", price: 6000 },
];

export default function ManageEventsPage() {
  const { logout } = useAuth();
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [ticketTypes, setTicketTypes] = useState<TicketType[]>(DEFAULT_TICKET_TYPES);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventRecord | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Concert");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [venue, setVenue] = useState("");
  const [city, setCity] = useState("Colombo");
  const [image, setImage] = useState("/pic 1.png");
  const [description, setDescription] = useState("");
  const [priceMap, setPriceMap] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      setErrorMessage("");
      const [eventsRes, typesRes] = await Promise.all([
        api.get<EventRecord[]>("/events/?include_closed=true"),
        api.get<TicketType[]>("/ticket-types/").catch(() => ({ data: DEFAULT_TICKET_TYPES })),
      ]);
      setEvents(eventsRes.data);
      if (typesRes.data && typesRes.data.length > 0) {
        setTicketTypes(typesRes.data);
      }
    } catch (err: any) {
      setErrorMessage(err.response?.data?.detail || "Failed to load events.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const flashSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(""), 4000);
  };

  const openCreateModal = () => {
    setEditingEvent(null);
    setTitle("");
    setCategory("Concert");
    setDate("");
    setTime("");
    setVenue("");
    setCity("Colombo");
    setImage("/pic 1.png");
    setDescription("");
    const initialPrices: Record<number, string> = {};
    ticketTypes.forEach((tt) => {
      initialPrices[tt.id] = String(tt.price);
    });
    setPriceMap(initialPrices);
    setModalError("");
    setShowModal(true);
  };

  const openEditModal = (ev: EventRecord) => {
    setEditingEvent(ev);
    setTitle(ev.title);
    setCategory(ev.category);
    setDate(ev.date);
    setTime(ev.time);
    setVenue(ev.venue);
    setCity(ev.city);
    setImage(ev.image);
    setDescription(ev.description);
    const map: Record<number, string> = {};
    ticketTypes.forEach((tt) => {
      const existing = ev.prices.find((p) => p.type_id === tt.id);
      map[tt.id] = String(existing ? existing.price : tt.price);
    });
    setPriceMap(map);
    setModalError("");
    setShowModal(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setModalError("");

    const prices = ticketTypes.map((tt) => ({
      type_id: tt.id,
      price: Number(priceMap[tt.id]),
    }));

    if (prices.some((p) => !Number.isFinite(p.price) || p.price <= 0)) {
      setModalError("Please enter a valid positive price for every ticket type.");
      return;
    }

    const payload = {
      title: title.trim(),
      category: category.trim() || "Concert",
      date: date.trim(),
      time: time.trim(),
      venue: venue.trim(),
      city: city.trim() || "Colombo",
      image: image.trim() || "/pic 1.png",
      description: description.trim(),
      prices,
    };

    try {
      setSaving(true);
      if (editingEvent) {
        const res = await api.put<EventRecord>(`/events/${editingEvent.id}`, payload);
        setEvents((prev) => prev.map((item) => (item.id === res.data.id ? res.data : item)));
        flashSuccess(`Event "${res.data.title}" updated successfully.`);
      } else {
        const res = await api.post<EventRecord>("/events/", payload);
        setEvents((prev) => [res.data, ...prev]);
        flashSuccess(`Event "${res.data.title}" created successfully.`);
      }
      setShowModal(false);
    } catch (err: any) {
      setModalError(err.response?.data?.detail || "Failed to save event.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleClose = async (ev: EventRecord) => {
    const nextClosed = !ev.is_closed;
    try {
      const res = await api.patch<EventRecord>(`/events/${ev.id}/close?is_closed=${nextClosed}`);
      setEvents((prev) => prev.map((item) => (item.id === res.data.id ? res.data : item)));
      flashSuccess(
        nextClosed
          ? `Event "${ev.title}" has been closed.`
          : `Event "${ev.title}" has been reopened.`
      );
    } catch (err: any) {
      setErrorMessage(err.response?.data?.detail || "Failed to update event status.");
    }
  };

  return (
    <ProtectedRoute requiredRole="staff">
      <Head>
        <title>Manage Events - Ticket Management System</title>
      </Head>

      <div className={styles.container}>
        <nav className={styles.navbar}>
          <Link href="/" className={styles.brand}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo5.PNG" alt="Ticketz Logo" className={styles.brandLogo} />
            <span className={styles.brandTitle}>Ticketz Staff</span>
          </Link>

          <div className={styles.navActions}>
            <Link href="/" className={styles.navLink}>
              Home
            </Link>
            <Link href="/tickets" className={styles.navLink}>
              Manage Tickets
            </Link>
            <Link href="/book" className={styles.navLink}>
              Book Ticket
            </Link>
            <button onClick={logout} className={styles.logoutBtn}>
              Log out
            </button>
          </div>
        </nav>

        <main className={styles.inner}>
          <div className={styles.pageHeader}>
            <div>
              <h1 className={styles.pageTitle}>Event Management</h1>
              <p className={styles.pageSubtitle}>
                Create and edit events, set prices per ticket type, and close or reopen events
              </p>
            </div>
            <button onClick={openCreateModal} className={styles.createBtn}>
              + Create Event
            </button>
          </div>

          {errorMessage && (
            <div className={`${styles.alert} ${styles.alertError}`}>{errorMessage}</div>
          )}
          {successMessage && (
            <div className={`${styles.alert} ${styles.alertSuccess}`}>{successMessage}</div>
          )}

          {loading ? (
            <div className={styles.emptyState}>Loading events...</div>
          ) : events.length === 0 ? (
            <div className={styles.emptyState}>
              <p>No events created yet. Click &quot;+ Create Event&quot; to add your first event.</p>
            </div>
          ) : (
            <div className={styles.grid}>
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className={`${styles.card} ${ev.is_closed ? styles.cardClosed : ""}`}
                >
                  <div className={styles.cardBanner}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ev.image || "/pic 1.png"}
                      alt={ev.title}
                      className={styles.cardImg}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = "/pic 1.png";
                      }}
                    />
                    <div className={styles.badgeRow}>
                      <span className={styles.categoryBadge}>{ev.category}</span>
                      <span className={ev.is_closed ? styles.statusClosed : styles.statusOpen}>
                        {ev.is_closed ? "Closed" : "Open"}
                      </span>
                    </div>
                  </div>

                  <div className={styles.cardBody}>
                    <h2 className={styles.eventTitle}>{ev.title}</h2>
                    <div className={styles.meta}>
                      <span>📅 {ev.date} • {ev.time}</span>
                      <span>📍 {ev.venue}, {ev.city}</span>
                    </div>

                    <div className={styles.pricesGrid}>
                      {ev.prices.map((p) => (
                        <div key={p.type_id} className={styles.priceChip}>
                          <span>{p.type_name}</span>
                          <strong>LKR {Number(p.price).toLocaleString()}</strong>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className={styles.cardActions}>
                    <button onClick={() => openEditModal(ev)} className={styles.editBtn}>
                      Edit Event
                    </button>
                    <button
                      onClick={() => handleToggleClose(ev)}
                      className={ev.is_closed ? styles.reopenBtn : styles.closeBtn}
                    >
                      {ev.is_closed ? "Reopen" : "Close Event"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>

        {showModal && (
          <div className={styles.modalOverlay} onClick={() => setShowModal(false)}>
            <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
              <div className={styles.modalHeader}>
                <h2 className={styles.modalTitle}>
                  {editingEvent ? "Edit Event" : "Create New Event"}
                </h2>
                <button
                  type="button"
                  className={styles.modalCloseBtn}
                  onClick={() => setShowModal(false)}
                >
                  ✕
                </button>
              </div>

              {modalError && (
                <div className={`${styles.alert} ${styles.alertError}`}>{modalError}</div>
              )}

              <form onSubmit={handleSave}>
                <div className={styles.formGrid}>
                  <div className={styles.fullWidth}>
                    <label className={styles.label}>Event Title</label>
                    <input
                      className={styles.input}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                      placeholder="e.g. Colombo Music Carnival"
                    />
                  </div>
                  <div>
                    <label className={styles.label}>Category</label>
                    <input
                      className={styles.input}
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      required
                      placeholder="Concert, Sports, Theatre..."
                    />
                  </div>
                  <div>
                    <label className={styles.label}>City</label>
                    <input
                      className={styles.input}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className={styles.label}>Date</label>
                    <input
                      className={styles.input}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                      placeholder="e.g. Dec 28, 2026"
                    />
                  </div>
                  <div>
                    <label className={styles.label}>Time</label>
                    <input
                      className={styles.input}
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      required
                      placeholder="e.g. 6:00 PM - 11:00 PM"
                    />
                  </div>
                  <div className={styles.fullWidth}>
                    <label className={styles.label}>Venue</label>
                    <input
                      className={styles.input}
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                      required
                      placeholder="e.g. CR & FC Grounds"
                    />
                  </div>
                  <div className={styles.fullWidth}>
                    <label className={styles.label}>Banner Image Path / URL</label>
                    <input
                      className={styles.input}
                      value={image}
                      onChange={(e) => setImage(e.target.value)}
                      placeholder="/pic 1.png"
                    />
                  </div>
                  <div className={styles.fullWidth}>
                    <label className={styles.label}>Description</label>
                    <textarea
                      className={styles.textarea}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Short description of the event"
                    />
                  </div>
                </div>

                <div className={styles.pricesSectionTitle}>Ticket Prices (LKR)</div>
                <div className={styles.formGrid}>
                  {ticketTypes.map((tt) => (
                    <div key={tt.id}>
                      <label className={styles.label}>{tt.name}</label>
                      <input
                        type="number"
                        min="1"
                        className={styles.input}
                        value={priceMap[tt.id] ?? ""}
                        onChange={(e) =>
                          setPriceMap((prev) => ({ ...prev, [tt.id]: e.target.value }))
                        }
                        required
                      />
                    </div>
                  ))}
                </div>

                <div className={styles.modalActions}>
                  <button
                    type="button"
                    className={styles.cancelBtn}
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className={styles.createBtn}>
                    {saving ? "Saving..." : editingEvent ? "Save Changes" : "Create Event"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
