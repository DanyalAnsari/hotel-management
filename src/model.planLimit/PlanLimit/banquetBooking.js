const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    // Customer details
    name: { type: String, trim: true },
    email: { type: String, trim: true },
    number: { type: String, trim: true },
    whatsapp: { type: String, trim: true },
    customerRef: { type: String, unique: true },

    // Event details
    pax: { type: Number },
    startDate: { type: Date },
    functionType: {
      type: String,
      enum: [
        "Ring ceremony",
        "Wedding",
        "Tilak",
        "Birthday",
        "Anniversary",
        "Mundan",
        "Sangeet + Mehndi",
        "Corporate meeting",
        "Haldi function",
        "Farewell",
      ],
      default: "Wedding",
    },
    staffEditCount: { type: Number, default: 0 }, // Count of staff edits to the booking

    // Payment details
    gst: { type: Number },
    advance: [
      {
        amount: { type: Number, required: true, min: 0 },
        date: { type: Date, default: Date.now },
        method: {
          type: String,
          enum: ["cash", "card", "upi", "wallet", "other"],
          default: "cash",
        },
        remarks: String,
      },
    ],
    paymentMethod: {
      type: String,
      enum: ["cash", "online", "card"],
      default: "cash",
    },
    transactionId: {
      type: String,
      trim: true,
    },

    // Booking details
    time: { type: String, trim: true }, // Time of the booking
    ratePlan: { type: String },
    total: { type: Number },
    balance: { type: Number },
    ratePerPax: { type: Number }, // Rate per person
    discount: { type: Number },
    decorationCharge: { type: Number, default: 0 },
    musicCharge: { type: Number, default: 0 },
    roomPricePerUnit: { type: Number, default: 0 },
    extraRoomTotalPrice: { type: Number, default: 0 }, // Total price for extra rooms
    bookingStatus: {
      type: String,
      enum: ["Tentative", "Confirmed", "Enquiry"],
      default: "Tentative",
    },
    notes: { type: String, trim: true },
    status: { type: Boolean, default: true }, // Whether the booking is confirmed or not
    isConfirmed: { type: Boolean, default: false }, // Whether the booking is confirmed or not
    isTentative: { type: Boolean, default: true }, // Whether the booking is tentative or not
    isEnquiry: { type: Boolean, default: false }, // Whether the booking is an enquiry or not
    statusHistory: [
      {
        status: String,
        changedAt: Date,
      },
    ],

    // Venue details
    hall: {
      type: String,
      enum: ["Lawn", "Banquet Hall", "Lawn + Banquet Hall", "Rooftop Hall"],
    },
    extraRooms: { type: Number, default: 0 },
    roomOption: {
      type: String,
      enum: ["complimentary", "additional", "both"],
      default: "complimentary",
    },
    complimentaryRooms: {
      type: Number,
      default: 2, // or whatever your default is
    },

    // Meal details
    mealPlan: {
      type: String,
      enum: ["With Breakfast", "Without Breakfast"],
      default: "Without Breakfast",
    },
    foodType: {
      type: String,
      enum: ["Veg", "Non-Veg", "Both"],
      default: "Veg",
    },
    categorizedMenu: { type: mongoose.Schema.Types.Mixed },
    menuItems: [{ type: mongoose.Schema.Types.Mixed }],
  },
  {
    timestamps: true, // Automatically adds createdAt and updatedAt
  }
);

module.exports = mongoose.models.BanquetBooking || mongoose.model("BanquetBooking", bookingSchema);
