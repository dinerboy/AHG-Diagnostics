'use strict';

const CDS = 'de.bmw.infotainment.vehicle.CDS';
const BATTERY = 'statusBattery2';
const units = [
    { id: 'DME', name: 'Engine electronics', identification: 'SIM-PWR-01', software: 'SIM 1.4' },
    { id: 'KAFAS', name: 'Driver assistance camera', identification: 'SIM-CAM-02', software: 'SIM 2.1' },
    { id: 'BDC', name: 'Body domain control', identification: 'SIM-BDY-03', software: 'SIM 3.0' },
];
const faultFixtures = {
    DME: [{ code: 'SIM-001', description: 'Auxiliary charging control event', status: 'current', occurrences: 2,
        context: 'Fixture supply voltage 11.84 V' }],
    KAFAS: [{ code: 'SIM-002', description: 'Camera communication interrupted', status: 'stored', occurrences: 1 }],
    BDC: [],
};

function fixtureValues(index, scenario) {
    if (scenario === 'missing' || scenario === 'offline') return {};
    const load = Math.sin(index / 3) * 0.19 + Math.sin(index / 1.65) * 0.09;
    const dip = scenario !== 'normal' && index % 20 >= 10 && index % 20 <= 14;
    const voltage = dip ? 11.92 + load : 13.72 + load;
    const plugged = index % 48 >= 41;
    return {
        supplyVoltage: voltage, chargeCurrent: dip ? -8.7 + load : 5.2 + load,
        batteryCharge: 76, ignition: plugged ? 'Off' : 'On',
        hybrid: plugged ? 'Standby' : 'Ready', charging: plugged ? 'Charging' : 'Disconnected',
        engine: dip || plugged ? 0 : 780, gear: 'P', coolant: 72,
    };
}

function fixtureProvider(scenario) {
    return {
        source: 'simulated',
        units,
        supportedSignals: Object.keys(fixtureValues(0, 'electrical')),
        connected: () => scenario !== 'offline',
        sample: (index) => fixtureValues(index, scenario),
        readFaults(id, done) {
            if (scenario === 'offline') {
                const timer = setTimeout(() => done('disconnected'), 120);
                return () => clearTimeout(timer);
            }
            if (scenario === 'partial' && id === 'KAFAS') return () => {};
            const timer = setTimeout(() => {
                if (scenario === 'partial' && id === 'BDC') done(null, { invalid: true });
                else done(null, scenario === 'normal' ? [] : faultFixtures[id]);
            }, 120);
            return () => clearTimeout(timer);
        },
    };
}

function vehicleProvider(signals, log, receive, setupTimeout) {
    const timeoutMs = setupTimeout || 4000;
    let desired = false;
    let pending = false;
    let watch = null;
    let attempted = false;
    let failed = false;

    function reconcile() {
        if (pending) return;
        if (watch && (!desired || failed)) {
            pending = true;
            const closing = watch;
            watch = null;
            Promise.resolve().then(() => closing.shutdown()).catch((error) => {
                log.warn('12 V signal shutdown: ' + error.message);
            }).then(() => { pending = false; reconcile(); });
        } else if (desired && !watch && !attempted && signals.hasNative()) {
            attempted = true;
            pending = true;
            failed = false;
            const timer = setTimeout(() => {
                failed = true;
                log.warn('12 V signal setup timed out');
            }, timeoutMs);
            Promise.resolve().then(() => signals.watch(CDS, '1', {
                [BATTERY]: (payload) => {
                    if (!desired || failed) return;
                    const charge = payload && payload.conditionBatteryChargingCondition;
                    if (Number.isFinite(charge) && charge >= 0 && charge <= 100) receive('batteryCharge', charge);
                    else receive('batteryCharge', null);
                },
            }, log)).then((result) => {
                watch = result;
                failed = failed || !!result.error;
                if (result.error) log.warn('12 V state of charge unavailable: ' + result.error);
            }).catch((error) => {
                failed = true;
                log.warn('12 V signal setup: ' + error.message);
            }).then(() => { clearTimeout(timer); pending = false; reconcile(); });
        }
    }

    return {
        source: 'vehicle',
        units: [],
        supportedSignals: ['batteryCharge'],
        connected: () => !!(desired && watch && watch.available && !failed),
        status() {
            if (!signals.hasNative() || failed) return 'Unavailable';
            if (pending) return 'Connecting';
            return this.connected() ? 'Available' : 'Waiting for signal';
        },
        visible(on) {
            if (desired === on) return;
            desired = on;
            if (!on) attempted = false;
            reconcile();
        },
    };
}

module.exports = { fixtureProvider, vehicleProvider };
