const mongoose = require("mongoose");
const { encrypt, decrypt, getQrKey } = require("../utils/qrEncryption");

const ticketSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },

    ticketCodeHash: {
      type: String,
      required: true,
      unique: true,
    },

    isCheckedIn: {
      type: Boolean,
      default: false,
    },

    checkedInAt: {
      type: Date,
      default: null,
    },

    // Encrypted QR credential for this ticket (AES-256-GCM)
    qrCodeCiphertext: { type: String, select: false },
    qrCodeIV: { type: String },
    qrCodeAuthTag: { type: String },
  },
  {
    timestamps: true,
  }
);

// Static helper: generate encrypted QR credential from plain ticket code.
// Uses the key validated and cached once during server startup.
ticketSchema.statics.generateQRCode = function (plainCode) {
  return encrypt(plainCode, getQrKey());
};

// Instance method: decrypt stored QR credential.
// Legacy tickets without a complete encrypted credential return null so
// callers can safely report that a QR is unavailable.
ticketSchema.methods.decryptQRCode = function () {
  if (!this.qrCodeCiphertext || !this.qrCodeIV || !this.qrCodeAuthTag) {
    return null;
  }
  return decrypt(this.qrCodeCiphertext, this.qrCodeIV, this.qrCodeAuthTag, getQrKey());
};

module.exports = mongoose.model("Ticket", ticketSchema);