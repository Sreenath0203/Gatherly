
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LockKeyhole, Mail } from "lucide-react";
import api from "../services/api";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await api.post("/auth/login", {
        email,
        password,
      });

      const { token, user } = response.data;

      if (!token) {
        throw new Error("Login response did not contain a token.");
      }

      localStorage.setItem("gatherly_token", token);
      localStorage.setItem("gatherly_user", JSON.stringify(user));

      navigate("/");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to log in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#faf9f6] px-5 py-12">
      <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-8 shadow-sm sm:p-10">

        <Link to="/" className="text-3xl font-bold">
          Gatherly<span className="text-emerald-600">.</span>
        </Link>

        <h1 className="mt-8 text-3xl font-bold">Welcome back!</h1>
        <p className="mt-3 text-gray-500">
          Log in to discover and book amazing experiences.
        </p>

        <form onSubmit={handleLogin} className="mt-8 space-y-5">

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Email address
            </label>

            <div className="flex items-center gap-3 rounded-xl border border-gray-200 px-4">
              <Mail size={19} className="text-gray-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full py-4 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Password
            </label>

            <div className="flex items-center gap-3 rounded-xl border border-gray-200 px-4">
              <LockKeyhole size={19} className="text-gray-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full py-4 outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-700 py-4 font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
          >
            {loading ? "Logging in..." : "Log In"}
          </button>
        </form>

        <p className="mt-7 text-center text-sm text-gray-500">
          Your account is ready?{" "}
          <Link to="/register" className="font-semibold text-emerald-700">
            Create an account
          </Link>
        </p>

        <Link
          to="/"
          className="mt-5 block text-center text-sm text-gray-500 hover:text-emerald-700"
        >
          Back to Gatherly
        </Link>
      </div>
    </div>
  );
}

export default Login;
