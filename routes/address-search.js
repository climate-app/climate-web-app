import express from 'express';
import { searchAddresses } from '../backend-functions/addressSearch.js';
export const route = express.Router();
let active = 0;
const limit = 24;
const cache = new Map();
route.post('/', express.json({ limit: '2kb' }), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (process.env.USETESTDATA === 'true') return res.status(503).json({ error: 'Address search is unavailable in demo mode. Try the sample report.' });
    const query = req.body?.q;
    if (typeof query !== 'string' || query.trim().length < 3 || query.length > 160) return res.status(400).json({ error: 'Enter at least three characters.' });
    const cacheKey = query.trim().toLowerCase();
    const existing = cache.get(cacheKey);
    if (existing?.expires > Date.now()) return res.json({ results: existing.results });
    if (active >= limit) return res.status(429).json({ error: 'Address search is busy. Try again shortly.' });
    active++;
    try {
        const results = await searchAddresses(query);
        if (cache.size >= 256) cache.delete(cache.keys().next().value);
        cache.set(cacheKey, { results, expires: Date.now() + 60_000 });
        res.json({ results });
    } catch {
        res.status(503).json({ error: 'Address search is temporarily unavailable. You can still explore the sample report.' });
    } finally { active--; }
});
