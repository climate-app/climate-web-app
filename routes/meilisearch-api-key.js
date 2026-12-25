import express from 'express';
export const route = express.Router();
route.get('/', (_req, res) => res.status(410).json({ error: 'Use the server-side address search endpoint.' }));
