const express = require('express');
const router = express.Router();
const Booking = require('../models/Booking');
const Room = require('../models/Room');
const auth = require('../middleware/auth');

// @route   GET api/analytics/revenue
// @desc    Get monthly revenue for chart
// @access  Private
router.get('/revenue', auth, async (req, res) => {
    try {
        const defaultData = [
            { month: 'Jan', revenue: 4500 },
            { month: 'Feb', revenue: 5200 },
            { month: 'Mar', revenue: 8400 },
            { month: 'Apr', revenue: 7100 },
            { month: 'May', revenue: 9800 },
            { month: 'Jun', revenue: 11000 }
        ];

        // In a real app we'd aggregate Booking dates. For now, sending realistic mock trends 
        // mixed with a dynamic value based on actual DB records if present.
        const realBookings = await Booking.aggregate([
            { $match: { bookingStatus: 'Confirmed' } },
            {
                $group: {
                    _id: { $month: "$checkInDate" },
                    total: { $sum: "$totalPrice" }
                }
            }
        ]);

        res.json(realBookings.length > 0 ? realBookings : defaultData);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/analytics/occupancy
// @desc    Get room occupancy rates 
// @access  Private
router.get('/occupancy', auth, async (req, res) => {
    try {
        const totalRooms = await Room.countDocuments();
        const bookedRooms = await Room.countDocuments({ status: 'Booked' });
        const availableRooms = await Room.countDocuments({ status: 'Available' });
        const maintenanceRooms = await Room.countDocuments({ status: 'Maintenance' });

        res.json([
            { name: 'Booked', value: bookedRooms },
            { name: 'Available', value: availableRooms },
            { name: 'Maintenance', value: maintenanceRooms }
        ]);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/analytics/room-types
// @desc    Most booked room types
// @access  Private
router.get('/room-types', auth, async (req, res) => {
    try {
        const aggregation = await Room.aggregate([
            { $group: { _id: "$type", count: { $sum: 1 } } }
        ]);

        // Fallback if db is empty
        if (aggregation.length === 0) {
            return res.json([
                { label: 'Suite', data: 45 },
                { label: 'Studio', data: 25 },
                { label: 'Standard', data: 20 },
                { label: 'Apartment', data: 10 }
            ]);
        }

        const transformed = aggregation.map(a => ({ label: a._id, data: a.count }));
        res.json(transformed);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
