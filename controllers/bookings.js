const Booking = require("../models/booking.js");
const Listing = require("../models/listing.js");

// Render "My Rentals" page for logged-in user
module.exports.myRentals = async (req, res) => {
    const bookings = await Booking.find({ guest: req.user._id })
        .populate("listing")
        .sort({ createdAt: -1 });

    res.render("bookings/index.ejs", { bookings });
};

// Create an instant confirmed booking
module.exports.createBooking = async (req, res) => {
    const { id } = req.params;
    const { checkIn, checkOut, guests } = req.body.booking;

    const listing = await Listing.findById(id);
    if (!listing) {
        req.flash("error", "Listing not found");
        return res.redirect("/listings");
    }

    // Prevent owners from booking their own listings
    if (listing.owner && listing.owner.equals(req.user._id)) {
        req.flash("error", "You cannot book your own listing.");
        return res.redirect(`/listings/${id}`);
    }

    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    // Server-side date validation
    if (isNaN(checkInDate.getTime()) || isNaN(checkOutDate.getTime())) {
        req.flash("error", "Please enter valid check-in and check-out dates.");
        return res.redirect(`/listings/${id}`);
    }

    if (checkInDate < today) {
        req.flash("error", "Check-in date cannot be in the past.");
        return res.redirect(`/listings/${id}`);
    }

    if (checkOutDate <= checkInDate) {
        req.flash("error", "Check-out date must be after check-in date.");
        return res.redirect(`/listings/${id}`);
    }

    const guestCount = Number(guests);
    if (!Number.isInteger(guestCount) || guestCount < 1) {
        req.flash("error", "Number of guests must be at least 1.");
        return res.redirect(`/listings/${id}`);
    }

    // Check for overlapping confirmed bookings
    const overlappingBooking = await Booking.findOne({
        listing: id,
        status: "confirmed",
        checkIn: { $lt: checkOutDate },
        checkOut: { $gt: checkInDate },
    });

    if (overlappingBooking) {
        req.flash(
            "error",
            "This property is already booked for the selected dates. Please choose different dates."
        );
        return res.redirect(`/listings/${id}`);
    }

    // Calculate total price on the server
    const msPerDay = 1000 * 60 * 60 * 24;
    const days = Math.ceil((checkOutDate - checkInDate) / msPerDay);
    const totalPrice = days * (listing.price || 0);

    const newBooking = new Booking({
        listing: id,
        guest: req.user._id,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        guests: guestCount,
        totalPrice,
        status: "confirmed",
    });

    await newBooking.save();

    req.flash("success", "Booking confirmed!");
    res.redirect("/bookings");
};

// Cancel an existing confirmed booking
module.exports.cancelBooking = async (req, res) => {
    const { bookingId } = req.params;
    const booking = await Booking.findById(bookingId);

    if (!booking) {
        req.flash("error", "Booking not found.");
        return res.redirect("/bookings");
    }

    if (booking.status === "cancelled") {
        req.flash("error", "This booking is already cancelled.");
        return res.redirect("/bookings");
    }

    booking.status = "cancelled";
    await booking.save();

    req.flash("success", "Booking cancelled successfully.");
    res.redirect("/bookings");
};
