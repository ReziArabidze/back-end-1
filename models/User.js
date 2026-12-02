const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        role: { type: String, default: '', trim: true },
        email: { type: String, default: '', trim: true },
        bio: { type: String, default: '', trim: true },
        location: { type: String, default: '', trim: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
