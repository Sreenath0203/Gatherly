
import { useEffect, useMemo, useState } from "react";
import { Navigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Plus,
  Pencil,
  Trash2,
  X,
  Save,
  Ticket,
  Users,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  CreditCard,
  Filter,
  ScanLine,
} from "lucide-react";
import api from "../services/api";
import AdminQrScanner from "../components/AdminQrScanner";

const initialForm = {
  title: "",
  description: "",
  category: "Technology",
  date: "",
  venueName: "",
  venueAddress: "",
  city: "",
  ticketPrice: "",
  totalSeats: "",
  banner: "",
  status: "upcoming",
};

function AdminDashboard() {
  const token = localStorage.getItem("gatherly_token");

  let currentUser = null;

  try {
    currentUser = JSON.parse(localStorage.getItem("gatherly_user"));
  } catch {
    currentUser = null;
  }

  const isAdmin = currentUser?.role === "admin";

  const [activeTab, setActiveTab] = useState("events");

  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);

  const [loading, setLoading] = useState(true);
  const [bookingsLoading, setBookingsLoading] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [bookingStatusFilter, setBookingStatusFilter] = useState("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");
  const [confirmingId, setConfirmingId] = useState(null);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/events");
      setEvents(response.data.events || []);
    } catch (err) {
      console.error("Admin events error:", err);
      setError(
        err.response?.data?.message || "Unable to load events."
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchBookings = async () => {
    try {
      setBookingsLoading(true);

      const response = await api.get("/bookings/admin/all");
      setBookings(response.data.bookings || []);
    } catch (err) {
      console.error("Admin bookings error:", err);
      setError(
        err.response?.data?.message || "Unable to load bookings."
      );
    } finally {
      setBookingsLoading(false);
    }
  };

  useEffect(() => {
    if (token && isAdmin) {
      fetchEvents();
      fetchBookings();
    }
  }, []);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  const upcomingEvents = events.filter(
    (event) => event.status === "upcoming"
  );

  const totalAvailableSeats = events.reduce(
    (total, event) => total + Number(event.availableSeats || 0),
    0
  );

  const confirmedBookings = bookings.filter(
    (booking) => booking.status === "confirmed"
  );

  const pendingPayments = bookings.filter(
    (booking) =>
      booking.status === "pending" &&
      booking.paymentStatus === "pending"
  );

  const filteredBookings = bookings.filter((booking) => {
    const search = searchTerm.toLowerCase();

    const customerName = booking.user?.name || "";
    const customerEmail = booking.user?.email || "";
    const bookingReference = booking.bookingReference || "";
    const eventTitle = booking.event?.title || "";

    const matchesSearch = [
      customerName,
      customerEmail,
      bookingReference,
      eventTitle,
    ].some((value) => value.toLowerCase().includes(search));

    const matchesBookingStatus =
      bookingStatusFilter === "all" ||
      booking.status === bookingStatusFilter;

    const matchesPaymentStatus =
      paymentStatusFilter === "all" ||
      booking.paymentStatus === paymentStatusFilter;

    return (
      matchesSearch &&
      matchesBookingStatus &&
      matchesPaymentStatus
    );
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const openCreateForm = () => {
    setEditingId(null);
    setForm(initialForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const openEditForm = (event) => {
    const localDate = new Date(event.date);
    localDate.setMinutes(
      localDate.getMinutes() - localDate.getTimezoneOffset()
    );

    setEditingId(event._id);

    setForm({
      title: event.title || "",
      description: event.description || "",
      category: event.category || "Technology",
      date: localDate.toISOString().slice(0, 16),
      venueName: event.venue?.name || "",
      venueAddress: event.venue?.address || "",
      city: event.venue?.city || "",
      ticketPrice: String(event.ticketPrice ?? ""),
      totalSeats: String(event.totalSeats ?? ""),
      banner: event.banner || "",
      status: event.status || "upcoming",
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(initialForm);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      date: new Date(form.date).toISOString(),
      venue: {
        name: form.venueName.trim(),
        address: form.venueAddress.trim(),
        city: form.city.trim(),
      },
      ticketPrice: Number(form.ticketPrice),
      totalSeats: Number(form.totalSeats),
      banner: form.banner.trim(),
      status: form.status,
    };

    try {
      if (editingId) {
        await api.put(`/events/${editingId}`, payload);
        setSuccess("Event updated successfully.");
      } else {
        await api.post("/events", payload);
        setSuccess("Event created successfully.");
      }

      closeForm();
      await fetchEvents();
    } catch (err) {
      console.error("Event save error:", err);
      setError(
        err.response?.data?.message || "Unable to save the event."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (eventId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this event?"
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await api.delete(`/events/${eventId}`);

      setEvents((previous) =>
        previous.filter((event) => event._id !== eventId)
      );

      setSuccess("Event deleted successfully.");
    } catch (err) {
      console.error("Event delete error:", err);
      setError(
        err.response?.data?.message || "Unable to delete the event."
      );
    }
  };

  const handleConfirmPayment = async (booking) => {
    const confirmed = window.confirm(
      `Confirm that payment for booking ${booking.bookingReference} has been received and verified?`
    );

    if (!confirmed) return;

    try {
      setConfirmingId(booking._id);
      setError("");
      setSuccess("");

      const response = await api.patch(
        `/payments/${booking._id}/confirm`
      );

      setSuccess(
        `Payment confirmed successfully. ${
          response.data.ticketCount || 0
        } ticket(s) generated for booking ${booking.bookingReference}.`
      );

      await fetchBookings();
      await fetchEvents();
    } catch (err) {
      console.error("Payment confirmation error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to confirm payment. Please check the booking status."
      );
    } finally {
      setConfirmingId(null);
    }
  };

  const formatDate = (date) => {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const formatAmount = (amount) =>
    `₹${Number(amount || 0).toLocaleString("en-IN")}`;

  const statusClass = (status) => {
    if (status === "confirmed" || status === "paid") {
      return "bg-emerald-50 text-emerald-700";
    }

    if (status === "pending") {
      return "bg-amber-50 text-amber-700";
    }

    if (status === "cancelled" || status === "failed") {
      return "bg-red-50 text-red-600";
    }

    return "bg-gray-100 text-gray-600";
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#17221c]">
      {/* Navigation */}
      <nav className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-10">
          <Link to="/" className="text-3xl font-bold">
            Gatherly<span className="text-emerald-600">.</span>
          </Link>

          <div className="flex items-center gap-4">
            <span className="hidden text-sm font-semibold text-emerald-700 sm:block">
              Admin Panel
            </span>

            <Link
              to="/"
              className="flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-emerald-700"
            >
              <ArrowLeft size={17} />
              Home
            </Link>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl px-5 py-10 md:px-10">
        {/* Header */}
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-bold tracking-widest text-emerald-700">
              GATHERLY MANAGEMENT
            </p>

            <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
              Admin Dashboard
            </h1>

            <p className="mt-2 text-gray-500">
              Manage events, bookings and payment confirmations.
            </p>
          </div>

          {activeTab === "events" && (
            <button
              onClick={openCreateForm}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 font-semibold text-white transition hover:bg-emerald-800"
            >
              <Plus size={19} />
              Create Event
            </button>
          )}
        </div>

        {/* Messages */}
        {error && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {success}
          </div>
        )}

        {/* Statistics */}
        <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="font-medium text-gray-500">Total Events</p>
              <CalendarDays className="text-emerald-700" />
            </div>
            <h2 className="mt-4 text-3xl font-bold">
              {loading ? "..." : events.length}
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              Events in Gatherly
            </p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="font-medium text-gray-500">Upcoming Events</p>
              <Ticket className="text-emerald-700" />
            </div>
            <h2 className="mt-4 text-3xl font-bold">
              {loading ? "..." : upcomingEvents.length}
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              Currently marked upcoming
            </p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="font-medium text-gray-500">Total Bookings</p>
              <Users className="text-emerald-700" />
            </div>
            <h2 className="mt-4 text-3xl font-bold">
              {bookingsLoading ? "..." : bookings.length}
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              Customer reservations
            </p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="font-medium text-gray-500">Pending Payments</p>
              <Clock className="text-amber-600" />
            </div>
            <h2 className="mt-4 text-3xl font-bold">
              {bookingsLoading ? "..." : pendingPayments.length}
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              Awaiting admin verification
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-10 flex gap-3 border-b border-gray-200">
          <button
            onClick={() => {
              setActiveTab("events");
              setError("");
              setSuccess("");
            }}
            className={`border-b-2 px-5 py-3 font-semibold ${
              activeTab === "events"
                ? "border-emerald-700 text-emerald-700"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <span className="flex items-center gap-2">
              <CalendarDays size={18} />
              Events
            </span>
          </button>

          <button
            onClick={() => {
              setActiveTab("bookings");
              setError("");
              setSuccess("");
              fetchBookings();
            }}
            className={`border-b-2 px-5 py-3 font-semibold ${
              activeTab === "bookings"
                ? "border-emerald-700 text-emerald-700"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <span className="flex items-center gap-2">
              <Ticket size={18} />
              Bookings
            </span>
          </button>

          <button
            onClick={() => {
              setActiveTab("scanner");
              setError("");
              setSuccess("");
            }}
            className={`border-b-2 px-5 py-3 font-semibold ${
              activeTab === "scanner"
                ? "border-emerald-700 text-emerald-700"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <span className="flex items-center gap-2">
              <ScanLine size={18} />
              Ticket Scanner
            </span>
          </button>

        </div>

        {/* EVENT TAB */}
        {activeTab === "events" && (
          <>
            {/* Event Form */}
            {showForm && (
              <section className="mt-10 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
                <div className="mb-7 flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold">
                      {editingId ? "Edit Event" : "Create New Event"}
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      Enter the event information below.
                    </p>
                  </div>

                  <button
                    onClick={closeForm}
                    type="button"
                    className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                    aria-label="Close event form"
                  >
                    <X size={22} />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-semibold">
                        Event Title
                      </label>
                      <input
                        name="title"
                        value={form.title}
                        onChange={handleInputChange}
                        required
                        className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600"
                        placeholder="Enter event title"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-semibold">
                        Description
                      </label>
                      <textarea
                        name="description"
                        value={form.description}
                        onChange={handleInputChange}
                        required
                        rows={4}
                        className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600"
                        placeholder="Describe your event"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Category
                      </label>
                      <select
                        name="category"
                        value={form.category}
                        onChange={handleInputChange}
                        className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none focus:border-emerald-600"
                      >
                        {[
                          "Technology",
                          "Music",
                          "Business",
                          "Sports",
                          "Education",
                          "Arts",
                          "Other",
                        ].map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Event Date and Time
                      </label>
                      <input
                        type="datetime-local"
                        name="date"
                        value={form.date}
                        onChange={handleInputChange}
                        required
                        className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Venue Name
                      </label>
                      <input
                        name="venueName"
                        value={form.venueName}
                        onChange={handleInputChange}
                        required
                        className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600"
                        placeholder="Venue name"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Venue Address
                      </label>
                      <input
                        name="venueAddress"
                        value={form.venueAddress}
                        onChange={handleInputChange}
                        required
                        className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600"
                        placeholder="Street or area"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        City
                      </label>
                      <input
                        name="city"
                        value={form.city}
                        onChange={handleInputChange}
                        required
                        className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600"
                        placeholder="City"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Ticket Price (₹)
                      </label>
                      <input
                        type="number"
                        name="ticketPrice"
                        value={form.ticketPrice}
                        onChange={handleInputChange}
                        required
                        min="0"
                        className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600"
                        placeholder="299"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Total Seats
                      </label>
                      <input
                        type="number"
                        name="totalSeats"
                        value={form.totalSeats}
                        onChange={handleInputChange}
                        required
                        min="1"
                        className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600"
                        placeholder="200"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Banner Image URL
                      </label>
                      <input
                        type="url"
                        name="banner"
                        value={form.banner}
                        onChange={handleInputChange}
                        className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600"
                        placeholder="https://example.com/image.jpg"
                      />
                    </div>

                    {editingId && (
                      <div>
                        <label className="mb-2 block text-sm font-semibold">
                          Event Status
                        </label>
                        <select
                          name="status"
                          value={form.status}
                          onChange={handleInputChange}
                          className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none focus:border-emerald-600"
                        >
                          <option value="upcoming">Upcoming</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-6">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex items-center gap-2 rounded-xl bg-emerald-700 px-7 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <Save size={18} />
                      {saving
                        ? "Saving..."
                        : editingId
                        ? "Update Event"
                        : "Create Event"}
                    </button>

                    <button
                      type="button"
                      onClick={closeForm}
                      className="rounded-xl border border-gray-300 px-7 py-3 font-semibold text-gray-600 hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* Event Management */}
            <section className="mt-10">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold">Manage Events</h2>
                  <p className="mt-1 text-sm text-gray-500">
                    View and manage all published events.
                  </p>
                </div>

                <button
                  onClick={fetchEvents}
                  className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold hover:bg-white"
                >
                  <RefreshCw size={15} />
                  Refresh
                </button>
              </div>

              {loading ? (
                <div className="py-16 text-center text-gray-500">
                  Loading events...
                </div>
              ) : events.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center">
                  <CalendarDays
                    size={40}
                    className="mx-auto text-gray-400"
                  />
                  <h3 className="mt-4 text-lg font-bold">
                    No events available
                  </h3>
                  <p className="mt-2 text-sm text-gray-500">
                    Create your first event to get started.
                  </p>
                </div>
              ) : (
                <div className="mt-6 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                  <div className="divide-y divide-gray-100">
                    {events.map((event) => (
                      <div
                        key={event._id}
                        className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-start gap-4">
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-emerald-50">
                            {event.banner ? (
                              <img
                                src={event.banner}
                                alt={event.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Ticket className="text-emerald-700" />
                            )}
                          </div>

                          <div className="min-w-0">
                            <h3 className="font-bold">{event.title}</h3>
                            <p className="mt-1 text-sm text-gray-500">
                              {event.category} · {event.venue?.city}
                            </p>
                            <p className="mt-1 text-sm text-gray-500">
                              {formatDate(event.date)}
                              {" · "}
                              {formatAmount(event.ticketPrice)}
                              {" · "}
                              {event.availableSeats} seats available
                            </p>

                            <span
                              className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ${statusClass(event.status)}`}
                            >
                              {event.status}
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 gap-2">
                          <button
                            onClick={() => openEditForm(event)}
                            className="flex items-center gap-2 rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:border-emerald-600 hover:text-emerald-700"
                          >
                            <Pencil size={16} />
                            Edit
                          </button>

                          <button
                            onClick={() => handleDelete(event._id)}
                            className="flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={16} />
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </>
        )}

        
        {/* TICKET SCANNER TAB */}
        {activeTab === "scanner" && <AdminQrScanner />}

        {/* BOOKING TAB */}
        {activeTab === "bookings" && (
          <section className="mt-10">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-2xl font-bold">
                  Booking Management
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Review reservations and verify customer payments.
                </p>
              </div>

              <button
                onClick={fetchBookings}
                disabled={bookingsLoading}
                className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold hover:bg-white disabled:opacity-50"
              >
                <RefreshCw size={15} />
                {bookingsLoading ? "Refreshing..." : "Refresh Bookings"}
              </button>
            </div>

            {/* Booking filters */}
            <div className="mt-6 grid gap-4 rounded-2xl border border-gray-200 bg-white p-5 md:grid-cols-3">
              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search customer, event or reference"
                  className="w-full rounded-xl border border-gray-300 py-3 pl-10 pr-4 outline-none focus:border-emerald-600"
                />
              </div>

              <div className="relative">
                <Filter
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <select
                  value={bookingStatusFilter}
                  onChange={(e) => setBookingStatusFilter(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-10 pr-4 outline-none focus:border-emerald-600"
                >
                  <option value="all">All Booking Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div>
                <select
                  value={paymentStatusFilter}
                  onChange={(e) => setPaymentStatusFilter(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none focus:border-emerald-600"
                >
                  <option value="all">All Payment Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="failed">Failed</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>
            </div>

            <div className="mt-4 text-sm text-gray-500">
              Showing {filteredBookings.length} of {bookings.length} bookings
            </div>

            {bookingsLoading ? (
              <div className="py-16 text-center text-gray-500">
                Loading bookings...
              </div>
            ) : filteredBookings.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center">
                <Ticket
                  size={40}
                  className="mx-auto text-gray-400"
                />
                <h3 className="mt-4 text-lg font-bold">
                  No bookings found
                </h3>
                <p className="mt-2 text-sm text-gray-500">
                  Try changing your search or filters.
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {filteredBookings.map((booking) => (
                  <article
                    key={booking._id}
                    className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6"
                  >
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-bold">
                            {booking.event?.title || "Event unavailable"}
                          </h3>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${statusClass(booking.status)}`}
                          >
                            {booking.status}
                          </span>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${statusClass(booking.paymentStatus)}`}
                          >
                            Payment: {booking.paymentStatus}
                          </span>
                        </div>

                        <p className="mt-2 break-all text-xs text-gray-400">
                          Reference: {booking.bookingReference}
                        </p>
                      </div>

                      <div className="text-left lg:text-right">
                        <p className="text-sm text-gray-500">
                          Total amount
                        </p>
                        <p className="text-2xl font-bold text-emerald-700">
                          {formatAmount(booking.totalAmount)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 grid gap-4 border-t border-gray-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                          Customer
                        </p>
                        <p className="mt-1 font-semibold">
                          {booking.user?.name || "Unknown customer"}
                        </p>
                        <p className="break-all text-sm text-gray-500">
                          {booking.user?.email || "Email unavailable"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                          Tickets
                        </p>
                        <p className="mt-1 font-semibold">
                          {booking.quantity || 0} ticket(s)
                        </p>
                        <p className="text-sm text-gray-500">
                          {formatAmount(booking.event?.ticketPrice)} per ticket
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                          Event Date
                        </p>
                        <p className="mt-1 font-semibold">
                          {formatDate(booking.event?.date)}
                        </p>
                        <p className="text-sm text-gray-500">
                          {booking.event?.venue?.city || "Location unavailable"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                          Booking Date
                        </p>
                        <p className="mt-1 font-semibold">
                          {formatDate(booking.createdAt)}
                        </p>
                        <p className="text-sm text-gray-500">
                          {booking.paymentMethod || "Payment method unavailable"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-5">
                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <CreditCard size={17} />
                        {booking.paymentStatus === "paid"
                          ? "Payment verified"
                          : "Payment awaiting verification"}
                      </div>

                      {booking.status === "pending" &&
                        booking.paymentStatus === "pending" && (
                          <button
                            onClick={() => handleConfirmPayment(booking)}
                            disabled={confirmingId === booking._id}
                            className="flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <CheckCircle2 size={17} />
                            {confirmingId === booking._id
                              ? "Confirming..."
                              : "Confirm Payment & Generate Tickets"}
                          </button>
                        )}

                      {booking.status === "confirmed" &&
                        booking.paymentStatus === "paid" && (
                          <span className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                            <CheckCircle2 size={17} />
                            Payment confirmed
                          </span>
                        )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="mt-16 bg-[#17221c] px-5 py-8 text-center text-sm text-gray-400">
        © 2026 Gatherly. Admin Dashboard.
      </footer>
    </div>
  );
}

export default AdminDashboard;
 