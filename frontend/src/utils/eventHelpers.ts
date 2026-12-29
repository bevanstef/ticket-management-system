import { SAMPLE_EVENTS, EventItem } from "../pages/index";

export interface ApiEventPrice {
  type_id: number;
  type_name: string;
  price: number;
}

export interface ApiEvent {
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
  prices?: ApiEventPrice[];
}

export function mapApiEventToEventItem(ev: ApiEvent): EventItem {
  const tiers =
    ev.prices && ev.prices.length > 0
      ? ev.prices.map((p) => ({
          id: p.type_id,
          name: p.type_name,
          price: p.price,
        }))
      : [
          { id: 1, name: "Regular", price: 1500 },
          { id: 2, name: "Premium", price: 2000 },
          { id: 3, name: "VIP", price: 3500 },
          { id: 4, name: "VVIP", price: 6000 },
        ];

  return {
    id: `db-${ev.id}`,
    title: ev.title,
    category: (ev.category || "Concert") as EventItem["category"],
    date: ev.date,
    time: ev.time,
    venue: ev.venue,
    city: ev.city,
    emoji: "🎟️",
    image: ev.image || "/pic 1.png",
    bannerGradient: "linear-gradient(135deg, #0284c7, #38bdf8)",
    description: ev.description || "Official event pass for live entertainment & exhibitions.",
    fullDetails: ev.description || "Present this pass at the gate for fast-track entry.",
    tiers,
  };
}

export function getEventDetails(eventName?: string, dbEvents: ApiEvent[] = []): EventItem {
  if (!eventName) {
    return SAMPLE_EVENTS[0];
  }

  const normalized = eventName.toLowerCase().trim();

  // 1. Check live events created in the database first
  if (dbEvents.length > 0) {
    const dbMatch = dbEvents.find(
      (e) =>
        e.title.toLowerCase().trim() === normalized ||
        normalized.includes(e.title.toLowerCase().trim()) ||
        e.title.toLowerCase().trim().includes(normalized)
    );
    if (dbMatch) {
      return mapApiEventToEventItem(dbMatch);
    }
  }

  // 2. Fall back to static SAMPLE_EVENTS
  const found = SAMPLE_EVENTS.find(
    (e) =>
      e.title.toLowerCase().trim() === normalized ||
      normalized.includes(e.title.toLowerCase().trim()) ||
      e.title.toLowerCase().trim().includes(normalized)
  );

  return (
    found || {
      id: "general-event",
      title: eventName,
      category: "Concert",
      date: "Upcoming Event",
      time: "TBA",
      venue: "Main Arena",
      city: "Colombo",
      emoji: "🎟️",
      image: "/pic 1.png",
      bannerGradient: "linear-gradient(135deg, #0284c7, #38bdf8)",
      description: "Official event pass for live entertainment & exhibitions.",
      fullDetails: "Present this pass at the gate for fast-track entry.",
      tiers: [],
    }
  );
}
