const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const { isLoggedIn, validateBooking, isBookingGuest } = require("../middleware.js");
const bookings = require("../controllers/bookings.js");

// My Rentals page
router.get("/bookings", isLoggedIn, wrapAsync(bookings.myRentals));

// Create booking for a listing
router.post(
    "/listings/:id/bookings",
    isLoggedIn,
    validateBooking,
    wrapAsync(bookings.createBooking)
);

// Cancel a booking
router.patch(
    "/bookings/:bookingId/cancel",
    isLoggedIn,
    isBookingGuest,
    wrapAsync(bookings.cancelBooking)
);

module.exports = router;
