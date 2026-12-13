
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  Ticket,
  Users,
  Clock,
  Minus,
  Plus,
  CheckCircle,
  Heart,
} from "lucide-react";
import api from "../services/api";

function EventDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [quantity, setQuantity] = useState(1);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [booking, setBooking] = useState(null);

  const [isWishlisted, setIsWishlisted] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [wishlistError, setWishlistError] = useState("");

  // Fetch event details and wishlist status
  useEffect(() => {
    const fetchEvent = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(`/events/${id}`);
        const fetchedEvent = response.data.event;

        setEvent(fetchedEvent);

        // Fetch wishlist only when the user is logged in
        const token = localStorage.getItem("gatherly_token");

        if (token) {
          try {
            const wishlistResponse = await api.get("/wishlist");

            const savedEvents = wishlistResponse.data.events || [];

            const alreadySaved = savedEvents.some(
              (savedEvent) => savedEvent._id === fetchedEvent._id
            );

            setIsWishlisted(alreadySaved);
          } catch (wishlistErr) {
            console.error("Wishlist fetch error:", wishlistErr);
          }
        } else {
          setIsWishlisted(false);
        }
      } catch (err) {
        console.error("Event details error:", err);
        setError(
          err.response?.data?.message || "Unable to load event details."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchEvent();
  }, [id]);

  // Calculate total price
  const totalAmount = event ? event.ticketPrice * quantity : 0;

  // Add or remove event from wishlist
  const handleWishlist = async () => {
    const token = localStorage.getItem("gatherly_token");

    if (!token) {
      navigate("/login");
      return;
    }

    try {
      setWishlistLoading(true);
      setWishlistError("");

      if (isWishlisted) {
        await api.delete(`/wishlist/${event._id}`);
        setIsWishlisted(false);
      } else {
        await api.post(`/wishlist/${event._id}`);
        setIsWishlisted(true);
      }
    } catch (err) {
      console.error("Wishlist update error:", err);
      setWishlistError(
        err.response?.data?.message || "Unable to update your wishlist."
      );
    } finally {
      setWishlistLoading(false);
    }
  };

  // Create booking
  const handleBooking = async () => {
    const token = localStorage.getItem("gatherly_token");

    if (!token) {
      setBookingError(
        "Please log in to your Gatherly account before booking."
      );
      return;
    }

    if (!event || quantity > event.availableSeats) {
      setBookingError("Not enough tickets are available.");
      return;
    }

    try {
      setBookingLoading(true);
      setBookingError("");

      const response = await api.post("/bookings", {
        eventId: event._id,
        quantity,
      });

      setBooking(response.data.booking);

      // Refresh available seat count
      const updatedEvent = await api.get(`/events/${id}`);
      setEvent(updatedEvent.data.event);
    } catch (err) {
      console.error("Booking error:", err);
      setBookingError(
        err.response?.data?.message || "Unable to complete your booking."
      );
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9f6]">
        <p className="text-gray-500">Loading event details...</p>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf9f6] px-5">
        <h2 className="text-2xl font-bold">Event not found</h2>
        <p className="mt-3 text-gray-500">{error}</p>

        <Link
          to="/"
          className="mt-6 rounded-full bg-emerald-700 px-6 py-3 font-semibold text-white"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  const eventDate = new Date(event.date);

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#17221c]">
      {/* Navigation */}
      <nav className="border-b border-gray-100 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-10">
          <Link to="/" className="text-3xl font-bold">
            Gatherly<span className="text-emerald-600">.</span>
          </Link>

          <Link
            to="/"
            className="flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-emerald-700"
          >
            <ArrowLeft size={18} />
            Back to Events
          </Link>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl px-5 py-12 md:px-10">
        {/* Event Banner */}
        <div className="relative flex h-64 items-center justify-center overflow-hidden rounded-3xl bg-emerald-50 sm:h-80 md:h-96">
          {event.banner ? (
            <img
              src={event.banner}
              alt={event.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <Ticket size={90} className="text-emerald-700" />
          )}

          <span className="absolute left-6 top-6 rounded-full bg-white px-5 py-2 text-sm font-semibold text-emerald-700 shadow">
            {event.category}
          </span>
        </div>

        {/* Event Information */}
        <div className="mt-10 grid gap-10 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <p className="text-sm font-bold tracking-widest text-emerald-700">
              EVENT DETAILS
            </p>

            <h1 className="mt-3 text-3xl font-bold sm:text-5xl">
              {event.title}
            </h1>

            <p className="mt-6 text-lg leading-8 text-gray-600">
              {event.description}
            </p>

            <div className="mt-10 grid gap-5 sm:grid-cols-2">
              <div className="flex items-start gap-4 rounded-2xl border border-gray-200 bg-white p-5">
                <CalendarDays className="mt-1 text-emerald-700" />

                <div>
                  <p className="font-semibold">Event Date</p>
                  <p className="mt-1 text-sm text-gray-500">
                    {eventDate.toLocaleDateString("en-IN", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-2xl border border-gray-200 bg-white p-5">
                <Clock className="mt-1 text-emerald-700" />

                <div>
                  <p className="font-semibold">Event Time</p>
                  <p className="mt-1 text-sm text-gray-500">
                    {eventDate.toLocaleTimeString("en-IN", {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-2xl border border-gray-200 bg-white p-5 sm:col-span-2">
                <MapPin className="mt-1 text-emerald-700" />

                <div>
                  <p className="font-semibold">Event Venue</p>
                  <p className="mt-1 text-sm text-gray-500">
                    {event.venue?.name}
                  </p>
                  <p className="text-sm text-gray-500">
                    {event.venue?.address}, {event.venue?.city}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-10">
              <h2 className="text-2xl font-bold">About this event</h2>
              <p className="mt-4 leading-8 text-gray-600">
                {event.description}
              </p>
            </div>
          </div>

          {/* Booking Panel */}
          <aside>
            <div className="sticky top-8 rounded-3xl border border-gray-200 bg-white p-7 shadow-sm">
              {/* Wishlist Button */}
              <button
                type="button"
                onClick={handleWishlist}
                disabled={wishlistLoading}
                className={`mb-6 flex w-full items-center justify-center gap-2 rounded-xl border px-5 py-3 font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  isWishlisted
                    ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                    : "border-gray-200 bg-white text-gray-700 hover:border-emerald-600 hover:text-emerald-700"
                }`}
              >
                <Heart
                  size={19}
                  fill={isWishlisted ? "currentColor" : "none"}
                />

                {wishlistLoading
                  ? "Updating Wishlist..."
                  : isWishlisted
                  ? "Saved to Wishlist"
                  : "Add to Wishlist"}
              </button>

              {wishlistError && (
                <p className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-red-600">
                  {wishlistError}
                </p>
              )}

              {booking ? (
                <div className="text-center">
                  <CheckCircle
                    size={55}
                    className="mx-auto text-emerald-600"
                  />

                  <h2 className="mt-5 text-2xl font-bold">
                    Booking Reserved!
                  </h2>

                  <p className="mt-3 text-sm leading-6 text-gray-500">
                    Your seats have been reserved. Complete payment to confirm
                    your booking.
                  </p>

                  <div className="mt-6 rounded-xl bg-emerald-50 p-4 text-left">
                    <p className="text-xs font-semibold text-gray-500">
                      BOOKING REFERENCE
                    </p>

                    <p className="mt-1 font-bold text-emerald-800">
                      {booking.bookingReference}
                    </p>

                    <div className="mt-4 flex justify-between text-sm">
                      <span>Tickets</span>
                      <strong>{booking.quantity}</strong>
                    </div>

                    <div className="mt-2 flex justify-between text-sm">
                      <span>Total amount</span>
                      <strong>₹{booking.totalAmount}</strong>
                    </div>

                    <div className="mt-2 flex justify-between text-sm">
                      <span>Payment status</span>
                      <strong className="text-amber-600">Pending</strong>
                    </div>
                  </div>

                  <Link
                    to="/"
                    className="mt-6 block rounded-xl bg-emerald-700 px-5 py-3 text-center font-semibold text-white hover:bg-emerald-800"
                  >
                    Explore More Events
                  </Link>
                </div>
              ) : (
                <>
                  <p className="text-sm font-semibold text-gray-500">
                    TICKET PRICE
                  </p>

                  <h2 className="mt-2 text-4xl font-bold text-emerald-700">
                    ₹{event.ticketPrice}
                  </h2>

                  <div className="my-7 border-t border-gray-100" />

                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-gray-600">
                      <Users size={18} />
                      Total seats
                    </span>
                    <strong>{event.totalSeats}</strong>
                  </div>

                  <div className="mt-5 flex items-center justify-between">
                    <span className="flex items-center gap-2 text-gray-600">
                      <Ticket size={18} />
                      Available seats
                    </span>
                    <strong className="text-emerald-700">
                      {event.availableSeats}
                    </strong>
                  </div>

                  {/* Quantity Selector */}
                  <div className="mt-7">
                    <p className="font-semibold">Select tickets</p>

                    <div className="mt-3 flex items-center justify-between rounded-xl border border-gray-200 p-3">
                      <button
                        type="button"
                        disabled={quantity <= 1}
                        onClick={() => setQuantity((q) => q - 1)}
                        className="rounded-lg bg-gray-100 p-2 disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label="Decrease tickets"
                      >
                        <Minus size={18} />
                      </button>

                      <span className="text-xl font-bold">{quantity}</span>

                      <button
                        type="button"
                        disabled={
                          quantity >= 10 ||
                          quantity >= event.availableSeats
                        }
                        onClick={() => setQuantity((q) => q + 1)}
                        className="rounded-lg bg-emerald-50 p-2 text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label="Increase tickets"
                      >
                        <Plus size={18} />
                      </button>
                    </div>

                    <p className="mt-2 text-xs text-gray-400">
                      Maximum 10 tickets per booking.
                    </p>
                  </div>

                  {/* Total */}
                  <div className="mt-7 border-t border-gray-100 pt-5">
                    <div className="flex justify-between text-sm text-gray-500">
                      <span>
                        ₹{event.ticketPrice} × {quantity} tickets
                      </span>
                      <span>₹{totalAmount}</span>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <strong>Total amount</strong>
                      <strong className="text-2xl text-emerald-700">
                        ₹{totalAmount}
                      </strong>
                    </div>
                  </div>

                  {bookingError && (
                    <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-600">
                      {bookingError}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={handleBooking}
                    disabled={
                      bookingLoading ||
                      event.availableSeats < 1 ||
                      event.status !== "upcoming"
                    }
                    className="mt-7 w-full rounded-xl bg-emerald-700 px-5 py-4 font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {bookingLoading
                      ? "Reserving tickets..."
                      : event.availableSeats < 1
                      ? "Sold Out"
                      : "Book Tickets"}
                  </button>

                  <p className="mt-4 text-center text-xs text-gray-400">
                    Seats are reserved when you book. Payment is still pending.
                  </p>
                </>
              )}
            </div>
          </aside>
        </div>
      </main>

      <footer className="mt-16 bg-[#17221c] px-5 py-8 text-center text-sm text-gray-400">
        © 2026 Gatherly. All rights reserved.
      </footer>
    </div>
  );
}

export default EventDetails;
