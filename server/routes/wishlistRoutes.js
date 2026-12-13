const express = require("express");
const router = express.Router();

const {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} = require("../controllers/wishlistController");

const { protect } = require("../middleware/authMiddleware");

router.get("/", protect, getWishlist);
router.post("/:eventId", protect, addToWishlist);
router.delete("/:eventId", protect, removeFromWishlist);

module.exports = router;