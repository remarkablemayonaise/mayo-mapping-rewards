const mongoose = require('mongoose');

const EinsteinSchema = new mongoose.Schema({
    StellarAddy: {
        type: String,
        required: true,
    },
    Earned: {
        type: Number,
        default: 0,
    },
    Received: {
        type: Number,
        default: 0,
    },
    MemberName: {
        type: String,
    },
    apiID: {
        type: Number,
    }
});

module.exports = mongoose.model('Einstein', EinsteinSchema);
