const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        description: { type: String, default: '', trim: true },
        status: { type: String, default: 'Pending', trim: true },
        priority: { type: String, default: 'Medium', trim: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model('Task', taskSchema);
