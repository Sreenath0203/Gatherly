const express = require("express");
const { rateLimit } = require("express-rate-limit");
const router = express.Router();

const {
  getMyTickets,
  getTicketQR,
  checkInTicket,
} = require("../controllers/ticketController");

const { protect, adminOnly } = require("../middleware/authMiddleware");

const qrRetrievalLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many QR retrieval requests. Please try again shortly.",
  },
});

const checkInLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    code: "RATE_LIMIT_EXCEEDED",
    message: "Too many check-in requests. Please try again shortly.",
  },
});

router.get("/my-tickets", protect, getMyTickets);
router.get("/:ticketId/qr", protect, qrRetrievalLimiter, getTicketQR);
router.post("/check-in", protect, adminOnly, checkInLimiter, checkInTicket);

module.exports = router;
