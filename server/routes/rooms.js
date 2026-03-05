const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Room = require('../models/Room');
const auth = require('../middleware/auth');

// Multer Config
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const dir = 'uploads/rooms';
        // Create directory if it doesn't exist
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        cb(null, dir);
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + path.extname(file.originalname)); // unique filename
    }
});

const upload = multer({ storage: storage });

// @route   GET api/rooms
// @desc    Get all rooms (Public or Protected depending on use case. Currently Public for the dashboard demo if no auth token is passed, but in reality could be private)
// @access  Public
router.get('/', async (req, res) => {
    try {
        const rooms = await Room.find().sort({ createdAt: -1 });
        res.json(rooms);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/rooms
// @desc    Add new room
// @access  Private
router.post('/', [auth, upload.single('image')], async (req, res) => {
    try {
        const { roomName, type, pricePerNight, description, amenities } = req.body;
        let parsedAmenities = [];
        if (amenities) {
            parsedAmenities = Array.isArray(amenities) ? amenities : JSON.parse(amenities);
        }

        const newRoom = new Room({
            roomName,
            type,
            pricePerNight,
            description,
            amenities: parsedAmenities,
            imageUrl: req.file ? req.file.path : ''
        });

        const room = await newRoom.save();
        res.json(room);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PUT api/rooms/:id
// @desc    Update room
// @access  Private
router.put('/:id', [auth, upload.single('image')], async (req, res) => {
    try {
        let room = await Room.findById(req.params.id);
        if (!room) return res.status(404).json({ msg: 'Room not found' });

        const updateFields = { ...req.body };
        if (req.file) {
            updateFields.imageUrl = req.file.path;
        }
        if (req.body.amenities) {
            updateFields.amenities = Array.isArray(req.body.amenities) ? req.body.amenities : JSON.parse(req.body.amenities);
        }

        room = await Room.findByIdAndUpdate(req.params.id, { $set: updateFields }, { new: true });
        res.json(room);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   DELETE api/rooms/:id
// @desc    Delete room
// @access  Private
router.delete('/:id', auth, async (req, res) => {
    try {
        const room = await Room.findById(req.params.id);
        if (!room) return res.status(404).json({ msg: 'Room not found' });

        await Room.findByIdAndDelete(req.params.id);
        res.json({ msg: 'Room removed' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PATCH api/rooms/:id/book
// @desc    Mark room as booked manually
// @access  Private
router.patch('/:id/book', auth, async (req, res) => {
    try {
        const room = await Room.findByIdAndUpdate(req.params.id, { $set: { status: 'Booked' } }, { new: true });
        res.json(room);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PATCH api/rooms/:id/available
// @desc    Mark room as available manually
// @access  Private
router.patch('/:id/available', auth, async (req, res) => {
    try {
        const room = await Room.findByIdAndUpdate(req.params.id, { $set: { status: 'Available' } }, { new: true });
        res.json(room);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PATCH api/rooms/:id/maintenance
// @desc    Mark room as under maintenance manually
// @access  Private
router.patch('/:id/maintenance', auth, async (req, res) => {
    try {
        const room = await Room.findByIdAndUpdate(req.params.id, { $set: { status: 'Maintenance' } }, { new: true });
        res.json(room);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
