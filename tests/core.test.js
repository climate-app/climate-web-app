import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getAddressMetadata, validateAddressId } from '../backend-functions/getAddressMetadata.js';
import { searchAddresses } from '../backend-functions/addressSearch.js';
import { createClimateClient } from '../backend-functions/indrawebIO.js';
import { annualSeries, summariseProjection, createDataOverviewBoxData } from '../backend-functions/indrawebWrangle.js';
import { buildClimateReport } from '../backend-functions/climateReport.js';

test('address IDs must be plain known-format strings', () => {
    assert.equal(validateAddressId('GANSW12345'), 'GANSW12345');
    for (const value of [undefined, ['GANSW12345'], {}, '', 'GANSW 12', 'abc;', 'A'.repeat(40)]) assert.throws(() => validateAddressId(value), { status: 400 });
});

test('address lookup finds exact ID and validates coordinates and missing rows', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'myclimate-address-'));
    try {
        await writeFile(path.join(dir, 'address-id-coordinates-mp-id-gnaf-core-columns.csv'), 'GANSW12345X,-33.1,151.2,44\nGANSW12345,-33.2,151.1,42\nGANSW98765,,151,55\n');
        await writeFile(path.join(dir, 'address-id-labels-nsw.psv'), 'GANSW12345X|Other sample address\nGANSW12345|Sample address\nGANSW98765|Invalid sample coordinates\n');
        assert.deepEqual(await getAddressMetadata('GANSW12345', dir), { id: 'GANSW12345', LATITUDE: -33.2, LONGITUDE: 151.1, MP_ID: '42', label: 'Sample address' });
        await assert.rejects(getAddressMetadata('GANSW00000', dir), { status: 404 });
        await assert.rejects(getAddressMetadata('GANSW98765', dir), { status: 422 });
    } finally { await rm(dir, { recursive: true, force: true }); }
});

test('address search sends credentials server-side and limits returned fields', async () => {
    const result = await searchAddresses('Test Road', { key: 'fixture-key', host: 'https://example.test/address', fetchImpl: async (url, options) => {
        assert.equal(url, 'https://example.test/address/indexes/addresses2/search');
        assert.equal(options.headers.Authorization, 'Bearer fixture-key');
        assert.equal(JSON.parse(options.body).q, 'Test Road');
        return { ok: true, json: async () => ({ hits: [{ id: 'GANSW12345', ADDRESS_LABEL: 'Test   Road', PRIVATE: 'not-returned' }, { id: 'invalid!' }] }) };
    } });
    assert.deepEqual(result, [{ id: 'GANSW12345', label: 'Test Road' }]);
    assert.deepEqual(await searchAddresses('a'), []);
});

test('climate client deduplicates concurrent calls, caches success and retries failures', async () => {
    let calls = 0;
    const client = createClimateClient({ apiKey: 'test', fetchImpl: async () => { calls++; return { ok: true, json: async () => ({ data: [{ year: 2000, value: 12 }] }) }; } });
    const query = { lat: -33, lon: 151, variable: 'tavg' };
    const values = await Promise.all([client.getAnnualObservations(query), client.getAnnualObservations(query)]);
    assert.deepEqual(values[0], values[1]); assert.equal(calls, 1);
    await client.getAnnualObservations({ variable: 'tavg', lon: 151, lat: -33 }); assert.equal(calls, 1);
    let failedCalls = 0;
    const failure = createClimateClient({ apiKey: 'test', fetchImpl: async () => { failedCalls++; return { ok: false, status: 503 }; } });
    await assert.rejects(failure.getAnnualObservations(query)); await assert.rejects(failure.getAnnualObservations(query)); assert.equal(failedCalls, 2);
});

test('climate client supplies a real timeout signal', async () => {
    const client = createClimateClient({ apiKey: 'test', timeoutMs: 15, fetchImpl: async (_url, { signal }) => new Promise((resolve, reject) => { const keepAlive = setTimeout(() => resolve({ ok: false, status: 500 }), 100); signal.addEventListener('abort', () => { clearTimeout(keepAlive); reject(signal.reason); }, { once: true }); }) });
    await assert.rejects(client.getAnnualObservations({}), { name: 'TimeoutError' });
});

test('missing, blank and invalid values do not become zero', () => {
    assert.deepEqual(annualSeries([{ year: 2020, value: null }, { year: 2022, value: ' ' }, { year: 2021, value: '0' }, { year: 2023, value: 'bad' }]), [{ year: 2021, value: 0 }]);
    assert.equal(createDataOverviewBoxData('Test', '°C', { data: [] }, [null, null]), null);
});

test('projection model means use shared years and calculate uncertainty before rounding', () => {
    const payload = { data: [{ model: 'A', yearValue: [{ year: 2016, value: 10 }, { year: 2017, value: 12 }, { year: 2018, value: 99 }] }, { model: 'B', yearValue: [{ year: 2016, value: 14 }, { year: 2017, value: 16 }] }] };
    const result = summariseProjection(payload);
    assert.deepEqual(result.period, { start: 2016, end: 2017, count: 2 });
    assert.equal(result.mean, 13); assert.equal(result.min, 11); assert.equal(result.max, 15); assert.equal(result.modelCount, 2);
    const row = createDataOverviewBoxData('Test', '°C', { data: [{ year: 2000, value: 10.04 }] }, [payload, null]);
    assert.equal(row.change45, '+3.0'); assert.equal(row.change85, 'Unavailable'); assert.equal(row.future85, 'Unavailable');
});

test('repository demo data generates three available indicators with actual periods', async () => {
    const report = await buildClimateReport({}, { demo: true });
    assert.equal(report.available, true); assert.equal(report.partial, false); assert.equal(report.data.length, 3);
    assert.equal(report.data[0].historicalPeriod.start, 2000); assert.equal(report.data[0].scenarios[0].period.end, 2045);
    assert.equal(report.data[0].scenarios[0].modelCount, 8); assert.equal(report.data[2].scenarios[0].modelCount, 16);
    for (const row of report.data) assert.ok(row.data.every(series => series.every(point => Number.isFinite(point.value))));
});

test('one unavailable climate series does not blank out the entire report', async () => {
    const client = createClimateClient({ demo: true });
    client.getAnnualFFDIProjections = async () => { throw Error('unavailable'); };
    const report = await buildClimateReport({}, { demo: true, client });
    assert.equal(report.available, true); assert.equal(report.partial, true); assert.equal(report.data[2].available, true); assert.equal(report.data[2].future45, 'Unavailable');
});
