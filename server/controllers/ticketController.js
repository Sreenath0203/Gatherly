const crypto = require("crypto");
const mongoose = require("mongoose");
const QRCode = require("qrcode");

const Ticket = require("../models/Ticket");
const Booking = require("../models/Booking");

const hashTicketCode = (ticketCode) =>
  crypto.createHash("sha256").update(ticketCode).digest("hex");

const hasQrCredential = (ticket) => Boolean(
  ticket.qrCodeCiphertext && ticket.qrCodeIV && ticket.qrCodeAuthTag
);

const toSafeTicket = (ticket) => {
  const ticketObject = typeof ticket.toObject === "function"
    ? ticket.toObject()
    : { ...ticket };

  delete ticketObject.ticketCodeHash;
  delete ticketObject.qrCodeCiphertext;
  delete ticketObject.qrCodeIV;
  delete ticketObject.qrCodeAuthTag;

  ticketObject.hasQrCredential = hasQrCredential(ticket);

  return ticketObject;
};

const ticketNotFound = (res) =>
  res.status(404).json({
    success: false,
    code: "TICKET_NOT_FOUND",
    message: "Ticket not found",
  });

// Generate tickets for a booking.
// The generated IDs are retained internally for payment cleanup and
// duplicate-confirmation handling. Plaintext codes are used only to create
// the stored SHA-256 hash and AES-256-GCM credential, then discarded.
const generateTickets = async (booking) => {
  const ticketDocuments = [];
  const generatedTickets = [];

  for (let i = 0; i < booking.quantity; i++) {
    const ticketCode = crypto.randomBytes(32).toString("hex");

    const ticketCodeHash = hashTicketCode(ticketCode);
    const encrypted = Ticket.generateQRCode(ticketCode);
    const ticketId = new mongoose.Types.ObjectId();

    ticketDocuments.push({
      _id: ticketId,
      booking: booking._id,
      user: booking.user,
      event: booking.event,
      ticketCodeHash,
      qrCodeCiphertext: encrypted.ciphertext,
      qrCodeIV: encrypted.iv,
      qrCodeAuthTag: encrypted.authTag,
    });

    generatedTickets.push({ id: ticketId });
  }

  try {
    await Ticket.insertMany(ticketDocuments, { ordered: true });
    return generatedTickets;
  } catch (error) {
    // Remove only the tickets created by this generation attempt
    try {
      await Ticket.deleteMany({
        _id: {
          $in: ticketDocuments.map((ticket) => ticket._id),
        },
      });
    } catch (cleanupError) {
      console.error("Ticket cleanup error:", cleanupError);
    }
    throw error;
  }
};

// Get the authenticated user's tickets without internal credential material.
const getMyTickets = async (req, res) => {
  try {
    const tickets = await Ticket.find({ user: req.user._id })
      .select("+qrCodeCiphertext +qrCodeIV +qrCodeAuthTag")
      .populate("event", "title date venue banner")
      .populate("booking", "bookingReference status paymentStatus")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: tickets.length,
      tickets: tickets.map(toSafeTicket),
    });
  } catch (error) {
    console.error("Get my tickets error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch tickets",
    });
  }
};

// Return a QR data URL only to the ticket owner or an authenticated admin.
const getTicketQR = async (req, res) => {
  try {
    const { ticketId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(ticketId)) {
      return ticketNotFound(res);
    }

    const ticket = await Ticket.findById(ticketId)
      .select("+qrCodeCiphertext +qrCodeIV +qrCodeAuthTag")
      .populate("booking", "status paymentStatus")
      .populate("event", "status");

    const isOwner = ticket && ticket.user.equals(req.user._id);
    const isAdmin = req.user.role === "admin";

    if (!ticket || (!isOwner && !isAdmin)) {
      return ticketNotFound(res);
    }

    if (ticket.booking?.status === "cancelled") {
      return res.status(409).json({
        success: false,
        code: "BOOKING_CANCELLED",
        message: "This ticket belongs to a cancelled booking",
      });
    }

    if (ticket.event?.status === "cancelled") {
      return res.status(409).json({
        success: false,
        code: "EVENT_CANCELLED",
        message: "This ticket belongs to a cancelled event",
      });
    }

    if (ticket.isCheckedIn) {
      return res.status(409).json({
        success: false,
        code: "QR_ALREADY_USED",
        message: "This ticket has already been checked in",
      });
    }

    if (!hasQrCredential(ticket)) {
      return res.status(404).json({
        success: false,
        code: "QR_NOT_AVAILABLE",
        message: "QR code is not available for this ticket",
      });
    }

    let decryptedTicketCode;
    try {
      decryptedTicketCode = ticket.decryptQRCode();
    } catch {
      return res.status(500).json({
        success: false,
        message: "Unable to retrieve ticket QR code",
      });
    }

    if (!decryptedTicketCode || hashTicketCode(decryptedTicketCode) !== ticket.ticketCodeHash) {
      return res.status(500).json({
        success: false,
        message: "Unable to retrieve ticket QR code",
      });
    }

    const qrCodeDataUrl = await QRCode.toDataURL(decryptedTicketCode, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 320,
    });

    res.setHeader("Cache-Control", "private, no-store");

    return res.status(200).json({
      success: true,
      qrCodeDataUrl,
    });
  } catch (error) {
    console.error("Get ticket QR error:", error.name || "Error");

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve ticket QR code",
    });
  }
};

// Check in using a scanned QR ticket code (authenticated admins only).
// The submitted raw code is hashed directly with SHA-256 and compared with
// the stored ticketCodeHash; it is never decrypted. The ticket is first
// read to distinguish invalid, already-used, cancelled-booking, and
// cancelled-event outcomes, then atomically claimed with a conditional
// update on isCheckedIn: false so concurrent scans cannot both succeed.
const TICKET_CODE_PATTERN = /^[a-f0-9]{64}$/;

const checkInTicket = async (req, res) => {
  try {
    const { ticketCode } = req.body || {};

    if (!ticketCode || typeof ticketCode !== "string") {
      return res.status(400).json({
        success: false,
        code: "TICKET_CODE_REQUIRED",
        message: "Ticket code is required",
      });
    }

    const normalizedTicketCode = ticketCode.trim().toLowerCase();

    if (!TICKET_CODE_PATTERN.test(normalizedTicketCode)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_TICKET_CODE",
        message: "Invalid ticket code",
      });
    }

    const ticketCodeHash = hashTicketCode(normalizedTicketCode);

    const existingTicket = await Ticket.findOne({ ticketCodeHash })
      .populate("booking", "status paymentStatus bookingReference")
      .populate("event", "title date venue status");

    if (!existingTicket) {
      return res.status(404).json({
        success: false,
        code: "INVALID_TICKET",
        message: "Invalid ticket code",
      });
    }

    if (existingTicket.isCheckedIn) {
      return res.status(409).json({
        success: false,
        code: "ALREADY_USED",
        message: "Ticket has already been checked in",
        checkedInAt: existingTicket.checkedInAt,
      });
    }

    if (!existingTicket.booking) {
      return res.status(409).json({
        success: false,
        code: "BOOKING_NOT_FOUND",
        message: "Ticket booking not found",
      });
    }

    if (existingTicket.booking.status !== "confirmed") {
      return res.status(409).json({
        success: false,
        code:
          existingTicket.booking.status === "cancelled"
            ? "BOOKING_CANCELLED"
            : "BOOKING_NOT_CONFIRMED",
        message:
          existingTicket.booking.status === "cancelled"
            ? "This ticket belongs to a cancelled booking"
            : "This ticket booking is not confirmed",
      });
    }

    if (existingTicket.booking.paymentStatus !== "paid") {
      return res.status(409).json({
        success: false,
        code: "BOOKING_NOT_PAID",
        message: "This ticket booking has not been paid",
      });
    }

    if (!existingTicket.event) {
      return res.status(409).json({
        success: false,
        code: "EVENT_NOT_FOUND",
        message: "Ticket event not found",
      });
    }

    if (existingTicket.event.status === "cancelled") {
      return res.status(409).json({
        success: false,
        code: "EVENT_CANCELLED",
        message: "This ticket belongs to a cancelled event",
      });
    }

    // Atomic claim: only one concurrent request can transition the ticket
    // from isCheckedIn false to true.
    const ticket = await Ticket.findOneAndUpdate(
      {
        _id: existingTicket._id,
        ticketCodeHash,
        isCheckedIn: false,
      },
      {
        $set: {
          isCheckedIn: true,
          checkedInAt: new Date(),
        },
      },
      { new: true }
    )
      .populate("booking", "status paymentStatus bookingReference")
      .populate("event", "title date venue status");

    if (!ticket) {
      return res.status(409).json({
        success: false,
        code: "ALREADY_USED",
        message: "Ticket has already been checked in",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Check-in successful",
      ticket: toSafeTicket(ticket),
    });
  } catch (error) {
    console.error("Ticket check-in error:", error.name || "Error");

    return res.status(500).json({
      success: false,
      message: "Check-in failed",
    });
  }
};

module.exports = {
  generateTickets,
  getMyTickets,
  getTicketQR,
  checkInTicket,
};
