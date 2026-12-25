import { validateAddressId } from './getAddressMetadata.js';
const fields = ['ADDRESS_SITE_NAME','BUILDING_NAME','FLAT_TYPE','FLAT_NUMBER','LEVEL_TYPE','LEVEL_NUMBER','NUMBER_FIRST','NUMBER_LAST','STREET_NAME','STREET_TYPE','STREET_SUFFIX','LOCALITY_NAME','STATE','POSTCODE'];
export async function searchAddresses(query, { fetchImpl = globalThis.fetch, key = process.env.SEARCHKEY, host = process.env.SEARCH_HOST || 'https://www.myclimate.com.au/address' } = {}) {
    if (typeof query !== 'string' || query.trim().length < 3 || query.trim().length > 160) return [];
    if (!key) throw new Error('Address service is not configured.');
    const response = await fetchImpl(`${host.replace(/\/$/, '')}/indexes/addresses2/search`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({ q: query.trim(), limit: 7 }), signal: AbortSignal.timeout(7000)
    });
    if (!response.ok) throw new Error('Address search failed.');
    const payload = await response.json();
    if (!Array.isArray(payload?.hits)) throw new Error('Address search returned an invalid response.');
    return payload.hits.flatMap(hit => {
        try { validateAddressId(hit.id); } catch { return []; }
        const label = (hit.ADDRESS_LABEL || fields.map(field => hit[field] ?? '').join(' ')).toString().trim().replace(/\s+/g, ' ');
        return label ? [{ id: hit.id, label }] : [];
    });
}
