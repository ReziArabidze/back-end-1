const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        description: { type: String, default: '', trim: true },
        technologies: { type: [String], default: [] },
        status: { type: String, default: 'In Progress', trim: true },
        link: { type: String, default: '', trim: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model('Project', projectSchema);
