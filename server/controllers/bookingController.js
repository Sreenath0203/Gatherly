
const crypto = require("crypto");
const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Event = require("../models/Event");

// Create a booking
const createBooking = async (req, res) => {
  let reservedEvent = null;
  let reservedQuantity = 0;

  try {
    const { eventId, quantity } = req.body;

    if (
      !mongoose.Types.ObjectId.isValid(eventId) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 10
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid event ID or ticket quantity (maximum 10)",
      });
    }

    // Reserve seats atomically to prevent overselling
    reservedEvent = await Event.findOneAndUpdate(
      {
        _id: eventId,
        status: "upcoming",
        date: { $gt: new Date() },
        availableSeats: { $gte: quantity },
      },
      {
        $inc: { availableSeats: -quantity },
      },
      { new: true }
    );

    if (!reservedEvent) {
      return res.status(400).json({
        success: false,
        message: "Event unavailable or insufficient seats",
      });
    }

    reservedQuantity = quantity;

    const booking = await Booking.create({
      user: req.user._id,
      event: reservedEvent._id,
      quantity,
      totalAmount: reservedEvent.ticketPrice * quantity,
      bookingReference: `GTH-${crypto.randomUUID()}`,
      status: "pending",
      paymentStatus: "pending",
    });

    return res.status(201).json({
      success: true,
      message: "Seats reserved. Complete payment to confirm your booking.",
      booking,
    });
  } catch (error) {
    console.error("Create booking error:", error);

    // Restore reserved seats if booking creation fails
    if (reservedEvent && reservedQuantity > 0) {
      try {
        await Event.updateOne(
          { _id: reservedEvent._id },
          { $inc: { availableSeats: reservedQuantity } }
        );
      } catch (rollbackError) {
        console.error("Seat rollback error:", rollbackError);
      }
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create booking",
    });
  }
};

// Get logged-in user's bookings
const getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ user: req.user._id })
      .populate("event", "title date venue banner ticketPrice")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error("Get my bookings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch bookings",
    });
  }
};

// Get all bookings (Admin only)
const getAllBookings = async (req, res) => {
  try {
    const bookings = await Booking.find()
      .populate("user", "name email")
      .populate("event", "title date venue ticketPrice")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error("Get all bookings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch all bookings",
    });
  }
};

// Cancel a booking
const cancelBooking = async (req, res) => {
  try {
    const booking = await Booking.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id,
        status: { $in: ["pending", "confirmed"] },
      },
      {
        $set: { status: "cancelled" },
      },
      { new: true }
    );

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found or already cancelled",
      });
    }

    await Event.updateOne(
      { _id: booking.event },
      { $inc: { availableSeats: booking.quantity } }
    );

    return res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      booking,
    });
  } catch (error) {
    console.error("Cancel booking error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to cancel booking",
    });
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getAllBookings,
  cancelBooking,
};
