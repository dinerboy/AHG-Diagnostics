'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const port = Number(process.argv[2] || 8079);
const base = 'http://127.0.0.1:' + port;
const out = path.join(root, 'docs', 'previews');
const data = path.join(root, 'build', 'emulator', 'preview', 'emu', 'ahg_diagnostics');

async function appReady(page) {
    await page.waitForFunction(() => document.querySelector('#status').textContent === 'running' &&
        document.querySelector('#stack').textContent === 'MAIN', { timeout: 10000 });
}

async function touch(page, x, y) {
    await page.locator('#stage').scrollIntoViewIfNeeded();
    const rect = await page.locator('#stage').boundingBox();
    assert.ok(rect);
    await page.mouse.click(rect.x + rect.width * x / 1920, rect.y + rect.height * y / 720);
    await page.waitForTimeout(330);
}

async function capture(page, name, tabX) {
    const pending = page.waitForEvent('download', { timeout: 10000 });
    await page.locator('#shot').click();
    const download = await pending;
    const filename = path.join(out, name + '.png');
    await download.saveAs(filename);
    const png = await fs.readFile(filename);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1920, 720]);
    if (tabX) {
        const selected = await page.evaluate(async ({ pixels, x }) => {
            const img = new Image();
            img.src = 'data:image/png;base64,' + pixels;
            await img.decode();
            const tile = document.createElement('canvas');
            tile.width = img.width;
            tile.height = img.height;
            const ctx = tile.getContext('2d');
            ctx.drawImage(img, 0, 0);
            const rgb = ctx.getImageData(x - 5, 71, 10, 4).data;
            for (let i = 0; i < rgb.length; i += 4) {
                if (Math.max(rgb[i], rgb[i + 1], rgb[i + 2]) > 190) return true;
            }
            return false;
        }, { pixels: png.toString('base64'), x: tabX });
        assert.ok(selected, name + ' did not select the expected tab');
    }
}

async function lastScan() {
    try {
        const session = JSON.parse(await fs.readFile(path.join(data, 'ahg-simulated-electrical-session.json'), 'utf8'));
        return session.scans.slice(-1)[0];
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        return null;
    }
}

async function verifyScan() {
    for (let attempt = 0; attempt < 30; attempt++) {
        const scan = await lastScan();
        if (scan && scan.finishedAt >= startTime && scan.status === 'complete') {
            assert.deepEqual(scan.outcomes.map((item) => item.faults.length), [1, 1, 0]);
            return scan;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.fail('Simulated full scan did not persist');
}
let startTime;

async function main() {
    await fs.mkdir(out, { recursive: true });
    const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-swiftshader'] });
    try {
        const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.goto(base);
        await appReady(page);
        await page.locator('#set-scenario').selectOption({ label: 'Electrical concern' });
        await page.locator('#restart').click();
        await page.waitForTimeout(1800);
        await appReady(page);

        // Physical 1920 x 720 coordinates. The emulator maps these through the browser viewport.
        await touch(page, 676, 40);
        startTime = Date.now();
        await touch(page, 222, 288);
        const scan = await verifyScan();
        await capture(page, 'fault-memory', 674);
        await touch(page, 1363, 565);
        const report = JSON.parse(await fs.readFile(path.join(data, 'ahg-simulated-electrical-report.json'), 'utf8'));
        assert.equal(report.source, 'simulated');
        assert.equal(report.scans.slice(-1)[0].finishedAt, scan.finishedAt);

        await touch(page, 409, 40);
        await capture(page, 'overview', 410);
        await touch(page, 255, 529);
        await capture(page, 'electrical', 542);
        await touch(page, 1480, 535);
        await page.waitForTimeout(2200);
        await touch(page, 1480, 535);
        assert.ok(JSON.parse(await fs.readFile(path.join(data, 'ahg-simulated-electrical-session.json'), 'utf8')).samples.length);

        await touch(page, 800, 40);
        await capture(page, 'ecu-explorer', 805);
        await touch(page, 943, 40);
        await capture(page, 'timeline', 938);

        // Resize the desktop viewport; the native framebuffer stays 1920 x 720.
        await page.setViewportSize({ width: 860, height: 720 });
        await page.waitForTimeout(500);
        await touch(page, 1070, 40);
        await capture(page, 'live-data', 1070);
        const sessionFile = path.join(data, 'ahg-simulated-electrical-session.json');
        const readPins = async () => JSON.parse(await fs.readFile(sessionFile, 'utf8')).pinned;
        const wasPinned = (await readPins()).includes('supplyVoltage');
        await touch(page, 1380, 535);
        assert.equal((await readPins()).includes('supplyVoltage'), !wasPinned);
        await touch(page, 409, 40);

        await page.locator('#stage').focus();
        await page.keyboard.press('Backspace');
        await page.waitForFunction(() => !document.querySelector('#picker').hidden);
        await page.keyboard.press('o');
        await appReady(page);
        await page.waitForTimeout(1200);
        await page.locator('#stage').focus();
        await page.keyboard.press('ArrowUp');
        await page.waitForTimeout(160);
        await page.keyboard.press(']');
        await page.waitForTimeout(500);
        await capture(page, 'rotary-focus', 410);
        await page.locator('#stage').focus();
        await page.keyboard.press('Enter');
        await page.waitForTimeout(300);
        await capture(page, 'rotary-selection', 542);
        const logs = await page.locator('#log').innerText();
        assert.doesNotMatch(logs, /loop MAIN (?:TypeError|RangeError|Error)|app start.*Error/);
        assert.deepEqual(errors, []);
        console.log('Emulator checks passed. Touch, simulated scan and export, logging, Back/Open, rotary input, and native screenshots.');
    } finally { await browser.close(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
