const express = require('express');
const router = express.Router();
const Room = require('../models/Room');
const Booking = require('../models/Booking');

// @route   GET api/recommendations
// @desc    Get AI recommendations based on booking popularity, price range, and availability
// @access  Public
router.get('/', async (req, res) => {
    try {
        const { maxPrice, type } = req.query;

        // Build base query for available rooms
        let matchQuery = { status: 'Available' };
        if (maxPrice) matchQuery.pricePerNight = { $lte: parseInt(maxPrice) };
        if (type) matchQuery.type = type;

        // AI Logic (simulated)
        // 1. Find the most historically booked room types
        const popularTypesAggr = await Booking.aggregate([
            { $match: { bookingStatus: 'Confirmed' } },
            { $lookup: { from: 'rooms', localField: 'roomId', foreignField: '_id', as: 'room' } },
            { $unwind: '$room' },
            { $group: { _id: "$room.type", count: { $sum: 1 } } },
            { $sort: { count: -1 } }
        ]);

        const popularType = popularTypesAggr.length > 0 ? popularTypesAggr[0]._id : null;

        // If user didn't specify a type, prioritize the historically most popular one
        if (!type && popularType) {
            // Find 2 popular rooms and 1 alternative
            const recommendedPopular = await Room.find({ ...matchQuery, type: popularType }).limit(2);
            const alternatives = await Room.find({ ...matchQuery, type: { $ne: popularType } }).limit(1);

            let finalRecommendations = [...recommendedPopular, ...alternatives];
            if (finalRecommendations.length > 0) return res.json(finalRecommendations);
        }

        // Fallback: Just return highest reviewed or randomly sorted available rooms matching criteria
        const defaultRecommendations = await Room.aggregate([
            { $match: matchQuery },
            { $sample: { size: 3 } } // Randomly select 3 matching rooms simulating a recommender output
        ]);

        res.json(defaultRecommendations);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
