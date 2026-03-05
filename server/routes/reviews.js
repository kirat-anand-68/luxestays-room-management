const express = require('express');
const router = express.Router();
const Review = require('../models/Review');
const auth = require('../middleware/auth');

// @route   GET /api/reviews/:roomId
// @desc    Get all reviews for a room
// @access  Public
router.get('/:roomId', async (req, res) => {
    try {
        const reviews = await Review.find({ roomId: req.params.roomId }).sort({ createdAt: -1 });
        res.json(reviews);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST /api/reviews
// @desc    Create a review for a room
// @access  Private (Admin can add reviews or Guest)
router.post('/', async (req, res) => {
    try {
        const { roomId, guestName, rating, comment } = req.body;

        const newReview = new Review({
            roomId,
            guestName,
            rating,
            comment
        });

        const review = await newReview.save();
        res.json(review);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   DELETE /api/reviews/:id
// @desc    Delete a review
// @access  Private
router.delete('/:id', auth, async (req, res) => {
    try {
        const review = await Review.findById(req.params.id);

        if (!review) {
            return res.status(404).json({ msg: 'Review not found' });
        }

        await review.deleteOne();
        res.json({ msg: 'Review removed' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
