'use strict';

const fs = require('fs');
const path = require('path');

const limits = Object.freeze({ samples: 360, events: 80, scans: 12, bytes: 256 * 1024 });
const schema = 1;
const { signals } = require('./registry');
const { normalizeFaults } = require('./scanner');

function validSession(data, source) {
    if (!data || data.schema !== schema || data.source !== source ||
        !['samples', 'events', 'scans', 'pinned'].every((key) => Array.isArray(data[key]))) return false;
    const known = (id) => signals.some((signal) => signal.id === id);
    const validValue = (value) => Number.isFinite(value) || typeof value === 'string';
    return data.samples.length <= limits.samples && data.samples.every((row) => row && Number.isFinite(row.at) &&
        row.values && Object.keys(row.values).every((id) => known(id) && validValue(row.values[id]))) &&
        data.events.length <= limits.events && data.events.every((row) => row && Number.isFinite(row.at) &&
            typeof row.title === 'string' && typeof row.detail === 'string') &&
        data.scans.length <= limits.scans && data.scans.every((row) => row && Number.isFinite(row.finishedAt) &&
            row.source === source && typeof row.status === 'string' && Array.isArray(row.outcomes) &&
            row.outcomes.every((outcome) => outcome && typeof outcome.id === 'string' &&
                Number.isFinite(outcome.at) && typeof outcome.state === 'string' && normalizeFaults(outcome.faults))) &&
        data.pinned.length <= 6 && data.pinned.every(known);
}

function writeJson(file, value) {
    const data = JSON.stringify(value);
    if (Buffer.byteLength(data) > limits.bytes) throw new Error('Storage limit reached');
    const temporary = file + '.tmp';
    fs.writeFileSync(temporary, data, { mode: 0o600 });
    fs.renameSync(temporary, file);
}

function openStorage(dir, source, log, scenario) {
    const base = path.join(dir, 'ahg-' + source + (scenario ? '-' + scenario : ''));
    const file = base + '-session.json';
    const empty = () => ({ schema, source, samples: [], events: [], scans: [], pinned: [] });
    function read() {
        try {
            if (fs.statSync(file).size > limits.bytes) throw new Error('Session exceeds storage limit');
            const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
            if (!validSession(saved, source)) {
                throw new Error('Session format invalid');
            }
            return saved;
        } catch (error) {
            if (error.code !== 'ENOENT') log.warn('Session read: ' + error.message);
            return empty();
        }
    }
    return {
        read,
        save(session) { writeJson(file, session); },
        export(session, createdAt) {
            const report = base + '-report.json';
            writeJson(report, { schema, source, createdAt, samples: session.samples,
                events: session.events, scans: session.scans });
            return path.basename(report);
        },
    };
}

module.exports = { openStorage, limits };
