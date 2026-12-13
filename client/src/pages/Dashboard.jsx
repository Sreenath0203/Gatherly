
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Ticket,
  Heart,
  UserRound,
  LogOut,
  ArrowLeft,
  MapPin,
  Clock,
  IndianRupee,
  Trash2,
  XCircle,
  RefreshCw,
} from "lucide-react";
import api from "../services/api";

// ---------------------------------------------------------------------------
// Per-ticket QR display
//
// The QR image is produced server-side. The Dashboard only ever receives and
// renders the protected endpoint's `qrCodeDataUrl`; it never sees, generates,
// or stores a raw ticket code. Data URLs are cached per ticket ID for the
// lifetime of the page so re-renders, tab switches, and refreshes do not
// repeatedly fetch the same QR image.
// ---------------------------------------------------------------------------
const qrImageCache = new Map();

const QR_STATE_MESSAGES = {
  QR_NOT_AVAILABLE: "QR code is not available for this ticket.",
  QR_ALREADY_USED: "This ticket has already been checked in.",
  BOOKING_CANCELLED: "This ticket belongs to a cancelled booking.",
  EVENT_CANCELLED: "This ticket belongs to a cancelled event.",
  TICKET_NOT_FOUND: "Ticket not found.",
};

function TicketQrImage({ ticket }) {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState(
    () => (ticket.isCheckedIn ? "" : qrImageCache.get(ticket._id) || "")
  );
  const [qrErrorCode, setQrErrorCode] = useState("");
  const [qrLoading, setQrLoading] = useState(() => !qrImageCache.has(ticket._id));

  // Evict any cached QR once this ticket has been checked in so a stale
  // image can never be shown again after the ticket list refreshes.

  useEffect(() => {
    if (ticket.isCheckedIn) {
      qrImageCache.delete(ticket._id);
    }
  }, [ticket._id, ticket.isCheckedIn]);

  const effectiveQrCodeDataUrl = ticket.isCheckedIn ? "" : qrCodeDataUrl;
  useEffect(() => {
    if (qrCodeDataUrl) return;

    let cancelled = false;

    api
      .get(`/tickets/${ticket._id}/qr`)
      .then((response) => {
        if (cancelled) return;
        const dataUrl = response.data?.qrCodeDataUrl || "";
        if (dataUrl) {
          qrImageCache.set(ticket._id, dataUrl);
          setQrCodeDataUrl(dataUrl);
          setQrErrorCode("");
        } else {
          setQrErrorCode("QR_NOT_AVAILABLE");
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const code = err.response?.data?.code || "";
        setQrErrorCode(QR_STATE_MESSAGES[code] ? code : "QR_UNAVAILABLE");
      })
      .finally(() => {
        if (!cancelled) setQrLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ticket._id, qrCodeDataUrl]);

  if (effectiveQrCodeDataUrl) {
    return (
      <div className="mt-4 flex flex-col items-center gap-2 rounded-xl bg-gray-50 p-4">
        <img src={effectiveQrCodeDataUrl} alt="Ticket QR code" className="h-44 w-44" />
        <p className="text-center text-xs text-gray-500">
          Show this QR code at the venue entrance. Keep it private — anyone
          with this image can use the ticket.
        </p>
      </div>
    );
  }

  if (qrErrorCode) {
    return (
      <div className="mt-4 rounded-xl bg-gray-50 p-4 text-center text-sm text-gray-500">
        <p className="font-semibold text-gray-700">QR code unavailable</p>
        <p className="mt-1">
          {QR_STATE_MESSAGES[qrErrorCode] ||
            "Unable to load this ticket's QR code. Please try Refresh."}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-xl bg-gray-50 p-4 text-center text-sm text-gray-500">
      {qrLoading ? "Loading QR code..." : "QR code unavailable"}
    </div>
  );
}

// Decide what (if anything) to show for a ticket's QR area.
// Returns null when a QR image should be rendered, otherwise a state panel.
function getTicketQrState(ticket) {
  if (ticket.isCheckedIn) {
    return {
      title: "Already checked in",
      message:
        "This ticket has already been used. Its QR code is no longer available.",
    };
  }

  if (ticket.booking?.status === "cancelled") {
    return {
      title: "Booking cancelled",
      message: "This ticket belongs to a cancelled booking.",
    };
  }

  if (ticket.event?.status === "cancelled") {
    return {
      title: "Event cancelled",
      message: "This ticket belongs to a cancelled event.",
    };
  }

  if (ticket.hasQrCredential === false) {
    return {
      title: "QR code unavailable",
      message: "QR code is not available for this ticket.",
    };
  }

  if (ticket.booking && ticket.booking.status !== "confirmed") {
    return {
      title: "Ticket not confirmed",
      message:
        "Your QR code will appear here after your booking is confirmed.",
    };
  }

  return null;
}

function Dashboard() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("bookings");
  const [user, setUser] = useState(null);

  const [bookings, setBookings] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [tickets, setTickets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [processingId, setProcessingId] = useState("");

  useEffect(() => {
    try {
      const storedUser = JSON.parse(
        localStorage.getItem("gatherly_user")
      );
      setUser(storedUser);
    } catch {
      setUser(null);
    }

    if (!localStorage.getItem("gatherly_token")) {
      navigate("/login");
      return;
    }

    fetchDashboardData();
  }, [navigate]);

  // Clear cached QR images if the signed-in account changes.
  useEffect(() => {
    if (!user) return;
    let storedUserId;
    try {
      storedUserId = JSON.parse(localStorage.getItem("gatherly_user"))?._id || null;
    } catch {
      storedUserId = null;
    }
    if (storedUserId && user._id !== storedUserId) {
      qrImageCache.clear();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError("");

    try {
      const [bookingResponse, wishlistResponse, ticketResponse] =
        await Promise.all([
          api.get("/bookings/my-bookings"),
          api.get("/wishlist"),
          api.get("/tickets/my-tickets"),
        ]);

      setBookings(bookingResponse.data.bookings || []);
      setWishlist(wishlistResponse.data.events || []);
      setTickets(ticketResponse.data.tickets || []);
    } catch (err) {
      console.error("Dashboard loading error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load dashboard information. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    // Clear cached QR images so the next account never inherits them.
    qrImageCache.clear();
    localStorage.removeItem("gatherly_token");
    localStorage.removeItem("gatherly_user");
    navigate("/");
  };

  const handleCancelBooking = async (bookingId) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    setProcessingId(bookingId);
    setActionMessage("");

    try {
      await api.patch(`/bookings/${bookingId}/cancel`);

      setActionMessage("Booking cancelled successfully.");
      await fetchDashboardData();
    } catch (err) {
      setActionMessage(
        err.response?.data?.message || "Unable to cancel booking."
      );
    } finally {
      setProcessingId("");
    }
  };

  const handleRemoveWishlist = async (eventId) => {
    setProcessingId(eventId);
    setActionMessage("");

    try {
      await api.delete(`/wishlist/${eventId}`);

      setWishlist((previous) =>
        previous.filter((event) => event._id !== eventId)
      );

      setActionMessage("Event removed from your wishlist.");
    } catch (err) {
      setActionMessage(
        err.response?.data?.message || "Unable to remove event."
      );
    } finally {
      setProcessingId("");
    }
  };

  const tabs = [
    { id: "bookings", label: "My Bookings", icon: CalendarDays },
    { id: "wishlist", label: "Wishlist", icon: Heart },
    { id: "tickets", label: "My Tickets", icon: Ticket },
    { id: "profile", label: "My Profile", icon: UserRound },
  ];

  const formatDate = (date) => {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const statusColor = (status) => {
    switch (status?.toLowerCase()) {
      case "confirmed":
      case "paid":
        return "bg-emerald-50 text-emerald-700";
      case "pending":
        return "bg-amber-50 text-amber-700";
      case "cancelled":
      case "failed":
        return "bg-red-50 text-red-600";
      default:
        return "bg-gray-100 text-gray-600";
    }
  };

  const StatCard = ({ icon: Icon, label, value }) => (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
        <Icon size={22} />
      </div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="mt-1 text-sm text-gray-500">{label}</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#17221c]">
      {/* Header */}
      <header className="border-b border-gray-100 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-10">
          <Link to="/" className="text-3xl font-bold tracking-tight">
            Gatherly<span className="text-emerald-600">.</span>
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm font-semibold text-gray-600 sm:block">
              {user?.name || "User"}
            </span>

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-full border border-gray-200 px-4 py-2 text-sm font-semibold transition hover:border-red-400 hover:text-red-600"
            >
              <LogOut size={16} />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-10 md:px-10">
        {/* Welcome */}
        <div className="mb-9">
          <Link
            to="/"
            className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-emerald-700"
          >
            <ArrowLeft size={16} />
            Back to Home
          </Link>

          <p className="text-sm font-bold tracking-widest text-emerald-700">
            YOUR GATHERLY SPACE
          </p>

          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
            Welcome back, {user?.name || "User"}!
          </h1>

          <p className="mt-3 text-gray-500">
            Manage your bookings, tickets and saved experiences.
          </p>
        </div>

        {/* Statistics */}
        <div className="mb-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={CalendarDays}
            label="Total Bookings"
            value={bookings.length}
          />

          <StatCard
            icon={Heart}
            label="Saved Events"
            value={wishlist.length}
          />

          <StatCard
            icon={Ticket}
            label="Total Tickets"
            value={tickets.length}
          />

          <StatCard
            icon={Clock}
            label="Pending Bookings"
            value={bookings.filter((b) => b.status === "pending").length}
          />
        </div>

        {/* Dashboard Layout */}
        <div className="grid items-start gap-6 lg:grid-cols-[240px_1fr]">

          {/* Sidebar */}
          <aside className="rounded-2xl border border-gray-100 bg-white p-3 shadow-sm">
            <p className="px-3 py-3 text-xs font-bold tracking-widest text-gray-400">
              ACCOUNT MENU
            </p>

            <div className="space-y-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;

                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setActionMessage("");
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${
                      activeTab === tab.id
                        ? "bg-emerald-50 text-emerald-800"
                        : "text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    <Icon size={19} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Main Content */}
          <section className="min-h-[480px] rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-7">

            <div className="mb-6 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">
                  {tabs.find((tab) => tab.id === activeTab)?.label}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Manage your Gatherly activity.
                </p>
              </div>

              <button
                onClick={fetchDashboardData}
                disabled={loading}
                className="rounded-lg border border-gray-200 p-2 text-gray-500 transition hover:bg-gray-50"
                title="Refresh dashboard"
              >
                <RefreshCw
                  size={18}
                  className={loading ? "animate-spin" : ""}
                />
              </button>
            </div>

            {actionMessage && (
              <div className="mb-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">
                {actionMessage}
              </div>
            )}

            {loading ? (
              <div className="py-20 text-center text-gray-500">
                Loading your dashboard...
              </div>
            ) : error ? (
              <div className="rounded-xl bg-red-50 p-5 text-center text-red-600">
                {error}
                <button
                  onClick={fetchDashboardData}
                  className="mt-3 block w-full font-semibold underline"
                >
                  Try again
                </button>
              </div>
            ) : (
              <>
                {/* BOOKINGS */}
                {activeTab === "bookings" && (
                  <div className="space-y-4">
                    {bookings.length === 0 ? (
                      <div className="py-16 text-center">
                        <CalendarDays
                          size={45}
                          className="mx-auto mb-4 text-gray-300"
                        />
                        <h3 className="text-lg font-bold">
                          No bookings yet
                        </h3>
                        <p className="mt-2 text-sm text-gray-500">
                          Explore events and make your first booking.
                        </p>
                        <Link
                          to="/"
                          className="mt-5 inline-block rounded-full bg-emerald-700 px-6 py-3 text-sm font-semibold text-white"
                        >
                          Explore Events
                        </Link>
                      </div>
                    ) : (
                      bookings.map((booking) => (
                        <div
                          key={booking._id}
                          className="rounded-2xl border border-gray-100 p-5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h3 className="text-lg font-bold">
                                {booking.event?.title || "Event unavailable"}
                              </h3>
                              <p className="mt-1 text-xs text-gray-400">
                                Ref: {booking.bookingReference}
                              </p>
                            </div>

                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusColor(
                                booking.status
                              )}`}
                            >
                              {booking.status}
                            </span>
                          </div>

                          <div className="mt-5 grid gap-3 text-sm text-gray-600 sm:grid-cols-2">
                            <p className="flex items-center gap-2">
                              <CalendarDays size={16} />
                              {formatDate(booking.event?.date)}
                            </p>

                            <p className="flex items-center gap-2">
                              <MapPin size={16} />
                              {booking.event?.venue?.city || "Location unavailable"}
                            </p>

                            <p className="flex items-center gap-2">
                              <Ticket size={16} />
                              {booking.quantity} ticket(s)
                            </p>

                            <p className="flex items-center gap-2">
                              <IndianRupee size={16} />
                              ₹{booking.totalAmount}
                            </p>
                          </div>

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusColor(
                                booking.paymentStatus
                              )}`}
                            >
                              Payment: {booking.paymentStatus}
                            </span>

                            {["pending", "confirmed"].includes(
                              booking.status
                            ) && (
                              <button
                                disabled={processingId === booking._id}
                                onClick={() =>
                                  handleCancelBooking(booking._id)
                                }
                                className="flex items-center gap-2 text-sm font-semibold text-red-600 hover:text-red-800 disabled:opacity-50"
                              >
                                <XCircle size={16} />
                                {processingId === booking._id
                                  ? "Cancelling..."
                                  : "Cancel Booking"}
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* WISHLIST */}
                {activeTab === "wishlist" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {wishlist.length === 0 ? (
                      <div className="col-span-full py-16 text-center">
                        <Heart
                          size={45}
                          className="mx-auto mb-4 text-gray-300"
                        />
                        <h3 className="text-lg font-bold">
                          Your wishlist is empty
                        </h3>
                        <p className="mt-2 text-sm text-gray-500">
                          Save events that interest you.
                        </p>
                        <Link
                          to="/"
                          className="mt-5 inline-block rounded-full bg-emerald-700 px-6 py-3 text-sm font-semibold text-white"
                        >
                          Discover Events
                        </Link>
                      </div>
                    ) : (
                      wishlist.map((event) => (
                        <div
                          key={event._id}
                          className="overflow-hidden rounded-2xl border border-gray-100"
                        >
                          {event.banner ? (
                            <img
                              src={event.banner}
                              alt={event.title}
                              className="h-40 w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-40 items-center justify-center bg-emerald-50">
                              <Ticket
                                size={40}
                                className="text-emerald-700"
                              />
                            </div>
                          )}

                          <div className="p-4">
                            <span className="text-xs font-semibold text-emerald-700">
                              {event.category}
                            </span>

                            <h3 className="mt-2 font-bold">
                              {event.title}
                            </h3>

                            <p className="mt-2 text-sm text-gray-500">
                              {event.venue?.city}
                            </p>

                            <div className="mt-4 flex items-center justify-between">
                              <span className="font-bold text-emerald-700">
                                ₹{event.ticketPrice}
                              </span>

                              <button
                                disabled={processingId === event._id}
                                onClick={() =>
                                  handleRemoveWishlist(event._id)
                                }
                                className="flex items-center gap-1 text-sm font-semibold text-red-600 disabled:opacity-50"
                              >
                                <Trash2 size={15} />
                                Remove
                              </button>
                            </div>

                            <Link
                              to={`/events/${event._id}`}
                              className="mt-4 block rounded-lg bg-emerald-700 py-2.5 text-center text-sm font-semibold text-white hover:bg-emerald-800"
                            >
                              View Event
                            </Link>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* TICKETS */}
                {activeTab === "tickets" && (
                  <div className="space-y-4">
                    {tickets.length === 0 ? (
                      <div className="py-16 text-center">
                        <Ticket
                          size={45}
                          className="mx-auto mb-4 text-gray-300"
                        />
                        <h3 className="text-lg font-bold">
                          No tickets available
                        </h3>
                        <p className="mt-2 text-sm text-gray-500">
                          Your issued tickets will appear here after booking
                          confirmation.
                        </p>
                      </div>
                    ) : (
                      tickets.map((ticket) => (
                        <div
                          key={ticket._id}
                          className="rounded-2xl border border-gray-100 p-5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h3 className="text-lg font-bold">
                                {ticket.event?.title || "Event unavailable"}
                              </h3>
                              <p className="mt-1 text-sm text-gray-500">
                                {formatDate(ticket.event?.date)}
                              </p>
                            </div>

                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                ticket.isCheckedIn
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {ticket.isCheckedIn
                                ? "Checked In"
                                : "Not Checked In"}
                            </span>
                          </div>

                          <div className="mt-4 space-y-2 text-sm text-gray-600">
                            <p>
                              Booking reference:{" "}
                              {ticket.booking?.bookingReference || "Unavailable"}
                            </p>
                            <p>
                              Booking status:{" "}
                              {ticket.booking?.status || "Unavailable"}
                            </p>
                            <p>
                              Venue:{" "}
                              {ticket.event?.venue?.name || "Unavailable"}
                            </p>
                          </div>

                          <div className="mt-4 border-t border-gray-100 pt-3 text-xs text-gray-400">
                            Ticket ID: {ticket._id}
                          </div>

                          {(() => {
                            const qrState = getTicketQrState(ticket);
                            if (qrState) {
                              return (
                                <div className="mt-4 rounded-xl bg-gray-50 p-4 text-center text-sm text-gray-500">
                                  <p className="font-semibold text-gray-700">
                                    {qrState.title}
                                  </p>
                                  <p className="mt-1">{qrState.message}</p>
                                </div>
                              );
                            }
                            return <TicketQrImage ticket={ticket} />;
                          })()}

                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* PROFILE */}
                {activeTab === "profile" && (
                  <div className="max-w-lg">
                    <div className="mb-7 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                      <UserRound size={38} />
                    </div>

                    <div className="space-y-5">
                      <div>
                        <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                          Full Name
                        </label>
                        <p className="mt-2 font-semibold">
                          {user?.name || "Not available"}
                        </p>
                      </div>

                      <div>
                        <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                          Email Address
                        </label>
                        <p className="mt-2 font-semibold">
                          {user?.email || "Not available"}
                        </p>
                      </div>

                      <div>
                        <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                          Account Role
                        </label>
                        <p className="mt-2 font-semibold capitalize">
                          {user?.role || "User"}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default Dashboard;
