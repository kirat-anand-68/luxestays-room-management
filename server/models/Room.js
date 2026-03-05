const mongoose = require('mongoose');

const RoomSchema = new mongoose.Schema({
    roomName: {
        type: String,
        required: true,
        trim: true
    },
    type: {
        type: String,
        enum: ['Studio', 'Suite', 'Standard', 'Deluxe', 'Apartment'],
        required: true
    },
    pricePerNight: {
        type: Number,
        required: true,
        min: 0
    },
    status: {
        type: String,
        enum: ['Available', 'Booked', 'Maintenance'],
        default: 'Available'
    },
    description: {
        type: String
    },
    amenities: [{
        type: String
    }],
    imageUrl: {
        type: String, // Store the path to the uploaded image
        default: ''
    }
}, { timestamps: true });

module.exports = mongoose.model('Room', RoomSchema);
