'use strict';

const G = require('./kit/gauges');
const { signals, displayValue } = require('./registry');

const tabs = ['Overview', 'Electrical', 'Faults', 'ECUs', 'Timeline', 'Live data'];
const categories = ['All', 'Electrical', 'Hybrid', 'Engine', 'Transmission', 'Thermal', 'Body', 'Infotainment', 'Vehicle', 'Dashboard'];
const filters = ['All', 'Current', 'Stored'];
const electrical = [signals[0], signals[1], signals[2], signals[3]];
const color = {
    bg: '#0b1119', panel: '#121c28', panelAlt: '#152233', edge: '#293b50',
    text: '#eaf2fc', dim: '#9db0c7', muted: '#718ba7', accent: '#72beff', warn: '#ffcb79',
    good: '#78d6ba', grid: '#243548', plot: '#173551',
};
const chrome = Object.assign({ sel: color.accent }, color);

function label(cv, value, x, y, tint, align) {
    cv.text(value, x, y, 19, tint || color.dim, { font: 'label', align: align || 'left' });
}

function heading(cv, value, x, y, size) {
    cv.text(value, x, y, size || 28, color.text, { font: 'bold' });
}

function small(cv, value, x, y, tint, align) {
    cv.text(value, x, y, 16, tint || color.dim, { font: 'label', align: align || 'left' });
}

function number(cv, value, x, y, size) {
    cv.text(String(value), x, y, size, color.text, { font: 'num' });
}

function card(cv, x, y, w, h, alt) {
    cv.roundRect(x, y, w, h, 14, alt ? color.panelAlt : color.panel);
    cv.strokeRoundRect(x, y, w, h, 14, 1, color.edge);
}

function line(cv, x, y, w) { cv.fillRect(x, y, w, 1, color.edge); }

function cut(cv, value, width, size) {
    const words = String(value);
    if (cv.textWidth(words, size, { font: 'label' }) <= width) return words;
    let end = words.length;
    while (end && cv.textWidth(words.slice(0, end) + '...', size, { font: 'label' }) > width) end--;
    return words.slice(0, end) + '...';
}

function timestamp(time) {
    return Number.isFinite(time) ? new Date(time).toISOString().slice(11, 19) + ' UTC' : '--';
}

function button(cv, x, y, w, text, run, chosen, height) {
    const h = height || 40;
    const active = !!run && cv.own;
    cv.roundRect(x, y, w, h, 7, chosen ? '#214667' : '#1a293a');
    cv.strokeRoundRect(x, y, w, h, 7, 1, chosen ? color.accent : color.edge);
    label(cv, cut(cv, text, w - 12, 19), x + w / 2, y + h / 2 + 6,
        active ? color.text : color.muted, 'center');
    if (active) cv.target(x, y, w, h, run, text + '@' + x + ',' + y, 7);
}

function stateName(state) {
    return ({ simulated: 'Simulated', live: 'Vehicle report', stale: 'Stale / cached',
        unavailable: 'Unavailable', unsupported: 'Unsupported' })[state] || state;
}

function sourceStatus(session) {
    if (session.provider.source === 'simulated') return session.provider.connected() ? 'Fixture connected' : 'Fixture disconnected';
    return session.provider.status();
}

function frame(cv, session, state, panic) {
    const demo = session.provider.source === 'simulated';
    cv.clear(color.bg);
    G.frame(cv, chrome, tabs, state.page);
    cv.roundRect(24, 53, 53, 28, 5, '#254b71');
    cv.text('AHG', 50, 73, 16, color.text, { font: 'bold', align: 'center' });
    small(cv, 'AFTER HOURS GARAGE', 90, 73, color.accent);
    heading(cv, ['Vehicle overview', 'Electrical monitoring', 'Fault memory', 'ECU explorer', 'Health timeline', 'Live data explorer'][state.page], 24, 121, 34);
    const badge = panic ? 'PAUSED' : (demo ? 'SIMULATED DATA' : 'READ-ONLY');
    const ink = panic || demo ? color.warn : color.accent;
    cv.roundRect(1352, 53, 222, 36, 7, '#202d3f');
    cv.circle(1376, 71, 4, ink);
    label(cv, badge, 1393, 78, ink);
    small(cv, sourceStatus(session), 1574, 115, color.dim, 'right');
    line(cv, 24, 475, 1550);
    small(cv, cut(cv, session.error || state.message ||
        (demo ? 'Desktop fixture  /  evidence collection' : 'Stationary use  /  data stored locally'), 1110, 16),
        24, 502, session.error ? color.warn : color.dim);
    small(cv, session.logging ? 'SESSION LOGGING ON' : 'SESSION LOGGING OFF', 1574, 502,
        session.logging ? color.good : color.muted, 'right');
}

function plot(cv, points, signal, x, y, w, h) {
    const valid = points.filter((p) => Number.isFinite(p.values[signal.id]));
    if (valid.length < 2) {
        label(cv, 'Waiting for two available samples', x + w / 2, y + h / 2, color.muted, 'center');
        return;
    }
    const values = valid.map((p) => p.values[signal.id]);
    const low = Math.min(...values);
    const high = Math.max(...values);
    const pad = Math.max((high - low) * 0.12, 10 ** -signal.digits / 2);
    const lower = low - pad;
    const upper = high + pad;
    const drawnW = w - 82;
    for (let i = 0; i <= 3; i++) {
        const yy = y + i * h / 3;
        line(cv, x, yy, drawnW);
        small(cv, (upper - (upper - lower) * i / 3).toFixed(signal.digits), x + w - 4, yy + 5, color.dim, 'right');
    }
    for (let i = 1; i < 6; i++) cv.fillRect(x + i * drawnW / 6, y, 1, h, color.grid);
    const start = points[0].at;
    const span = Math.max(1, points[points.length - 1].at - start);
    let last = null;
    points.forEach((point) => {
        const value = point.values[signal.id];
        if (!Number.isFinite(value)) { last = null; return; }
        const xx = x + (point.at - start) * drawnW / span;
        const yy = y + h * (upper - value) / (upper - lower);
        if (last && point.at - last.at <= 12000) {
            cv.quad([[last.x, last.y], [xx, yy], [xx, y + h], [last.x, y + h]], color.plot);
            cv.line(last.x, last.y, xx, yy, 3, color.accent);
        }
        last = { x: xx, y: yy, at: point.at };
    });
    if (last) cv.circle(last.x, last.y, 5, color.accent);
    small(cv, timestamp(start), x, y + h + 24);
    small(cv, timestamp(points[points.length - 1].at), x + drawnW, y + h + 24, color.dim, 'right');
}

function metric(cv, signal, reading, x, y) {
    if (typeof reading.value === 'number') {
        const value = reading.value.toFixed(signal.digits);
        number(cv, value, x, y, 53);
        const width = cv.textWidth(value, 53, { font: 'num' });
        label(cv, signal.unit, x + width + 10, y - 3, color.accent);
    } else {
        heading(cv, '--', x, y, 36);
    }
    small(cv, stateName(reading.state) + (reading.at ? '  /  ' + timestamp(reading.at) : ''),
        x, y + 29, reading.state === 'stale' ? color.warn : color.dim);
}

function overview(cv, session, actions, at) {
    const voltage = session.provider.source === 'simulated' ? electrical[0] : electrical[3];
    const reading = session.reading(voltage.id, at);
    const snapshot = session.latestByUnit();
    const counts = Object.keys(snapshot).reduce((total, key) => {
        snapshot[key].faults.forEach((fault) => { if (typeof total[fault.status] === 'number') total[fault.status]++; });
        return total;
    }, { current: 0, stored: 0 });
    const scanned = Object.keys(snapshot).length;
    const last = session.data.scans.slice(-1)[0];
    card(cv, 24, 143, 969, 311);
    card(cv, 1010, 143, 564, 311, true);
    small(cv, 'ELECTRICAL', 48, 177, color.accent);
    heading(cv, voltage.name, 48, 216);
    metric(cv, voltage, reading, 48, 287);
    plot(cv, session.trace, voltage, 297, 225, 668, 164);
    button(cv, 48, 370, 224, 'Open electrical', () => actions.select(1));
    small(cv, 'VEHICLE PROFILE', 1036, 177, color.accent);
    heading(cv, session.provider.source === 'simulated' ? 'G30 530e fixture' : 'Vehicle identity unavailable', 1036, 219);
    const ignition = session.reading('ignition', at);
    const hybrid = session.reading('hybrid', at);
    label(cv, 'Ignition  ' + (ignition.value || '--') + '     Hybrid  ' + (hybrid.value || '--'), 1036, 253);
    line(cv, 1036, 276, 512);
    label(cv, 'Current faults', 1036, 311);
    label(cv, 'Stored faults', 1286, 311);
    heading(cv, scanned ? String(counts.current) : '--', 1036, 351, 35);
    heading(cv, scanned ? String(counts.stored) : '--', 1286, 351, 35);
    small(cv, last ? 'Last scan  ' + timestamp(last.finishedAt) + '  /  ' + last.status : 'No scan recorded', 1036, 407);
}

function electricalPage(cv, session, state, actions, at) {
    const signal = electrical[state.signal];
    const reading = session.reading(signal.id, at);
    const points = state.range ? session.data.samples : session.trace;
    const recent = points.filter((p) => Number.isFinite(p.values[signal.id])).map((p) => p.values[signal.id]);
    card(cv, 24, 143, 1024, 311);
    card(cv, 1065, 143, 509, 311, true);
    heading(cv, signal.name, 49, 194);
    button(cv, 693, 158, 158, 'Recent trace', () => { state.range = 0; }, state.range === 0);
    button(cv, 859, 158, 162, 'Saved log', () => { state.range = 1; }, state.range === 1);
    plot(cv, points, signal, 49, 224, 972, 132);
    ['Main 12 V', 'Aux 12 V', 'Current', 'Charge'].forEach((item, index) => {
        button(cv, 49 + index * 243, 397, 229, item, () => { state.signal = index; }, state.signal === index);
    });
    small(cv, 'SELECTED SIGNAL', 1090, 177, color.accent);
    metric(cv, signal, reading, 1090, 235);
    line(cv, 1090, 283, 456);
    const extremes = recent.length && signal.digits !== undefined;
    label(cv, 'Min  ' + (extremes ? displayValue(signal, Math.min(...recent)) : '--'), 1090, 320);
    label(cv, 'Max  ' + (extremes ? displayValue(signal, Math.max(...recent)) : '--'), 1305, 320);
    button(cv, 1090, 373, 213, session.logging ? 'Stop logging' : 'Start logging', actions.log, session.logging);
    button(cv, 1314, 373, 231, 'Export session', actions.exportReport);
}

function unitFaults(session, state) {
    const scans = session.data.scans;
    if (!state.history) return session.latestByUnit();
    const scan = scans[scans.length - state.history];
    return scan ? session.latestByUnit([scan]) : {};
}

function filteredFaults(session, state) {
    const units = unitFaults(session, state);
    const filter = filters[state.filter].toLowerCase();
    const query = state.query;
    return Object.keys(units).reduce((rows, id) => {
        if (state.ecuFilter && state.ecuFilter !== id) return rows;
        const outcome = units[id];
        outcome.faults.forEach((fault) => {
            if ((filter === 'all' || fault.status === filter) && (!query || fault.code.includes(query))) {
                rows.push(Object.assign({ id, at: outcome.at }, fault));
            }
        });
        return rows;
    }, []);
}

function searchPad(cv, state) {
    label(cv, 'Code contains  ' + (state.query || '--'), 49, 245, color.accent);
    const keys = '0123456789ABCDEFSIM-'.split('');
    keys.forEach((key, index) => button(cv, 49 + (index % 10) * 83, 267 + Math.floor(index / 10) * 48, 73, key,
        () => { state.query = (state.query + key).slice(0, 18); state.fault = 0; }));
    button(cv, 49, 371, 198, 'Delete character', () => { state.query = state.query.slice(0, -1); state.fault = 0; });
    button(cv, 259, 371, 158, 'Clear', () => { state.query = ''; state.fault = 0; });
    button(cv, 429, 371, 184, 'Show results', () => { state.search = false; }, true);
}

function faultPage(cv, session, state, actions) {
    const rows = filteredFaults(session, state);
    const index = Math.min(state.fault, Math.max(0, rows.length - 1));
    const selected = rows[index];
    const last = session.data.scans.slice(-1)[0];
    const scans = session.data.scans.length;
    const active = session.scanner.active;
    card(cv, 24, 143, 891, 311);
    card(cv, 932, 143, 642, 311, true);
    button(cv, 49, 160, 173, active ? 'Cancel scan' : 'Scan all', session.provider.readFaults ? () => actions.scan() : null, !!active);
    button(cv, 234, 160, 173, filters[state.filter] + ' faults', () => { state.filter = (state.filter + 1) % filters.length; state.fault = 0; });
    button(cv, 419, 160, 211, state.query ? 'Code  ' + state.query : 'Find code', () => { state.search = !state.search; });
    button(cv, 642, 160, 247, state.history ? 'Scan ' + state.history + ' of ' + scans : 'Latest per ECU', scans ?
        () => { state.history = (state.history + 1) % (scans + 1); state.fault = 0; } : null);
    if (state.ecuFilter && !state.search) button(cv, 49, 411, 240, state.ecuFilter + '  /  Show all ECUs',
        () => { state.ecuFilter = ''; state.fault = 0; });
    if (state.search && cv.own) searchPad(cv, state);
    else {
        const offset = Math.floor(index / 4) * 4;
        rows.slice(offset, offset + 4).forEach((item, i) => button(cv, 49, 217 + i * 49, 839,
            item.id + '   /   ' + item.code + '   /   ' + item.description,
            () => { state.fault = offset + i; }, index === offset + i));
        if (!rows.length) {
            heading(cv, active ? 'Scan in progress' : (!session.provider.readFaults ? 'Live fault memory unavailable' :
                (last ? 'No matching faults' : 'No scan recorded')), 49, 280);
            if (last && last.status !== 'complete') label(cv, 'Last scan ' + last.status + '  /  review ECU results', 49, 321, color.warn);
        }
        if (rows.length > 4) button(cv, 691, 411, 198, 'Next result', () => { state.fault = (index + 1) % rows.length; });
    }
    small(cv, selected ? 'FAULT DETAIL' : 'SCAN STATUS', 958, 183, color.accent);
    if (selected) {
        heading(cv, selected.id + '  /  ' + selected.code, 958, 232, 32);
        label(cv, selected.description || 'Description unavailable', 958, 266);
        label(cv, selected.status + '  /  ' + timestamp(selected.at), 958, 300, color.warn);
        label(cv, 'Occurrences  ' + (selected.occurrences === null ? '--' : selected.occurrences), 958, 335);
        label(cv, selected.context || 'Freeze frame unavailable', 958, 369);
    } else {
        heading(cv, active ? 'Reading fixture fault memory' : (last ? 'Last scan ' + last.status : 'Waiting for first scan'), 958, 239);
        label(cv, active ? active.outcomes.length + ' ECU results received' :
            (last ? timestamp(last.finishedAt) : 'Read-only evidence'), 958, 284);
        if (last && last.outcomes.length) {
            label(cv, cut(cv, last.outcomes.map((item) => item.id + ' ' + item.state).join('  /  '), 560, 19), 958, 325);
        }
    }
    button(cv, 958, 398, 238, 'Export report', actions.exportReport);
}

function ecuPage(cv, session, state, actions) {
    const units = session.provider.units;
    const unit = units[state.unit];
    card(cv, 24, 143, 720, 311);
    card(cv, 761, 143, 813, 311, true);
    small(cv, 'AVAILABLE CONTROL UNITS', 49, 184, color.accent);
    units.forEach((item, index) => button(cv, 49, 205 + index * 56, 669, item.id + '  /  ' + item.name,
        () => { state.unit = index; }, index === state.unit, 46));
    small(cv, 'CONTROL UNIT DETAIL', 787, 184, color.accent);
    if (unit) {
        const outcome = session.latestByUnit()[unit.id];
        let last = null;
        session.data.scans.forEach((scan) => {
            scan.outcomes.forEach((row) => { if (row.id === unit.id) last = row; });
        });
        heading(cv, unit.name, 787, 228, 32);
        label(cv, unit.identification + '  /  software ' + unit.software, 787, 270);
        label(cv, last ? 'Scan response  /  ' + last.state + '  /  ' + timestamp(last.at) : 'Communication untested', 787, 305);
        label(cv, outcome ? 'Last successful read  /  ' + outcome.faults.length + ' faults' : 'Fault memory unavailable', 787, 340);
        button(cv, 787, 385, 230, session.scanner.active ? 'Cancel scan' : 'Scan this ECU', () => actions.scan(unit.id));
        button(cv, 1030, 385, 245, 'Faults for this ECU', () => actions.showUnitFaults(unit.id));
    } else {
        heading(cv, 'Live ECU inventory unavailable', 787, 242);
        label(cv, 'Identification, software and fault-memory reads are unverified.', 787, 286);
    }
}

function timeline(cv, session, state, actions) {
    const entries = session.data.events.slice().reverse();
    const pages = Math.max(1, Math.ceil(entries.length / 6));
    const page = Math.min(state.timelinePage, pages - 1);
    card(cv, 24, 143, 1550, 311);
    small(cv, 'TIME (UTC)', 52, 184, color.accent);
    small(cv, 'OBSERVATION', 280, 184, color.accent);
    small(cv, 'EVIDENCE', 795, 184, color.accent);
    entries.slice(page * 6, page * 6 + 6).forEach((event, index) => {
        const y = 223 + index * 34;
        line(cv, 49, y + 10, 1128);
        label(cv, timestamp(event.at), 52, y);
        label(cv, cut(cv, event.title, 488, 19), 280, y, color.text);
        label(cv, cut(cv, event.detail, 360, 19), 795, y);
    });
    if (!entries.length) label(cv, 'No events recorded', 52, 238);
    button(cv, 1230, 204, 307, 'Page ' + (page + 1) + ' of ' + pages, pages > 1 ?
        () => { state.timelinePage = (page + 1) % pages; } : null);
    button(cv, 1230, 258, 307, 'Export session', actions.exportReport);
    small(cv, 'Compare timestamps', 1230, 354);
    small(cv, 'Cause remains undetermined', 1230, 382);
}

function liveSignals(session, state) {
    const category = categories[state.category];
    return signals.filter((item) => category === 'All' ||
        (category === 'Dashboard' ? session.data.pinned.includes(item.id) : item.category === category));
}

function live(cv, session, state, actions, at) {
    const category = categories[state.category];
    const rows = liveSignals(session, state);
    const index = Math.min(state.liveRow, Math.max(0, rows.length - 1));
    const offset = Math.floor(index / 5) * 5;
    const signal = rows[index];
    card(cv, 24, 143, 952, 311);
    card(cv, 993, 143, 581, 311, true);
    button(cv, 49, 159, 262, 'Category  /  ' + category,
        () => { state.category = (state.category + 1) % categories.length; state.liveRow = 0; });
    button(cv, 322, 159, 213, 'Dashboard', () => { state.category = categories.length - 1; state.liveRow = 0; },
        category === 'Dashboard');
    button(cv, 547, 159, 192, 'Next signal', rows.length > 1 ? () => { state.liveRow = (index + 1) % rows.length; } : null);
    rows.slice(offset, offset + 5).forEach((item, i) => {
        const reading = session.reading(item.id, at);
        const value = reading.value === undefined ? stateName(reading.state) : displayValue(item, reading.value);
        button(cv, 49, 211 + i * 44, 901, item.name + '   /   ' + value, () => { state.liveRow = offset + i; },
            index === offset + i, 38);
    });
    if (!rows.length) label(cv, 'Pin signals from a category to use the dashboard.', 49, 264);
    if (signal) {
        const reading = session.reading(signal.id, at);
        small(cv, signal.category.toUpperCase(), 1019, 181, color.accent);
        heading(cv, signal.name, 1019, 225);
        if (typeof reading.value === 'string') {
            heading(cv, reading.value, 1019, 282);
            small(cv, stateName(reading.state) + '  /  ' + timestamp(reading.at), 1019, 311);
        } else metric(cv, signal, reading, 1019, 285);
        button(cv, 1019, 374, 299, session.data.pinned.includes(signal.id) ? 'Remove from dashboard' : 'Pin to dashboard',
            session.provider.supportedSignals.includes(signal.id) ? () => actions.pin(signal) : null);
    }
}

function draw(cv, session, state, actions, at, panic) {
    frame(cv, session, state, panic);
    switch (state.page) {
    case 0: overview(cv, session, actions, at); break;
    case 1: electricalPage(cv, session, state, actions, at); break;
    case 2: faultPage(cv, session, state, actions); break;
    case 3: ecuPage(cv, session, state, actions); break;
    case 4: timeline(cv, session, state, actions); break;
    case 5: live(cv, session, state, actions, at); break;
    }
}

module.exports = { draw, tabs, filteredFaults, liveSignals };
