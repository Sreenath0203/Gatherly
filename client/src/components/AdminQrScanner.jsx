import { useEffect, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { Camera, CameraOff, ScanLine, TicketCheck } from "lucide-react";
import api from "../services/api";

// Admin-only QR check-in panel.
// Scanned or manually entered codes are submitted to
// POST /api/tickets/check-in. The raw code is only sent in the request
// body: it is never logged, persisted, or rendered back to the page.
// No ticket hashes or encryption credentials are handled here.

const SCAN_ELEMENT_ID = "admin-qr-scanner-region";

const RESULT_MESSAGES = {
  ALREADY_USED:
    "This ticket has already been checked in. Duplicate entry denied.",
  INVALID_TICKET: "Invalid ticket. This QR code was not recognized.",
  INVALID_TICKET_CODE:
    "Invalid ticket code format. Scan the QR code or paste the full code.",
  TICKET_CODE_REQUIRED: "Ticket code is required.",
  BOOKING_CANCELLED:
    "Check-in denied: this ticket belongs to a cancelled booking.",
  BOOKING_NOT_CONFIRMED:
    "Check-in denied: this ticket's booking is not confirmed.",
  BOOKING_NOT_PAID:
    "Check-in denied: this ticket's booking has not been paid.",
  BOOKING_NOT_FOUND: "Check-in denied: ticket booking not found.",
  EVENT_CANCELLED:
    "Check-in denied: this ticket belongs to a cancelled event.",
  EVENT_NOT_FOUND: "Check-in denied: ticket booking not found.",
  RATE_LIMIT_EXCEEDED:
    "Too many check-in attempts. Please wait a moment and try again.",
};

// Turn a camera-start failure into a specific, actionable message so staff
// can tell a permission problem apart from a missing/unusable camera.
function getCameraErrorMessage(error) {
  const name = error?.name || "";
  const text = String(error?.message || error || "");

  if (
    name === "NotAllowedError" ||
    /permission|not allowed|denied/i.test(text)
  ) {
    return "Camera permission denied. Please allow camera access in your browser settings, then try again — or use manual entry below.";
  }

  if (
    name === "NotFoundError" ||
    name === "DevicesNotFoundError" ||
    /no camera|not found|requested device/i.test(text)
  ) {
    return "No camera found on this device. Please use manual ticket-code entry below.";
  }

  if (
    name === "NotSupportedError" ||
    /secure|getusermedia|not supported|insecure/i.test(text)
  ) {
    return "Camera scanning needs a secure connection (HTTPS or localhost) in a supported browser. Please use manual ticket-code entry below.";
  }

  if (name === "OverconstrainedError" || /constraint/i.test(text)) {
    return "This camera could not be started with the requested settings. Please use manual ticket-code entry below.";
  }

  return "Camera unavailable. Check browser permissions or use manual entry below.";
}

function formatCheckedInAt(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Centred square targeting frame with corner brackets, drawn over the live
// video. The oversized outer shadow dims everything outside the frame so
// staff can clearly see where the QR code belongs.
function ScanFrameOverlay() {
  const cornerClass = "absolute h-9 w-9 border-emerald-400";
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <div className="absolute left-1/2 top-1/2 aspect-square w-[min(68%,320px)] -translate-x-1/2 -translate-y-1/2 shadow-[0_0_0_9999px_rgba(17,24,39,0.45)]">
        <span
          className={`${cornerClass} left-0 top-0 rounded-tl-lg border-l-4 border-t-4`}
        />
        <span
          className={`${cornerClass} right-0 top-0 rounded-tr-lg border-r-4 border-t-4`}
        />
        <span
          className={`${cornerClass} bottom-0 left-0 rounded-bl-lg border-b-4 border-l-4`}
        />
        <span
          className={`${cornerClass} bottom-0 right-0 rounded-br-lg border-b-4 border-r-4`}
        />
      </div>
    </div>
  );
}

export default function AdminQrScanner() {
  const scannerRef = useRef(null);
  const submittingRef = useRef(false);

  const [scannerActive, setScannerActive] = useState(false);
  const [scannerStarting, setScannerStarting] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null); // { type: "success" | "error", message, detail? }

  const stopScanner = async () => {
    const scanner = scannerRef.current;
    if (!scanner) return;

    try {
      const state = scanner.getState();
      // Html5Qrcode.SCANNING === 2
      if (state === 2) {
        await scanner.stop();
      }
    } catch {
      // Scanner may already be stopped; ignore cleanup errors.
    }

    try {
      scanner.clear();
    } catch {
      // Nothing to clear.
    }

    scannerRef.current = null;
    setScannerActive(false);
    setScannerStarting(false);
  };

  // Always stop the camera when leaving the scanner (tab switch / unmount).
  useEffect(() => {
    return () => {
      const scanner = scannerRef.current;
      if (scanner) {
        try {
          if (scanner.getState() === 2) {
            scanner.stop().catch(() => {});
          }
        } catch {
          // Ignore stop errors during unmount.
        }
        try {
          scanner.clear();
        } catch {
          // Ignore clear errors during unmount.
        }
      }
    };
  }, []);

  const submitCode = async (rawCode) => {
    const ticketCode = (rawCode || "").trim();
    if (!ticketCode || submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(true);
    setResult(null);

    try {
      const response = await api.post("/tickets/check-in", { ticketCode });
      const ticket = response.data?.ticket || {};
      const eventTitle = ticket.event?.title || "the event";
      const bookingReference = ticket.booking?.bookingReference || "";

      setResult({
        type: "success",
        message: `Ticket checked in successfully for ${eventTitle}.`,
        detail: bookingReference
          ? `Booking reference: ${bookingReference}`
          : "",
      });
      setManualCode("");
    } catch (err) {
      const code = err.response?.data?.code || "";
      const serverMessage = err.response?.data?.message || "";
      const checkedInAt = err.response?.data?.checkedInAt || "";

      let message =
        RESULT_MESSAGES[code] ||
        serverMessage ||
        "Check-in failed. Please try again.";

      if (code === "ALREADY_USED" && checkedInAt) {
        message += ` Checked in at ${formatCheckedInAt(checkedInAt)}.`;
      }

      if (!err.response) {
        message = "Network error. Check your connection and try again.";
      }

      setResult({ type: "error", message });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleScanSuccess = async (decodedText) => {
    // Pause scanning while validating to prevent accidental double scans.
    await stopScanner();
    await submitCode(decodedText);
  };

  const startScanner = async () => {
    if (scannerStarting || scannerActive) return;

    setCameraError("");
    setResult(null);
    // Show the (correctly sized) preview container first and let it lay
    // out before the library measures it. Starting the scanner inside a
    // display:none element is what previously left staff with no usable
    // preview or targeting area.
    setScannerStarting(true);
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );
    await new Promise((resolve) => setTimeout(resolve, 30));

    if (!scannerRef.current) {
      // Tickets are QR codes only: restrict detection to QR_CODE explicitly
      // instead of relying on the library's all-formats default.
      scannerRef.current = new Html5Qrcode(SCAN_ELEMENT_ID, {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      });
    }

    try {
      await scannerRef.current.start(
        // Prefer the rear camera on mobile devices.
        { facingMode: "environment" },
        {
          fps: 10,
          // Decode only the centred square that matches the on-screen
          // frame, sized responsively to the preview.
          qrbox: (viewWidth, viewHeight) => {
            const size = Math.floor(Math.min(viewWidth, viewHeight) * 0.68);
            const clamped = Math.max(180, Math.min(320, size));
            return { width: clamped, height: clamped };
          },
          aspectRatio: 1.333334,
          videoConstraints: {
            facingMode: "environment",
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        },
        handleScanSuccess,
        () => {
          // Frame-level decode failures are expected until a QR is in view.
        }
      );
      setScannerActive(true);
    } catch (error) {
      setCameraError(getCameraErrorMessage(error));
      setScannerActive(false);
      // Reset the library instance so "Start Camera" can be retried cleanly.
      try {
        await scannerRef.current?.stop();
      } catch {
        // Not running; nothing to stop.
      }
      try {
        scannerRef.current?.clear();
      } catch {
        // Nothing to clear.
      }
      scannerRef.current = null;
    } finally {
      setScannerStarting(false);
    }
  };

  const handleStopScanner = async () => {
    await stopScanner();
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    await submitCode(manualCode);
  };

  const previewVisible = scannerActive || scannerStarting;

  return (
    <section className="mt-10">
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold">
              <ScanLine size={24} className="text-emerald-700" />
              Ticket Scanner
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Scan a customer ticket QR code to check them in. Each ticket
              can be used only once.
            </p>
          </div>

          {scannerActive ? (
            <button
              type="button"
              onClick={handleStopScanner}
              className="flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 font-semibold text-white transition hover:bg-red-700"
            >
              <CameraOff size={18} />
              Stop Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={startScanner}
              disabled={scannerStarting}
              className="flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Camera size={18} />
              {scannerStarting ? "Starting camera..." : "Start Camera"}
            </button>
          )}
        </div>

        <div className="relative mx-auto mt-6 w-full max-w-2xl">
          <div
            id={SCAN_ELEMENT_ID}
            className={`relative w-full overflow-hidden rounded-2xl border border-gray-300 bg-gray-900 ${
              previewVisible ? "block" : "hidden"
            }`}
          />

          {previewVisible && <ScanFrameOverlay />}

          {scannerStarting && !scannerActive && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <p className="rounded-full bg-black/60 px-4 py-2 text-sm font-semibold text-white">
                Starting camera...
              </p>
            </div>
          )}
        </div>

        {scannerActive && (
          <p className="mt-3 text-center text-base font-semibold text-gray-800">
            Place the ticket QR code inside the frame
          </p>
        )}

        {!previewVisible && !cameraError && (
          <p className="mt-4 text-center text-sm text-gray-500">
            Camera is off. Start the camera to scan, or enter a ticket code
            manually below.
          </p>
        )}

        {cameraError && (
          <div className="mx-auto mt-4 w-full max-w-2xl rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {cameraError}
          </div>
        )}

        {result && (
          <div
            className={`mt-5 flex items-start gap-3 rounded-xl border p-4 text-sm ${
              result.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            <TicketCheck
              size={20}
              className={result.type === "success" ? "shrink-0" : "hidden"}
            />
            <div>
              <p className="font-semibold">{result.message}</p>
              {result.detail && <p className="mt-1">{result.detail}</p>}
            </div>
          </div>
        )}

        <form
          onSubmit={handleManualSubmit}
          className="mt-8 border-t border-gray-100 pt-6"
        >
          <label
            htmlFor="manual-ticket-code"
            className="text-sm font-semibold text-gray-700"
          >
            Manual ticket code entry
          </label>
          <p className="mt-1 text-sm text-gray-500">
            Use this if the camera cannot read the QR code.
          </p>

          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input
              id="manual-ticket-code"
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Paste or type the ticket code"
              autoComplete="off"
              spellCheck="false"
              className="min-w-0 flex-1 rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={submitting || !manualCode.trim()}
              className="rounded-xl bg-emerald-700 px-6 py-3 font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Validating..." : "Validate Ticket"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
