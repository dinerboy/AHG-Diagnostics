'use strict';

const validStatuses = ['current', 'stored', 'unknown'];
const maxFaultsPerUnit = 64;

function normalizeFaults(raw) {
    if (!Array.isArray(raw) || raw.length > maxFaultsPerUnit) return null;
    const faults = [];
    for (const item of raw) {
        if (!item || typeof item.code !== 'string' || !/^[A-Z0-9-]{3,18}$/.test(item.code) ||
            !validStatuses.includes(item.status)) return null;
        faults.push({
            code: item.code,
            status: item.status,
            description: typeof item.description === 'string' ? item.description.slice(0, 100) : '',
            occurrences: Number.isInteger(item.occurrences) && item.occurrences >= 0 ? item.occurrences : null,
            context: typeof item.context === 'string' ? item.context.slice(0, 120) : null,
        });
    }
    return faults;
}

class Scanner {
    constructor(provider, finished, options) {
        this.provider = provider;
        this.finished = finished;
        this.timeout = options.timeout;
        this.spacing = options.spacing;
        this.now = options.now;
        this.active = null;
        this.cancelRead = null;
        this.waitTimer = null;
    }

    start(id) {
        if (this.active || !this.provider.readFaults) return false;
        const units = id ? this.provider.units.filter((unit) => unit.id === id) : this.provider.units.slice();
        if (!units.length) return false;
        const scan = this.active = { startedAt: this.now(), source: this.provider.source, scope: id || 'all', outcomes: [] };
        let index = 0;
        const next = () => {
            this.waitTimer = null;
            if (!this.provider.connected()) { this.finish('disconnected'); return; }
            const unit = units[index++];
            this.read(unit.id, (outcome) => {
                scan.outcomes.push(outcome);
                if (outcome.state === 'disconnected') { this.finish('disconnected'); return; }
                if (index === units.length) {
                    this.finish(scan.outcomes.every((row) => row.state === 'ok') ? 'complete' : 'partial');
                } else {
                    this.waitTimer = setTimeout(next, this.spacing);
                }
            });
        };
        next();
        return true;
    }

    read(id, done) {
        let settled = false;
        let cleanup = null;
        const timeout = setTimeout(() => complete('timeout'), this.timeout);
        const complete = (error, raw) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            this.cancelRead = null;
            if (cleanup) cleanup();
            if (error === 'cancelled') return;
            const faults = error ? null : normalizeFaults(raw);
            done({ id, state: error || (faults ? 'ok' : 'malformed'), at: this.now(), faults: faults || [] });
        };
        this.cancelRead = () => complete('cancelled');
        try {
            cleanup = this.provider.readFaults(id, complete);
            if (settled && cleanup) cleanup();
        } catch (error) {
            complete('communication error');
        }
    }

    finish(status) {
        const scan = this.active;
        if (!scan) return;
        this.active = null;
        clearTimeout(this.waitTimer);
        this.waitTimer = null;
        if (this.cancelRead) this.cancelRead();
        scan.status = status;
        scan.finishedAt = this.now();
        this.finished(scan);
    }

    cancel() { this.finish('cancelled'); }
}

module.exports = { Scanner, normalizeFaults };
