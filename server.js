require('dotenv').config();
const express = require('express');
const connectDB = require('./config/db');
const createCrudRouter = require('./routes/createCrudRouter');
const User = require('./models/User');
const Project = require('./models/Project');
const Skill = require('./models/Skill');
const Task = require('./models/Task');

const app = express();
const port = process.env.PORT || 3001;

// JSON პარსინგის middleware
app.use(express.json());

// არასწორი JSON ფორმატის დამუშავება
app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({ error: 'Invalid JSON payload.' });
    }
    return next(err);
});

// ლოგირების middleware (უნდა იყოს როუტებამდე, რომ ყველა რექვესთზე იმუშაოს)
app.use((req, res, next) => {
    const time = new Date().toISOString();
    console.log(`[${time}] ${req.method} ${req.originalUrl}`);
    next();
});

// მთავარი როუტი
app.get('/', (req, res) => {
    res.send('Server is running!');
});

// 1. მომხმარებლების (Users) CRUD მეთოდები
app.use(
    ['/user', '/users', '/api/user', '/api/users'],
    createCrudRouter({
        name: 'User',
        model: User,
        fields: {
            name: { type: 'string', required: true },
            role: { type: 'string', default: '' },
            email: { type: 'string', default: '' },
            bio: { type: 'string', default: '' },
            location: { type: 'string', default: '' }
        }
    })
);

// 2. პროექტების (Projects) CRUD მეთოდები
app.use(
    ['/projects', '/api/projects'],
    createCrudRouter({
        name: 'Project',
        model: Project,
        fields: {
            title: { type: 'string', required: true },
            description: { type: 'string', default: '' },
            technologies: { type: 'array', default: [] },
            status: { type: 'string', default: 'In Progress' },
            link: { type: 'string', default: '' }
        }
    })
);

// 3. უნარების (Skills) CRUD მეთოდები
app.use(
    ['/skills', '/api/skills'],
    createCrudRouter({
        name: 'Skill',
        model: Skill,
        fields: {
            category: { type: 'string', required: true },
            items: { type: 'array', default: [] }
        }
    })
);

// 4. დავალებების (Tasks) CRUD მეთოდები
app.use(
    ['/tasks', '/api/tasks'],
    createCrudRouter({
        name: 'Task',
        model: Task,
        fields: {
            title: { type: 'string', required: true },
            description: { type: 'string', default: '' },
            status: { type: 'string', default: 'Pending' },
            priority: { type: 'string', default: 'Medium' }
        }
    })
);

// შეცდომების დამუშავების middleware
app.use((err, req, res, next) => {
    if (err.name === 'ValidationError' || err.name === 'CastError') {
        return res.status(400).json({ error: err.message });
    }
    console.error('Unhandled server error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
});

async function startServer() {
    await connectDB();
    app.listen(port, () => {
        console.log(`Server listening on port ${port}`);
    });
}

startServer();
