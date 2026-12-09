const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const runtime = fs.readFileSync(path.join(root, 'watchface/index.js'), 'utf8');

test('manifest keeps the personal face identity', () => {
  assert.equal(manifest.app.appType, 'watchface');
  assert.equal(manifest.app.appId, 1000000);
  assert.equal(manifest.app.version.name, '1.0.10');
});

test('runtime keeps the Homage data fields and weather shortcut', () => {
  assert.match(runtime, /formatDailyDistance/);
  assert.match(runtime, /heartZone/);
  assert.match(runtime, /WEATHER_CURRENT/);
  assert.ok(fs.existsSync(path.join(root, 'assets/active-max/weather-tap.png')));
});

test('clock and contour assets are committed', () => {
  assert.ok(fs.existsSync(path.join(root, 'assets/active-max/hour/0.png')));
  assert.ok(fs.existsSync(path.join(root, 'height_lines_1.svg')));
});
