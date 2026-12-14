const mongoose = require('mongoose');

const MilkySchema = new mongoose.Schema({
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
    },
    MemberName: {
        type: String,
    },
});

module.exports = mongoose.model('Milky', MilkySchema);
