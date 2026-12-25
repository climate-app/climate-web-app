import { readFile } from 'node:fs/promises';
import path from 'node:path';

const endpointMap = {
    getAnnualObservations: 'observations/timeslice/annual/getAnnualObservations',
    getAnnualProjections: 'projections/timeslice/annual/getAnnualProjections',
    getAnnualThresholdObservations: 'observations/threshold/annual/getAnnualThresholdObservations',
    getAnnualThresholdProjections: 'projections/threshold/annual/getAnnualThresholdProjections',
    getAnnualFFDIObservations: 'observations/ffdi/annual/getAnnualFFDI',
    getAnnualFFDIProjections: 'projections/ffdi/annual/getAnnualFFDIProjections'
};

export function createClimateClient({
    host = process.env.INDRA_HOST || 'https://dev.indraweb.io',
    apiKey = process.env.INDRAKEY,
    demo = false,
    fetchImpl = globalThis.fetch,
    timeoutMs = 12000,
    ttlMs = 60 * 60 * 1000,
    maxEntries = 512,
    maxPending = 100,
    fixtureDirectory = path.resolve('data/test-data')
} = {}) {
    const cache = new Map(), pending = new Map();
    async function read(endpoint, params) {
        if (demo) {
            const file = endpoint.split('/').at(-1) + (params.emission ? `-${params.emission}` : '') + '.json';
            return JSON.parse(await readFile(path.join(fixtureDirectory, file), 'utf8'));
        }
        if (!apiKey) throw new Error('Climate data service is not configured.');
        const url = new URL(`${host.replace(/\/$/, '')}/${endpoint}`);
        url.search = new URLSearchParams(params).toString();
        const response = await fetchImpl(url, { headers: { Accept: 'application/json', 'X-API-Key': apiKey }, signal: AbortSignal.timeout(timeoutMs) });
        if (!response.ok) throw new Error(`Climate service returned HTTP ${response.status}.`);
        const payload = await response.json();
        if (!Array.isArray(payload?.data) || !payload.data.length) throw new Error('Climate service returned no data.');
        return payload;
    }
    async function request(endpoint, params) {
        const key = `${endpoint}?${new URLSearchParams(Object.entries(params).sort(([a], [b]) => a.localeCompare(b)))}`;
        const cached = cache.get(key);
        if (cached?.expires > Date.now()) return cached.value;
        if (pending.has(key)) return pending.get(key);
        if (pending.size >= maxPending) throw new Error('Climate service is busy.');
        const promise = read(endpoint, params).then(value => {
            if (cache.size >= maxEntries) cache.delete(cache.keys().next().value);
            cache.set(key, { value, expires: Date.now() + ttlMs });
            return value;
        }).finally(() => pending.delete(key));
        pending.set(key, promise);
        return promise;
    }
    return Object.fromEntries(Object.entries(endpointMap).map(([key, endpoint]) => [key, params => request(endpoint, params)]));
}

export const iwio = createClimateClient();
