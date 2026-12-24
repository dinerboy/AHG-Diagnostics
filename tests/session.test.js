'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { fixtureProvider, vehicleProvider } = require('../apps/ahg_diagnostics/providers');
const { Scanner, normalizeFaults } = require('../apps/ahg_diagnostics/scanner');
const { Session } = require('../apps/ahg_diagnostics/session');
const { openStorage, limits } = require('../apps/ahg_diagnostics/storage');

const log = { warn() {} };
const manifest = require('../apps/ahg_diagnostics/app.json');

function scan(provider, id, options = {}) {
    return new Promise((resolve) => {
        const scanner = new Scanner(provider, resolve, { timeout: 175, spacing: 15, now: Date.now, ...options });
        assert.equal(scanner.start(id), true);
    });
}

function setup(t, scenario = 'electrical') {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ahg-test-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const provider = fixtureProvider(scenario);
    const storage = openStorage(dir, provider.source, log);
    let at = 100000;
    const session = new Session(provider, storage, () => at);
    session.show(true);
    function tick(amount = 2000, interval = 2000) {
        at += amount;
        session.tick(interval);
        return at;
    }
    return { dir, provider, session, storage, tick };
}

test('provenance and registration distinguish missing, stale and unsupported signals', (t) => {
    const { session, tick } = setup(t);
    const at = tick();
    assert.equal(session.reading('supplyVoltage', at).state, 'simulated');
    assert.equal(session.reading('auxVoltage', at).state, 'unsupported');
    assert.equal(session.reading('supplyVoltage', at + 15001).state, 'stale');
    assert.equal(session.reading('supplyVoltage', at - 1).state, 'stale');
    const missing = setup(t, 'missing');
    assert.equal(missing.session.reading('supplyVoltage', missing.tick()).state, 'unavailable');
    assert.deepEqual(missing.session.trace, []);
});

test('unsupported ECU rejects without starting any read', () => {
    const provider = fixtureProvider('normal');
    provider.readFaults = () => assert.fail('Unexpected ECU read');
    const scanner = new Scanner(provider, () => assert.fail('Unexpected scan'), { now: Date.now });
    assert.equal(scanner.start('unlisted'), false);
});

test('full and single ECU scans distinguish multiple faults and empty memory', async () => {
    const scenario = fixtureProvider('electrical');
    const full = await scan(scenario);
    assert.equal(full.status, 'complete');
    assert.deepEqual(full.outcomes.map((row) => row.faults.length), [1, 1, 0]);
    const single = await scan(scenario, 'BDC');
    assert.equal(single.status, 'complete');
    assert.deepEqual(single.outcomes[0].faults, []);
});

test('partial scan retains success while classifying timeout and malformed payload', async () => {
    const result = await scan(fixtureProvider('partial'));
    assert.equal(result.status, 'partial');
    assert.deepEqual(result.outcomes.map((row) => row.state), ['ok', 'timeout', 'malformed']);
    for (const value of [null, {}, [null], [{ code: 'bad space', status: 'current' }], [{ code: 'ABC', status: 'other' }]]) {
        assert.equal(normalizeFaults(value), null);
    }
});

test('serial reads, minimum spacing, and cancellation release pending work', async () => {
    let count = 0;
    let pending = 0;
    let finished;
    const calls = [];
    const provider = fixtureProvider('normal');
    provider.readFaults = (id, done) => {
        assert.equal(pending, 0);
        pending++;
        count++;
        calls.push(Date.now());
        const timer = setTimeout(() => done(null, []), 15);
        return () => { pending--; clearTimeout(timer); };
    };
    const scanner = new Scanner(provider, (result) => { finished = result; }, { now: Date.now, timeout: 150, spacing: 30 });
    assert.equal(scanner.start(), true);
    assert.equal(scanner.start(), false);
    await delay(65);
    scanner.cancel();
    assert.equal(finished.status, 'cancelled');
    assert.ok(count >= 1 && count <= 2);
    for (let i = 1; i < calls.length; i++) assert.ok(calls[i] - calls[i - 1] >= 27);
    const atCancel = count;
    await delay(80);
    assert.equal(count, atCancel);
    assert.equal(pending, 0);
});

test('disconnect is distinct from empty memory and marks cached readings stale', async (t) => {
    const disconnected = await scan(fixtureProvider('offline'));
    assert.equal(disconnected.status, 'disconnected');
    assert.deepEqual(disconnected.outcomes, []);
    const { session, provider, tick } = setup(t);
    tick();
    provider.connected = () => false;
    assert.equal(session.reading('supplyVoltage', tick()).state, 'stale');
    assert.equal(session.data.events.slice(-1)[0].title, 'Provider disconnected');
});

test('foreground-only session rolls bounded rows, reloads evidence and exports locally', (t) => {
    const { session, storage, tick, dir } = setup(t);
    assert.equal(session.logging, false);
    tick();
    assert.equal(session.data.samples.length, 0);
    session.toggleLogging();
    for (let i = 0; i < limits.samples + 8; i++) tick();
    assert.equal(session.data.samples.length, limits.samples);
    assert.equal(session.trace.length, 60);
    for (let i = 0; i < limits.events + 1; i++) session.event(900000 + i, 'Fixture marker', String(i));
    assert.equal(session.data.events.length, limits.events);
    assert.equal(session.data.events[0].detail, '1');
    assert.ok(session.data.samples[0].at > 100000);
    session.togglePin('supplyVoltage');
    session.show(false);
    assert.equal(session.logging, false);
    const copy = storage.read();
    assert.deepEqual(copy, session.data);
    assert.deepEqual(copy.pinned, ['supplyVoltage']);
    tick();
    assert.equal(session.data.samples.length, limits.samples);
    const name = session.export();
    const report = JSON.parse(fs.readFileSync(path.join(dir, name)));
    assert.equal(report.source, 'simulated');
    assert.equal(report.samples.length, limits.samples);
    assert.equal(fs.readdirSync(dir).length, 2);
});

test('slow logging interval skips intermediate snapshots and preserves last good ECU memory', (t) => {
    const { session, tick } = setup(t);
    session.toggleLogging();
    const first = tick(2000, 10000);
    tick(2000, 10000);
    tick(2000, 10000);
    assert.deepEqual(session.data.samples.map((row) => row.at), [first]);
    const payload = (faults, at) => ({ id: 'DME', at, faults, state: 'ok' });
    session.recordScan({ source: 'simulated', outcomes: [payload([{ code: 'SIM-001', status: 'current' }], first)], scope: 'all', status: 'complete', finishedAt: first });
    session.recordScan({ source: 'simulated', outcomes: [{ id: 'DME', at: first + 2000, faults: [], state: 'timeout' }], scope: 'DME', status: 'partial', finishedAt: first + 2000 });
    assert.equal(session.latestByUnit().DME.faults[0].code, 'SIM-001');
});

test('damaged or oversized session safely restarts with a bounded store', (t) => {
    const { dir, storage } = setup(t);
    const file = path.join(dir, 'ahg-simulated-session.json');
    fs.writeFileSync(file, '{');
    assert.deepEqual(storage.read().samples, []);
    fs.writeFileSync(file, 'x'.repeat(limits.bytes + 1));
    assert.deepEqual(storage.read().samples, []);
    const payload = storage.read();
    payload.events = ['x'.repeat(limits.bytes)];
    assert.throws(() => storage.save(payload), /limit/);
    assert.equal(fs.statSync(file).size, limits.bytes + 1);
});

test('vehicle adapter uses one subscription and shuts down late setup without writes', async () => {
    const operations = [];
    let handler;
    let ready;
    const transport = {
        hasNative: () => true,
        watch(interfaceName, instance, handlers) {
            operations.push([interfaceName, instance]);
            handler = handlers.statusBattery2;
            return new Promise((resolve) => { ready = resolve; });
        },
    };
    const readings = [];
    const provider = vehicleProvider(transport, log, (id, value) => readings.push([id, value]));
    provider.visible(true);
    provider.visible(true);
    await delay(0);
    handler({ conditionBatteryChargingCondition: 64 });
    handler({ conditionBatteryChargingCondition: 255 });
    provider.visible(false);
    ready({ available: true, shutdown() { operations.push('shutdown'); } });
    await delay(0);
    handler({ conditionBatteryChargingCondition: 100 });
    assert.deepEqual(operations, [['de.bmw.infotainment.vehicle.CDS', '1'], 'shutdown']);
    assert.deepEqual(readings, [['batteryCharge', 64], ['batteryCharge', null]]);
    assert.equal(provider.readFaults, undefined);
    assert.equal(provider.connected(), false);
    assert.deepEqual(manifest.signals['de.bmw.infotainment.vehicle.CDS'].statusBattery2, 's');
    assert.equal(manifest.autostart, false);
});

test('late vehicle subscription has a bounded setup status and is discarded', async () => {
    let fulfill;
    let closed = false;
    const provider = vehicleProvider({
        hasNative: () => true,
        watch: () => new Promise((resolve) => { fulfill = resolve; }),
    }, log, () => assert.fail('Unexpected sample'), 12);
    provider.visible(true);
    assert.equal(provider.status(), 'Connecting');
    await delay(30);
    assert.equal(provider.status(), 'Unavailable');
    fulfill({ available: true, shutdown() { closed = true; } });
    await delay(0);
    assert.equal(closed, true);
    assert.equal(provider.connected(), false);
});
