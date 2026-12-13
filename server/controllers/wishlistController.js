const Wishlist = require("../models/Wishlist");
const Event = require("../models/Event");

// Get user's wishlist
const getWishlist = async (req, res) => {
  try {
    const wishlist = await Wishlist.findOne({
      user: req.user._id,
    }).populate("events");

    res.status(200).json({
      success: true,
      events: wishlist ? wishlist.events : [],
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to fetch wishlist",
    });
  }
};

// Add event to wishlist
const addToWishlist = async (req, res) => {
  try {
    const { eventId } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(eventId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid event ID",
      });
    }

    const event = await Event.findById(eventId);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    const wishlist = await Wishlist.findOneAndUpdate(
      { user: req.user._id },
      { $addToSet: { events: eventId } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).populate("events");

    res.status(200).json({
      success: true,
      message: "Event added to wishlist",
      wishlist,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to update wishlist",
    });
  }
};

// Remove event from wishlist
const removeFromWishlist = async (req, res) => {
  try {
    const wishlist = await Wishlist.findOneAndUpdate(
      { user: req.user._id },
      { $pull: { events: req.params.eventId } },
      { new: true }
    ).populate("events");

    res.status(200).json({
      success: true,
      message: "Event removed from wishlist",
      wishlist,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to remove event",
    });
  }
};

module.exports = {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
};