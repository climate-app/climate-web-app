import { readFile } from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import { dataDirectory } from '../backend-functions/getAddressMetadata.js';
export const route = express.Router();
route.get('/', async (_req, res) => {
    try { res.json(JSON.parse(await readFile(path.join(dataDirectory(), 'climate-key-messages-subcluster.json'), 'utf8'))); }
    catch { res.status(503).json({ error: 'Regional climate summaries are temporarily unavailable.' }); }
});
