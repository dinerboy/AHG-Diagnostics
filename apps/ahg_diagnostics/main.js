'use strict';

const mgu = require('./kit/mgu');
const { fixtureProvider, vehicleProvider } = require('./providers');
const { openStorage } = require('./storage');
const { Session } = require('./session');
const { draw, tabs, filteredFaults, liveSignals } = require('./view');

const demo = process.env.AHG_DESKTOP_EMULATOR === '1';

mgu.run({
    async start(ctx) {
        const source = demo ? 'simulated' : 'vehicle';
        const now = Date.now;
        const ui = ctx.ui;
        const state = {
            page: 0, unit: 0, signal: demo ? 0 : 3, range: 0, fault: 0, history: 0, ecuFilter: '',
            filter: 0, query: '', search: false, category: 0, liveRow: 0,
            timelinePage: 0, message: '',
        };
        let open = ui.isVisible('MAIN');
        let panic = false;
        let session;
        let scenario;
        function makeSession() {
            if (session) session.show(false);
            scenario = ctx.settings.get('scenario') || 'electrical';
            const provider = demo ? fixtureProvider(scenario) : vehicleProvider(ctx.signals, ctx.log,
                (id, value) => session.observe(id, value, now()));
            const data = openStorage(ctx.dataDir, source, ctx.log, demo ? scenario : null);
            session = new Session(provider, data, now);
            session.show(open && !panic);
        }
        makeSession();

        function select(page) {
            state.page = page;
            state.message = '';
            state.search = false;
        }

        function showUnitFaults(id) {
            select(2);
            state.ecuFilter = id;
            state.history = 0;
            state.fault = 0;
        }

        function scan(id) {
            if (panic) { state.message = 'Paused by Stop all'; return; }
            if (session.scanner.active) { session.scanner.cancel(); return; }
            state.history = 0;
            state.ecuFilter = id || '';
            state.fault = 0;
            state.message = session.scanner.start(id) ? '' : 'Fault scan unavailable';
        }

        function exportReport() {
            try { state.message = 'Saved locally  /  ' + session.export(); }
            catch (error) {
                ctx.log.warn('Report export: ' + error.message);
                state.message = 'Report could not be saved';
            }
        }

        function log() {
            if (!panic) session.toggleLogging();
        }

        function pin(signal) {
            if (!session.provider.supportedSignals.includes(signal.id)) return;
            state.message = session.togglePin(signal.id) ? '' : 'Dashboard is full (6 signals)';
        }

        const actions = { select, scan, showUnitFaults, exportReport, pin, log };
        ctx.onTab(select);
        ui.onVisible((name, visible) => {
            if (name !== 'MAIN') return;
            open = visible;
            session.show(open && !panic);
        });
        if (ctx.onPanic) ctx.onPanic((on) => {
            panic = on;
            session.show(open && !panic);
            state.message = on ? 'Paused by Stop all' : '';
        });
        ctx.settings.onChange(() => {
            if (demo && scenario !== ctx.settings.get('scenario')) makeSession();
        });

        ui.onClick('BTN_PAGE', () => select((state.page + 1) % tabs.length));
        ui.onClick('BTN_ACTION', () => {
            if (state.page === 1) log();
            else if (state.page === 2) scan();
            else if (state.page === 3 && session.provider.units[state.unit]) scan(session.provider.units[state.unit].id);
            else if (state.page === 4) exportReport();
            else if (state.page === 5) {
                const signal = liveSignals(session, state)[state.liveRow];
                if (signal) pin(signal);
            }
            else select(1);
        });
        ui.onClick('BTN_NEXT', () => {
            if (state.page === 1) state.signal = (state.signal + 1) % 4;
            if (state.page === 2) state.fault = (state.fault + 1) % Math.max(1, filteredFaults(session, state).length);
            if (state.page === 3) state.unit = (state.unit + 1) % Math.max(1, session.provider.units.length);
            if (state.page === 4) state.timelinePage = (state.timelinePage + 1) % Math.max(1, Math.ceil(session.data.events.length / 6));
            if (state.page === 5) state.liveRow = (state.liveRow + 1) % Math.max(1, liveSignals(session, state).length);
        });

        ctx.hideButton('BTN_PAGE');
        ctx.hideButton('BTN_ACTION');
        ctx.hideButton('BTN_NEXT');
        let drawn = 0;
        ctx.onLayout(() => { drawn = 0; });
        ctx.loop('MAIN', 5, () => {
            const at = now();
            if (at >= drawn && at - drawn < 150) return;
            drawn = at;
            session.tick(1000 * (ctx.settings.get('logInterval') || 2));
            const canvas = ctx.canvas(1600, 520);
            draw(canvas, session, state, actions, at, panic);
            return ui.image('MAIN_GFX', canvas);
        });
    },
});
