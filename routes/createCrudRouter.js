const express = require('express');
const mongoose = require('mongoose');

/**
 * Validates and normalizes a single field value against its rule.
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

    if (!Array.isArray(value) || !value.every((entry) => typeof entry === 'string')) {
        return { error: `Field "${key}" must be an array of strings.` };
    }
    return { value: value.map((entry) => entry.trim()) };
}

/**
 * Builds a complete payload for POST/PUT from field rules and request body.
 * @param {Record<string, { type: 'string'|'array', required?: boolean, default?: unknown }>} fields
 * @param {unknown} body
 * @returns {{ data?: Record<string, unknown>, error?: string }}
 */
function buildFullPayload(fields, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { error: 'Request body must be a JSON object.' };
    }

    const data = {};
    for (const [key, rule] of Object.entries(fields)) {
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
 * @param {Record<string, { type: 'string'|'array', required?: boolean, default?: unknown }>} fields
 * @param {unknown} body
 * @returns {{ data?: Record<string, unknown>, error?: string }}
 */
function buildPartialPayload(fields, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { error: 'Request body must be a JSON object.' };
    }

    const data = {};
    for (const [key, rule] of Object.entries(fields)) {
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
 * Creates an Express router backed by a Mongoose model with GET, POST, PUT, PATCH, and DELETE endpoints.
 * @param {{ name: string, model: import('mongoose').Model<any>, fields: Record<string, { type: 'string'|'array', required?: boolean, default?: unknown }> }} config
 */
function createCrudRouter({ name, model, fields }) {
    const router = express.Router();

    // GET all
    router.get('/', async (req, res, next) => {
        try {
            const items = await model.find();
            return res.json(items);
        } catch (err) {
            return next(err);
        }
    });

    // GET by ID
    router.get('/:id', async (req, res, next) => {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({ error: `Invalid ${name} ID.` });
            }

            const item = await model.findById(req.params.id);
            if (!item) {
                return res.status(404).json({ error: `${name} not found.` });
            }

            return res.json(item);
        } catch (err) {
            return next(err);
        }
    });

    // POST (Create)
    router.post('/', async (req, res, next) => {
        try {
            const { data, error } = buildFullPayload(fields, req.body);
            if (error) {
                return res.status(400).json({ error });
            }

            const created = await model.create(data);
            return res.status(201).json(created);
        } catch (err) {
            return next(err);
        }
    });

    // PUT (Full update)
    router.put('/:id', async (req, res, next) => {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({ error: `Invalid ${name} ID.` });
            }

            const { data, error } = buildFullPayload(fields, req.body);
            if (error) {
                return res.status(400).json({ error });
            }

            const updated = await model.findByIdAndUpdate(req.params.id, data, {
                returnDocument: 'after',
                runValidators: true
            });
            if (!updated) {
                return res.status(404).json({ error: `${name} not found.` });
            }

            return res.json(updated);
        } catch (err) {
            return next(err);
        }
    });

    // PATCH (Partial update)
    router.patch('/:id', async (req, res, next) => {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({ error: `Invalid ${name} ID.` });
            }

            const { data, error } = buildPartialPayload(fields, req.body);
            if (error) {
                return res.status(400).json({ error });
            }

            const updated = await model.findByIdAndUpdate(
                req.params.id,
                { $set: data },
                { returnDocument: 'after', runValidators: true }
            );
            if (!updated) {
                return res.status(404).json({ error: `${name} not found.` });
            }

            return res.json(updated);
        } catch (err) {
            return next(err);
        }
    });

    // DELETE
    router.delete('/:id', async (req, res, next) => {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({ error: `Invalid ${name} ID.` });
            }

            const deleted = await model.findByIdAndDelete(req.params.id);
            if (!deleted) {
                return res.status(404).json({ error: `${name} not found.` });
            }

            return res.json({ message: `${name} deleted successfully.`, deleted });
        } catch (err) {
            return next(err);
        }
    });

    return router;
}

module.exports = createCrudRouter;
