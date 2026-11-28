const express = require('express');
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

// მონაცემები (Mock Data)
const users = [
    {
        id: 1,
        name: "ზურა",
        role: "Full Stack Developer",
        email: "zura@example.com",
        bio: "ვებ-დეველოპერი, რომელიც მუშაობს Node.js, Express და React ტექნოლოგიებზე.",
        location: "თბილისი, საქართველო"
    }
];

const projects = [
    {
        id: 1,
        title: "E-Commerce Website",
        description: "ონლაინ მაღაზია პროდუქტების კატალოგით, კალათით და გადახდის სისტემით.",
        technologies: ["React", "Node.js", "Express", "MongoDB"],
        status: "Completed",
        link: "https://github.com/example/ecommerce"
    },
    {
        id: 2,
        title: "Task Management App",
        description: "დავალებების მართვის აპლიკაცია (Kanban დაფა და სტატუსები).",
        technologies: ["React", "Express", "PostgreSQL"],
        status: "In Progress",
        link: "https://github.com/example/task-manager"
    },
    {
        id: 3,
        title: "Personal Portfolio",
        description: "პერსონალური პორტფოლიოს ვებსაიტი პროექტებისა და გამოცდილების წარმოსაჩენად.",
        technologies: ["JavaScript", "HTML5", "CSS3"],
        status: "Completed",
        link: "https://github.com/example/portfolio"
    }
];

const skills = [
    { id: 1, category: "Frontend", items: ["HTML5", "CSS3", "JavaScript", "React"] },
    { id: 2, category: "Backend", items: ["Node.js", "Express.js", "REST API"] },
    { id: 3, category: "Databases & Tools", items: ["MongoDB", "PostgreSQL", "Git", "GitHub"] }
];

/**
 * Parses and validates a positive integer route ID parameter.
 * @param {string} rawId
 * @returns {number|null}
 */
function parseId(rawId) {
    if (!/^\d+$/.test(rawId)) {
        return null;
    }
    const id = Number(rawId);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * Validates and normalizes a single field value against its schema rule.
 * @param {string} key
 * @param {unknown} value
 * @param {{ type: 'string'|'array', required?: boolean }} rule
 * @returns {{ value?: unknown, error?: string }}
 */
function validateField(key, value, rule) {
    if (rule.type === 'string') {
        if (typeof value !== 'string') {
            return { error: `Field "${key}" must be a string.` };
        }
        const trimmed = value.trim();
        if (rule.required && !trimmed) {
            return { error: `Field "${key}" cannot be empty.` };
        }
        return { value: trimmed };
    }

    if (!Array.isArray(value)) {
        return { error: `Field "${key}" must be an array.` };
    }
    return { value: [...value] };
}

/**
 * Builds a complete payload for POST/PUT from schema defaults and request body.
 * @param {Record<string, { type: 'string'|'array', required?: boolean, default?: unknown }>} schema
 * @param {unknown} body
 * @returns {{ data?: Record<string, unknown>, error?: string }}
 */
function buildFullPayload(schema, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { error: 'Request body must be a JSON object.' };
    }

    const data = {};
    for (const [key, rule] of Object.entries(schema)) {
        const hasKey = Object.prototype.hasOwnProperty.call(body, key) && body[key] !== undefined;
        if (!hasKey) {
            if (rule.required) {
                return { error: `Field "${key}" is required.` };
            }
            data[key] = Array.isArray(rule.default) ? [...rule.default] : rule.default;
            continue;
        }

        const result = validateField(key, body[key], rule);
        if (result.error) {
            return { error: result.error };
        }
        data[key] = result.value;
    }

    return { data };
}

/**
 * Builds a partial payload for PATCH containing only valid fields from request body.
 * @param {Record<string, { type: 'string'|'array', required?: boolean, default?: unknown }>} schema
 * @param {unknown} body
 * @returns {{ data?: Record<string, unknown>, error?: string }}
 */
function buildPartialPayload(schema, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { error: 'Request body must be a JSON object.' };
    }

    const data = {};
    for (const [key, rule] of Object.entries(schema)) {
        if (!Object.prototype.hasOwnProperty.call(body, key) || body[key] === undefined) {
            continue;
        }
        const result = validateField(key, body[key], rule);
        if (result.error) {
            return { error: result.error };
        }
        data[key] = result.value;
    }

    if (Object.keys(data).length === 0) {
        return { error: 'Provide at least one valid field to update.' };
    }

    return { data };
}

/**
 * Creates an Express router with GET, POST, PUT, PATCH, and DELETE endpoints.
 * @param {{ name: string, items: Array<Record<string, unknown>>, schema: Record<string, { type: 'string'|'array', required?: boolean, default?: unknown }> }} config
 */
function createCrudRouter({ name, items, schema }) {
    const router = express.Router();
    let nextId = items.reduce((max, item) => Math.max(max, item.id), 0) + 1;

    // GET all
    router.get('/', (req, res) => {
        res.json(items);
    });

    // GET by ID
    router.get('/:id', (req, res) => {
        const id = parseId(req.params.id);
        if (id === null) {
            return res.status(400).json({ error: `Invalid ${name} ID.` });
        }

        const item = items.find((entry) => entry.id === id);
        if (!item) {
            return res.status(404).json({ error: `${name} not found.` });
        }

        return res.json(item);
    });

    // POST (Create)
    router.post('/', (req, res) => {
        const { data, error } = buildFullPayload(schema, req.body);
        if (error) {
            return res.status(400).json({ error });
        }

        const created = { id: nextId++, ...data };
        items.push(created);
        return res.status(201).json(created);
    });

    // PUT (Full update)
    router.put('/:id', (req, res) => {
        const id = parseId(req.params.id);
        if (id === null) {
            return res.status(400).json({ error: `Invalid ${name} ID.` });
        }

        const index = items.findIndex((entry) => entry.id === id);
        if (index === -1) {
            return res.status(404).json({ error: `${name} not found.` });
        }

        const { data, error } = buildFullPayload(schema, req.body);
        if (error) {
            return res.status(400).json({ error });
        }

        const updated = { id, ...data };
        items[index] = updated;
        return res.json(updated);
    });

    // PATCH (Partial update)
    router.patch('/:id', (req, res) => {
        const id = parseId(req.params.id);
        if (id === null) {
            return res.status(400).json({ error: `Invalid ${name} ID.` });
        }

        const index = items.findIndex((entry) => entry.id === id);
        if (index === -1) {
            return res.status(404).json({ error: `${name} not found.` });
        }

        const { data, error } = buildPartialPayload(schema, req.body);
        if (error) {
            return res.status(400).json({ error });
        }

        items[index] = { ...items[index], ...data };
        return res.json(items[index]);
    });

    // DELETE
    router.delete('/:id', (req, res) => {
        const id = parseId(req.params.id);
        if (id === null) {
            return res.status(400).json({ error: `Invalid ${name} ID.` });
        }

        const index = items.findIndex((entry) => entry.id === id);
        if (index === -1) {
            return res.status(404).json({ error: `${name} not found.` });
        }

        const [deleted] = items.splice(index, 1);
        return res.json({ message: `${name} deleted successfully.`, deleted });
    });

    return router;
}

// მთავარი როუტი
app.get('/', (req, res) => {
    res.send('Server is running!');
});

// 1. მომხმარებლის (User) CRUD მეთოდები
app.use(
    ['/user', '/api/user'],
    createCrudRouter({
        name: 'User',
        items: users,
        schema: {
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
        items: projects,
        schema: {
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
        items: skills,
        schema: {
            category: { type: 'string', required: true },
            items: { type: 'array', default: [] }
        }
    })
);

app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
});