const Event = require("../models/Event");

// Get all events
const getEvents = async (req, res) => {
  try {
    const events = await Event.find()
      .populate("createdBy", "name")
      .sort({ date: 1 });

    res.status(200).json({
      success: true,
      count: events.length,
      events,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch events",
    });
  }
};

// Get single event
const getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate("createdBy", "name");

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    res.status(200).json({
      success: true,
      event,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Invalid event ID",
    });
  }
};

// Create event
const createEvent = async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      date,
      venue,
      ticketPrice,
      totalSeats,
      banner,
    } = req.body;

    if (
      !title ||
      !description ||
      !category ||
      !date ||
      !venue?.name ||
      !venue?.address ||
      !venue?.city ||
      ticketPrice === undefined ||
      totalSeats === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required event details",
      });
    }

    if (
      !Number.isFinite(Number(ticketPrice)) ||
      Number(ticketPrice) < 0 ||
      !Number.isInteger(Number(totalSeats)) ||
      Number(totalSeats) < 1 ||
      !Number.isFinite(new Date(date).getTime()) ||
      new Date(date) <= new Date()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid event details",
      });
    }

    const event = await Event.create({
      title,
      description,
      category,
      date,
      venue,
      ticketPrice,
      totalSeats,
      availableSeats: totalSeats,
      banner,
      createdBy: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: "Event created successfully",
      event,
    });
    } catch (error) {
    console.error("CREATE EVENT ERROR:", error);

    res.status(400).json({
      success: false,
      message: "Failed to create event",
      error: error.message,
    });
  }
};

// Update event
const updateEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    const allowedFields = [
      "title",
      "description",
      "category",
      "date",
      "venue",
      "ticketPrice",
      "banner",
      "status",
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        event[field] = req.body[field];
      }
    });

    await event.save();

    res.status(200).json({
      success: true,
      message: "Event updated successfully",
      event,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Failed to update event",
    });
  }
};

// Delete event
const deleteEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    await event.deleteOne();

    res.status(200).json({
      success: true,
      message: "Event deleted successfully",
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Failed to delete event",
    });
  }
};

module.exports = {
  getEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
};