# Infocal Homage — Active Max

## Build (standalone repo)

```powershell
npm install
npm run build
npm test
npm run preview
```

The artwork generator uses the locally installed Windows Bahnschrift font and
the supplied `height_lines_1.svg`. `assets/active-max/` and `preview.png` are
committed, so `npm run build` can also be run without regenerating artwork.

Personal 480×480 Zepp OS watch face. Fixed fields, clockwise from top: date, first world clock (label `EST.`), daily distance in km, battery percentage, steps, next sunrise/sunset. Current temperature and weather above time; heart rate and six-segment zone indicator below. Sparse outlined-time AOD.

## Version 1.0.0

First completed personal design. Original triple-line numerals have normalized visible cap heights and baselines, with a longer foot on 2. Proportional normal-time cells use explicit centred positioning with 5px gaps inside each pair and 8px between hours and minutes. Six heart-rate bands span 50–130 bpm with the highlight following the arrow. The bundled scripts verify numeral alignment, heart-rate band boundaries and Washington daylight-saving transitions.

## Build and install

Version 1.0.2 adds an invisible 112×96px Weather app shortcut over the weather icon and temperature, using native IMG_CLICK / WEATHER_CURRENT navigation. Normal display only. It includes the 1.0.1 heart-rate fix. Confirm native app navigation on the Active Max after installation.

Node.js is already installed; development dependencies are local to this folder.

```powershell
npm.cmd run build
npx.cmd zeus login
npm.cmd run preview
```

Log in personally using the Zepp account paired to the watch. Scan the resulting preview QR with Zepp Developer Mode. `app.json` currently uses the development placeholder appId `1000000`; replace it with your own Zepp Console watch-face ID before distribution or if the preview service requires a registered ID. No store publication has been performed.

## Design and data notes

- Time digits use original three-line geometric paths defined in `scripts/assets.cjs`, inspired by the Balance 2. Small glyph PNGs use locally installed Windows Bahnschrift. Regenerating labels needs this local font. Do not redistribute Microsoft's source font.
- Contours use the supplied `height_lines_1.svg` and are flattened into the background.
- Weather icons are original vector drawings rasterized by the asset script. Several condition codes share a symbol intentionally.
- Temperature uses the native weather widget and the watch's temperature unit. Weather availability and refresh depend on Zepp sync. `--` is used for missing sun/heart/world-clock data.
- World time reads the first configured world clock, trying both documented API names. If firmware returns no valid entry, it calculates Washington time from UTC with current US daylight-saving rules. The requested label stays `EST.` in summer too. Run `node scripts/test-world-clock.cjs` to check API fallbacks and DST transitions.
- Version 1.0.3 corrects daily distance conversion from metres to kilometres (divide by 1000). Previous versions incorrectly assumed centimetres and divided by 100000. The one-decimal format rounds 970 metres to 1.0KM. Confirm against the Activity app after installing this correction. Missing/invalid data displays -- instead of a false zero. Run `node scripts/test-distance.cjs` for conversion checks.
- Heart rate shows `heart.last`, the latest successful measurement, using the sensor instance LAST event (global fallback) and normal minute refreshes. It never subscribes to CURRENT, which the 1.0 API documents as enabling continuous measurement. Version 1.0.1 fixes stale CURRENT masking newer LAST readings. The personal display scale has six equal bands spanning 50–130 bpm; readings outside that range clamp to the nearest end segment. Integer readings map to ≤63, 64–76, 77–89, 90–103, 104–116, ≥117 bpm. These are fixed display bands, not imported app training zones. At 85 bpm the third segment is highlighted.
- Normal time uses explicit image-digit placement updated on minute/sensor events; AOD uses the native time widget. No continuously running polling timer or extra heart-rate measurements.

`preview.png` is a 480×480 rendering of the actual source using sample sensor data, not a screenshot from hardware. Compile success does not verify on-watch API behavior. Check time updates, rotation, weather, sun event rollover, world clock, distance units, heart-rate events and AOD on the device.
