import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import path from 'node:path';

const execFileAsync = promisify(execFile);
const cache = new Map();
const CACHE_LIMIT = 2000;
const CACHE_TTL = 15 * 60 * 1000;
export const dataDirectory = () => path.resolve(process.env.DATA_DIR || 'data');

export class AddressError extends Error {
    constructor(message, status = 400) { super(message); this.status = status; }
}

export function validateAddressId(id) {
    if (typeof id !== 'string' || !/^[A-Z0-9]{5,32}$/.test(id)) {
        throw new AddressError('Select a valid address from the search results.');
    }
    return id;
}

// Read only the matching first column. Never concatenate user input into a shell command.
export async function findAddressRow(file, id, delimiter) {
    validateAddressId(id);
    const prefix = `${id}${delimiter}`;
    if (process.platform !== 'win32') {
        try {
            const { stdout } = await execFileAsync('grep', ['-m', '1', '-E', `^${id}${delimiter === '|' ? '\\|' : ','}`, file], {
                encoding: 'utf8', timeout: 10000, maxBuffer: 64 * 1024
            });
            const line = stdout.trimEnd();
            if (line.startsWith(prefix)) return line;
        } catch (error) {
            if (error.code === 1) return null;
            if (error.code !== 'ENOENT') throw new AddressError('Address data is temporarily unavailable.', 503);
        }
    }
    const stream = createReadStream(file, { encoding: 'utf8' });
    const lines = createInterface({ input: stream, crlfDelay: Infinity });
    try {
        for await (const line of lines) if (line.startsWith(prefix)) return line;
        return null;
    } catch {
        throw new AddressError('Address data is temporarily unavailable.', 503);
    } finally { lines.close(); stream.destroy(); }
}

export async function getAddressMetadata(id, directory = dataDirectory()) {
    validateAddressId(id);
    const cacheKey = `${directory}:${id}`;
    const existing = cache.get(cacheKey);
    if (existing?.expires > Date.now()) return existing.value;
    const [coordinates, labelRow] = await Promise.all([
        findAddressRow(path.join(directory, 'address-id-coordinates-mp-id-gnaf-core-columns.csv'), id, ','),
        findAddressRow(path.join(directory, 'address-id-labels-nsw.psv'), id, '|')
    ]);
    if (!coordinates || !labelRow) throw new AddressError('This address is not in our current coverage area.', 404);
    const [, latitude, longitude, mp] = coordinates.split(',');
    const LATITUDE = Number(latitude), LONGITUDE = Number(longitude);
    if (!latitude?.trim() || !longitude?.trim() || !Number.isFinite(LATITUDE) || !Number.isFinite(LONGITUDE) || Math.abs(LATITUDE) > 90 || Math.abs(LONGITUDE) > 180) {
        throw new AddressError('Coordinates for this address are unavailable.', 422);
    }
    const value = { id, LATITUDE, LONGITUDE, MP_ID: mp?.trim(), label: labelRow.slice(id.length + 1).trim() };
    if (!value.label) throw new AddressError('Address label is unavailable.', 422);
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
    cache.set(cacheKey, { value, expires: Date.now() + CACHE_TTL });
    return value;
}

// Existing helper callers can migrate to the single asynchronous lookup.
export const addressGet = {
    CoordsMP: getAddressMetadata,
    Label: async id => { const { label } = await getAddressMetadata(id); return { id, label }; }
};
