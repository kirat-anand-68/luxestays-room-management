const express = require('express');
const router = express.Router();
const Booking = require('../models/Booking');
const Room = require('../models/Room');
const auth = require('../middleware/auth');

// @route   POST api/bookings
// @desc    Create a new booking and auto-update room status
// @access  Private
router.post('/', auth, async (req, res) => {
    try {
        const { guestName, guestEmail, guestPhone, roomId, checkInDate, checkOutDate, totalPrice } = req.body;

        // Check if room is available
        const room = await Room.findById(roomId);
        if (!room) {
            return res.status(404).json({ msg: 'Room not found' });
        }
        if (room.status !== 'Available') {
            return res.status(400).json({ msg: 'Room is currently not available' });
        }

        const booking = new Booking({
            guestName, guestEmail, guestPhone, roomId, checkInDate, checkOutDate, totalPrice, bookingStatus: 'Confirmed'
        });

        await booking.save();

        // Automatically update room to Booked
        room.status = 'Booked';
        await room.save();

        res.json(booking);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/bookings
// @desc    Get all bookings
// @access  Private
router.get('/', auth, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const startIndex = (page - 1) * limit;

        const bookings = await Booking.find()
            .populate('roomId', ['roomName', 'type']) // fetch room details
            .sort({ createdAt: -1 })
            .skip(startIndex)
            .limit(limit);

        const total = await Booking.countDocuments();

        res.json({
            data: bookings,
            pagination: {
                total,
                page,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/bookings/:id
// @desc    Get booking by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id).populate('roomId', ['roomName']);
        if (!booking) return res.status(404).json({ msg: 'Booking not found' });
        res.json(booking);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PATCH api/bookings/:id/cancel
// @desc    Cancel a booking and free the room
// @access  Private
router.patch('/:id/cancel', auth, async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) return res.status(404).json({ msg: 'Booking not found' });

        booking.bookingStatus = 'Cancelled';
        await booking.save();

        // Free the room
        await Room.findByIdAndUpdate(booking.roomId, { $set: { status: 'Available' } });

        res.json(booking);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   DELETE api/bookings/:id
// @desc    Delete a booking completely
// @access  Private
router.delete('/:id', auth, async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) return res.status(404).json({ msg: 'Booking not found' });

        if (booking.bookingStatus !== 'Cancelled') {
            // Free room if not already cancelled
            await Room.findByIdAndUpdate(booking.roomId, { $set: { status: 'Available' } });
        }

        await Booking.findByIdAndDelete(req.params.id);
        res.json({ msg: 'Booking deleted' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
