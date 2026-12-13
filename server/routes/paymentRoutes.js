const express = require("express");
const router = express.Router();

const { confirmPayment } = require("../controllers/paymentController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

router.patch("/:bookingId/confirm", protect, adminOnly, confirmPayment);

module.exports = router;