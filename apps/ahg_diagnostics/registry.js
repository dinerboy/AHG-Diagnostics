'use strict';

const signals = [
    { id: 'supplyVoltage', name: 'Main 12 V voltage', category: 'Electrical', unit: 'V', digits: 2 },
    { id: 'auxVoltage', name: 'Auxiliary 12 V voltage', category: 'Electrical', unit: 'V', digits: 2 },
    { id: 'chargeCurrent', name: '12 V charging current', category: 'Electrical', unit: 'A', digits: 1 },
    { id: 'batteryCharge', name: '12 V state of charge', category: 'Electrical', unit: '%', digits: 0, vehicle: true },
    { id: 'batteryHealth', name: '12 V state of health', category: 'Electrical', unit: '%', digits: 0 },
    { id: 'batteryTemp', name: '12 V battery temperature', category: 'Electrical', unit: 'C', digits: 1 },
    { id: 'ibs', name: 'Intelligent battery sensor', category: 'Electrical' },
    { id: 'converter', name: 'DC-DC operating state', category: 'Electrical' },
    { id: 'converterVoltage', name: 'DC-DC output voltage', category: 'Electrical', unit: 'V', digits: 2 },
    { id: 'energy', name: 'Energy management state', category: 'Electrical' },
    { id: 'terminal', name: 'Terminal / power state', category: 'Electrical' },
    { id: 'hybrid', name: 'Hybrid operating state', category: 'Hybrid' },
    { id: 'charging', name: 'Plug-in charging state', category: 'Hybrid' },
    { id: 'engine', name: 'Engine speed', category: 'Engine', unit: 'rpm', digits: 0 },
    { id: 'gear', name: 'Selector position', category: 'Transmission' },
    { id: 'coolant', name: 'Coolant temperature', category: 'Thermal', unit: 'C', digits: 0 },
    { id: 'roof', name: 'Roof state', category: 'Body' },
    { id: 'infotainment', name: 'Head unit state', category: 'Infotainment' },
    { id: 'ignition', name: 'Ignition state', category: 'Vehicle' },
];

const sampleInterval = 2000;
const staleAfter = 15000;

function displayValue(signal, value) {
    if (typeof value !== 'number') return String(value);
    return value.toFixed(signal.digits) + (signal.unit === '%' ? '%' : ' ' + signal.unit);
}

module.exports = { signals, sampleInterval, staleAfter, displayValue };
