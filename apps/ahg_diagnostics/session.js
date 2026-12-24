'use strict';

const { signals, sampleInterval, staleAfter } = require('./registry');
const { Scanner } = require('./scanner');
const { limits } = require('./storage');

const monitored = ['ignition', 'charging'];
const maxTrace = 60;
const saveEvery = 10000;

function append(rows, entry, max) {
    rows.push(entry);
    if (rows.length > max) rows.shift();
}

class Session {
    constructor(provider, storage, now) {
        this.provider = provider;
        this.storage = storage;
        this.now = now;
        this.data = storage.read();
        this.values = Object.create(null);
        this.trace = [];
        this.sequence = 0;
        this.sampleAfter = 0;
        this.loggedAfter = 0;
        this.saveAfter = 0;
        this.logging = false;
        this.dirty = false;
        this.error = '';
        this.visible = false;
        this.connected = null;
        this.scanner = new Scanner(provider, (scan) => this.recordScan(scan), { now, timeout: 850, spacing: 280 });
    }

    show(on) {
        this.visible = on;
        if (this.provider.visible) this.provider.visible(on);
        if (!on) {
            this.scanner.cancel();
            this.logging = false;
            this.flush();
        }
    }

    observe(id, value, at) {
        if (value === null) {
            delete this.values[id];
            return;
        }
        const previous = this.values[id];
        this.values[id] = { value, at, source: this.provider.source };
        if (previous && previous.value !== value && monitored.includes(id)) {
            this.event(at, id === 'ignition' ? 'Ignition changed' : 'Plug-in charging changed', String(value));
        }
        if (previous && id === 'engine' && (value === 0) !== (previous.value === 0)) {
            this.event(at, value === 0 ? 'Engine stopped' : 'Engine started', 'Engine speed transition');
        }
        // A demo trace marker for the fixture's scripted event. No vehicle voltage threshold is inferred.
        if (previous && id === 'supplyVoltage' && this.provider.source === 'simulated' &&
            (previous.value < 12.5) !== (value < 12.5)) {
            this.event(at, value < 12.5 ? 'Supply voltage dipped' : 'Supply voltage recovered', value.toFixed(2) + ' V');
        }
    }

    tick(interval) {
        if (!this.visible) return;
        const at = this.now();
        if (at >= this.sampleAfter) {
            this.sampleAfter = at + sampleInterval;
            const connected = this.provider.connected();
            if (this.connected !== null && connected !== this.connected) {
                this.event(at, connected ? 'Provider connected' : 'Provider disconnected', 'Data connection');
            }
            this.connected = connected;
            if (this.provider.sample && connected) {
                const values = this.provider.sample(this.sequence++);
                signals.forEach((signal) => {
                    if (Object.prototype.hasOwnProperty.call(values, signal.id)) this.observe(signal.id, values[signal.id], at);
                    else delete this.values[signal.id];
                });
            }
            const values = {};
            signals.forEach((signal) => {
                const reading = this.reading(signal.id, at);
                if (reading.state === 'live' || reading.state === 'simulated') values[signal.id] = reading.value;
            });
            if (Object.keys(values).length) {
                append(this.trace, { at, values }, maxTrace);
                if (this.logging && at >= this.loggedAfter) {
                    append(this.data.samples, { at, values }, limits.samples);
                    this.loggedAfter = at + interval;
                    this.dirty = true;
                }
            }
        }
        if (this.dirty && at >= this.saveAfter) this.flush();
    }

    reading(id, at) {
        if (!this.provider.supportedSignals.includes(id)) return { state: 'unsupported' };
        const value = this.values[id];
        if (!value) return { state: 'unavailable' };
        if (!this.provider.connected() || at < value.at || at - value.at > staleAfter) {
            return Object.assign({}, value, { state: 'stale' });
        }
        return Object.assign({}, value, { state: value.source === 'vehicle' ? 'live' : 'simulated' });
    }

    event(at, title, detail) {
        append(this.data.events, { at, title, detail }, limits.events);
        this.dirty = true;
    }

    recordScan(scan) {
        const previous = this.latestByUnit();
        scan.outcomes.forEach((outcome) => {
            if (outcome.state !== 'ok') {
                this.event(outcome.at, outcome.id + ' scan incomplete', outcome.state);
                return;
            }
            const before = previous[outcome.id];
            outcome.faults.forEach((fault) => {
                if (!before || !before.faults.some((item) => item.code === fault.code && item.status === fault.status)) {
                    this.event(outcome.at, outcome.id + ' fault observed', fault.code + ' / ' + fault.status);
                }
            });
        });
        append(this.data.scans, scan, limits.scans);
        this.event(scan.finishedAt, 'Fault scan ' + scan.status, scan.scope === 'all' ? 'Available fixture ECUs' : scan.scope);
        this.flush();
    }

    latestByUnit(history) {
        const snapshot = Object.create(null);
        const scans = history || this.data.scans;
        scans.forEach((scan) => {
            scan.outcomes.forEach((outcome) => {
                if (outcome.state === 'ok') snapshot[outcome.id] = outcome;
            });
        });
        return snapshot;
    }

    togglePin(id) {
        const index = this.data.pinned.indexOf(id);
        if (index >= 0) this.data.pinned.splice(index, 1);
        else if (this.data.pinned.length < 6) this.data.pinned.push(id);
        else return false;
        this.dirty = true;
        this.flush();
        return true;
    }

    toggleLogging() {
        this.logging = !this.logging;
        this.loggedAfter = 0;
        if (!this.logging) this.flush();
        return this.logging;
    }

    flush() {
        if (!this.dirty) return;
        this.saveAfter = this.now() + saveEvery;
        try {
            this.storage.save(this.data);
            this.dirty = false;
            this.error = '';
        } catch (error) {
            this.error = 'Session storage unavailable';
        }
    }

    export() { return this.storage.export(this.data, this.now()); }
}

module.exports = { Session };
