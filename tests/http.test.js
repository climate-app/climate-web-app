import { test } from 'node:test';
import assert from 'node:assert/strict';
let appModule;
try { appModule = await import('../server.js'); } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND' || !/package '(express|ejs|dotenv)'/.test(error.message)) throw error;
}

test('HTTP routes render home, sample report, errors and guard secret endpoint', { skip: !appModule && !process.env.CI ? 'Application dependencies not installed' : false }, async () => {
    assert.ok(appModule, 'CI must install dependencies before testing');
    const server = appModule.createApp().listen(0, '127.0.0.1');
    try {
        await new Promise((resolve, reject) => { server.on('listening', resolve); server.on('error', reject); });
        const base = `http://127.0.0.1:${server.address().port}`;
        const home = await fetch(base); assert.equal(home.status, 200); assert.match(await home.text(), /Explore a sample report/);
        const demo = await fetch(`${base}/data-overview?address=demo`); assert.equal(demo.status, 200); const html = await demo.text();
        assert.match(html, /Sample data only/); assert.match(html, /2016–2045/); assert.match(html, /Fire weather days/); assert.match(html, /Model means/); assert.doesNotMatch(html, /2050 projection/);
        assert.equal((await fetch(`${base}/data-overview`)).status, 400);
        const key = await fetch(`${base}/meilikey`); assert.equal(key.status, 410); assert.doesNotMatch(await key.text(), /fixture-key/);
        assert.equal((await fetch(`${base}/printEnv`)).status, 404);
        assert.equal((await fetch(`${base}/evidence`)).status, 200);
        assert.equal((await fetch(`${base}/politics`)).status, 200);
        assert.equal((await fetch(`${base}/api/addresses`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: '{"q":"a"}' })).status, 400);
    } finally { await new Promise(resolve => server.close(resolve)); }
});
