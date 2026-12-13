
import { useEffect, useState } from "react";
import { Routes, Route, Link, Navigate } from "react-router-dom";
import api from "./services/api";
import EventDetails from "./pages/EventDetails";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import AdminDashboard from "./pages/AdminDashboard";

import {
  CalendarDays,
  Search,
  ArrowRight,
  Menu,
  Ticket,
  Sparkles,
  MapPin,
} from "lucide-react";

function Home() {
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [isLoggedIn, setIsLoggedIn] = useState(
    () => Boolean(localStorage.getItem("gatherly_token"))
  );

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("gatherly_user")) || null;
    } catch {
      return null;
    }
  });

  const isAdmin = currentUser?.role === "admin";

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const response = await api.get("/events");
        setEvents(response.data.events || []);
      } catch (err) {
        console.error("Failed to fetch events:", err);
        setError("Unable to load events. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchEvents();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("gatherly_token");
    localStorage.removeItem("gatherly_user");
    setIsLoggedIn(false);
    setCurrentUser(null);
    setMenuOpen(false);
  };

  const filteredEvents = events.filter((event) =>
    `${event.title} ${event.category} ${event.venue?.city || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#17221c]">
      <nav className="sticky top-0 z-50 border-b border-gray-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 md:px-10 lg:px-12">
          <Link to="/" className="text-3xl font-bold tracking-tight">
            Gatherly<span className="text-emerald-600">.</span>
          </Link>

          <div className="hidden items-center gap-9 text-sm font-medium text-gray-600 md:flex">
            <Link to="/" className="transition hover:text-emerald-700">
              Home
            </Link>

            <a href="#events" className="transition hover:text-emerald-700">
              Explore Events
            </a>

            <a href="#about" className="transition hover:text-emerald-700">
              About
            </a>
          </div>

          <div className="hidden items-center gap-4 sm:flex">
            {isLoggedIn ? (
              <>
                <Link
                  to="/dashboard"
                  className="text-sm font-semibold text-emerald-700 hover:text-emerald-900"
                >
                  Dashboard
                </Link>

                {isAdmin && (
                  <Link
                    to="/admin"
                    className="text-sm font-semibold text-emerald-700 hover:text-emerald-900"
                  >
                    Admin Panel
                  </Link>
                )}

                <span className="text-sm font-semibold text-gray-700">
                  Welcome, {currentUser?.name || "User"}
                </span>

                <button
                  onClick={handleLogout}
                  className="rounded-full border border-gray-300 px-6 py-3 text-sm font-semibold transition hover:border-red-500 hover:text-red-600"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 text-sm font-semibold hover:text-emerald-700"
                >
                  Log in
                </Link>

                <Link
                  to="/register"
                  className="rounded-full bg-emerald-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            className="rounded-lg p-2 hover:bg-gray-100 md:hidden"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            <Menu size={25} />
          </button>
        </div>

        {menuOpen && (
          <div className="flex flex-col gap-4 border-t border-gray-100 bg-white px-6 py-5 text-sm font-medium md:hidden">
            <Link to="/" onClick={() => setMenuOpen(false)}>
              Home
            </Link>

            <a href="#events" onClick={() => setMenuOpen(false)}>
              Explore Events
            </a>

            <a href="#about" onClick={() => setMenuOpen(false)}>
              About
            </a>

            {isLoggedIn ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMenuOpen(false)}
                  className="font-semibold text-emerald-700"
                >
                  Dashboard
                </Link>

                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="font-semibold text-emerald-700"
                  >
                    Admin Panel
                  </Link>
                )}

                <span className="font-semibold text-gray-700">
                  Welcome, {currentUser?.name || "User"}
                </span>

                <button
                  onClick={handleLogout}
                  className="w-fit rounded-full border border-red-300 px-5 py-2 text-red-600"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="w-fit rounded-full border border-gray-300 px-5 py-2"
                >
                  Log in
                </Link>

                <Link
                  to="/register"
                  onClick={() => setMenuOpen(false)}
                  className="w-fit rounded-full bg-emerald-700 px-5 py-2 text-white"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        )}
      </nav>

      <main id="home" className="mx-auto max-w-7xl px-5 md:px-10 lg:px-12">
        <section className="grid items-center gap-12 py-16 md:grid-cols-2 md:gap-10 md:py-24">
          <div>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800">
              <Sparkles size={16} />
              Discover experiences that matter
            </div>

            <h1 className="text-5xl font-bold leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl">
              Make every
              <span className="text-emerald-700"> moment </span>
              count.
            </h1>

            <p className="mt-7 max-w-lg text-lg leading-8 text-gray-500">
              Discover amazing events, connect with people and create
              unforgettable memories. Your next experience starts here.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">
              <a
                href="#events"
                className="flex items-center gap-3 rounded-full bg-emerald-700 px-7 py-4 font-semibold text-white transition hover:bg-emerald-800"
              >
                Explore Events <ArrowRight size={18} />
              </a>

              <a
                href="#about"
                className="rounded-full border border-gray-300 px-7 py-4 font-semibold transition hover:border-emerald-700 hover:text-emerald-700"
              >
                Learn More
              </a>
            </div>

            <div className="mt-12 flex flex-wrap gap-10">
              <div>
                <h3 className="text-3xl font-bold">500+</h3>
                <p className="mt-1 text-sm text-gray-500">Events</p>
              </div>

              <div>
                <h3 className="text-3xl font-bold">10K+</h3>
                <p className="mt-1 text-sm text-gray-500">Attendees</p>
              </div>

              <div>
                <h3 className="text-3xl font-bold">50+</h3>
                <p className="mt-1 text-sm text-gray-500">Cities</p>
              </div>
            </div>
          </div>

          <div className="relative">
            <img
              src="https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1200"
              alt="A crowd enjoying a live music event"
              className="h-[350px] w-full rounded-[28px] object-cover shadow-xl sm:h-[450px] lg:h-[510px]"
            />

            <div className="absolute bottom-5 left-4 right-4 rounded-2xl border border-white/60 bg-white/95 p-4 shadow-xl backdrop-blur sm:bottom-7 sm:left-7 sm:right-7 sm:p-5">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-emerald-100 p-3">
                  <CalendarDays className="text-emerald-700" />
                </div>

                <div>
                  <p className="font-bold">Find your next experience</p>
                  <p className="text-sm text-gray-500">
                    Something exciting is waiting for you.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="events"
          className="border-t border-gray-200 py-16 md:py-20"
        >
          <div>
            <p className="text-sm font-bold tracking-widest text-emerald-700">
              DISCOVER
            </p>

            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">
              Find your next event
            </h2>

            <p className="mt-3 text-gray-500">
              Search experiences happening around you.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              document.getElementById("event-list")?.scrollIntoView({
                behavior: "smooth",
              });
            }}
            className="mt-8 flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center"
          >
            <Search className="ml-2 hidden text-gray-400 sm:block" />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events, categories or cities..."
              className="min-w-0 flex-1 bg-transparent px-3 py-3 outline-none"
            />

            <button
              type="submit"
              className="rounded-xl bg-emerald-700 px-7 py-3 font-semibold text-white transition hover:bg-emerald-800"
            >
              Search
            </button>
          </form>

          <div
            id="event-list"
            className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {loading ? (
              <p className="col-span-full py-10 text-center text-gray-500">
                Loading events...
              </p>
            ) : error ? (
              <p className="col-span-full py-10 text-center text-red-600">
                {error}
              </p>
            ) : filteredEvents.length > 0 ? (
              filteredEvents.map((event) => (
                <Link
                  to={`/events/${event._id}`}
                  key={event._id}
                  className="block overflow-hidden rounded-2xl border border-gray-200 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  <div className="flex h-44 items-center justify-center bg-emerald-50">
                    {event.banner ? (
                      <img
                        src={event.banner}
                        alt={event.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Ticket size={48} className="text-emerald-700" />
                    )}
                  </div>

                  <div className="p-6">
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                      {event.category}
                    </span>

                    <h3 className="mt-4 text-xl font-bold">
                      {event.title}
                    </h3>

                    <p className="mt-2 text-sm leading-6 text-gray-500">
                      {event.description}
                    </p>

                    <div className="mt-5 space-y-3 text-sm text-gray-600">
                      <p className="flex items-center gap-2">
                        <CalendarDays size={17} />
                        {new Date(event.date).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>

                      <p className="flex items-center gap-2">
                        <MapPin size={17} />
                        {event.venue?.city}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-gray-100 pt-5">
                      <p className="text-lg font-bold text-emerald-700">
                        ₹{event.ticketPrice}
                      </p>

                      <span className="text-sm text-gray-500">
                        {event.availableSeats} seats left
                      </span>
                    </div>

                    <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-emerald-700">
                      View Event Details
                      <ArrowRight size={16} />
                    </div>
                  </div>
                </Link>
              ))
            ) : (
              <p className="col-span-full py-10 text-center text-gray-500">
                No events found. Try another search.
              </p>
            )}
          </div>
        </section>

        <section id="about" className="pb-20">
          <div className="rounded-3xl bg-emerald-900 px-7 py-12 text-white sm:px-12 md:flex md:items-center md:justify-between">
            <div>
              <p className="text-sm font-semibold tracking-widest text-emerald-200">
                YOUR NEXT EXPERIENCE STARTS HERE
              </p>

              <h2 className="mt-3 text-3xl font-bold sm:text-4xl">
                Make memories with Gatherly.
              </h2>

              <p className="mt-4 max-w-xl leading-7 text-emerald-100">
                Discover events, meet new people and find experiences worth
                remembering.
              </p>
            </div>

            <a
              href="#events"
              className="mt-7 inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-emerald-900 transition hover:bg-emerald-50 md:mt-0"
            >
              Discover Events <ArrowRight size={18} />
            </a>
          </div>
        </section>
      </main>

      <footer className="bg-[#17221c] px-5 py-10 text-white md:px-10 lg:px-12">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-6">
          <div>
            <h2 className="text-2xl font-bold">
              Gatherly<span className="text-emerald-400">.</span>
            </h2>

            <p className="mt-2 text-gray-400">
              Discover. Connect. Experience.
            </p>
          </div>

          <p className="text-sm text-gray-400">
            © 2026 Gatherly. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/admin" element={<AdminDashboard />} />
      <Route path="/events/:id" element={<EventDetails />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
