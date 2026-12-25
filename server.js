import 'dotenv/config';
import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { route as index } from './routes/index.js';
import { dataOverview } from './routes/data-overview.js';
import { about } from './routes/about.js';
import { route as evidence } from './routes/evidence.js';
import { route as addressSearch } from './routes/address-search.js';
import { route as meilisearchKey } from './routes/meilisearch-api-key.js';
import { route as voteCountJson } from './routes/vote-counts.js';
import { route as climateKeyMessages } from './routes/climate-key-messages.js';

export function createApp() {
    const app = express();
    const root = path.dirname(fileURLToPath(import.meta.url));
    app.disable('x-powered-by');
    app.set('views', path.join(root, 'views'));
    app.set('view engine', 'ejs');
    app.use((_req, res, next) => {
        res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' });
        next();
    });
    app.use(express.static(path.join(root, 'public'), { maxAge: '1h', etag: true }));
    app.get('/healthz', (_req, res) => res.json({ status: 'ok', mode: process.env.USETESTDATA === 'true' ? 'demo' : 'live' }));
    app.use('/', index);
    app.use('/data-overview', (req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); }, dataOverview);
    app.use('/about', about);
    app.use('/evidence', evidence);
    app.get('/politics', (_req, res) => res.render('politics'));
    app.get('/other-page', (_req, res) => res.redirect(302, '/about'));
    app.use('/api/addresses', addressSearch);
    app.use('/meilikey', meilisearchKey);
    app.use('/getvotecounts', voteCountJson);
    app.use('/climatekeymessages', climateKeyMessages);
    app.use((_req, res) => res.status(404).render('error', { title: 'Page not found', message: 'The page you were looking for is not available.' }));
    app.use((error, _req, res, next) => {
        if (res.headersSent) return next(error);
        const status = Number.isInteger(error.status) && error.status >= 400 && error.status <= 599 ? error.status : 500;
        // Do not log API credentials, full environment or residential addresses.
        if (status >= 500) console.error(`Request failed (${status}): ${error.name}`);
        res.status(status).render('error', { title: status === 404 ? 'Address not found' : status >= 500 ? 'Something is unavailable' : 'Check your address', message: status === 500 ? 'We could not complete your request. Please try again.' : error.message });
    });
    return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const PORT = Number(process.env.PORT || (process.env.ENV === 'prod' ? process.env.PORTPROD || 8080 : process.env.PORTDEV || 8081));
    if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error('Invalid PORT configuration.');
    createApp().listen(PORT, () => console.log(`MyClimate listening on port ${PORT}`));
}
