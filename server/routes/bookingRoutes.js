
const express = require("express");
const router = express.Router();

const {
  createBooking,
  getMyBookings,
  getAllBookings,
  cancelBooking,
} = require("../controllers/bookingController");

const {
  protect,
  adminOnly,
} = require("../middleware/authMiddleware");

// User routes
router.post("/", protect, createBooking);
router.get("/my-bookings", protect, getMyBookings);

// Admin route
router.get("/admin/all", protect, adminOnly, getAllBookings);

// Cancellation
router.patch("/:id/cancel", protect, cancelBooking);

module.exports = router;
