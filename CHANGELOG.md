# Changelog

## [15.5.98](https://github.com/Tonejs/Tone.js/compare/15.1.22...HEAD)

### Features

- Updated Readme ([#1538](https://github.com/Tonejs/Tone.js/pull/1538)) (`6cbc596`)
- **examples:** Rewritten examples ui ([#1534](https://github.com/Tonejs/Tone.js/pull/1534)) (`2993f08`)
- Analyzer template to infer channel count from constructor ([#1451](https://github.com/Tonejs/Tone.js/pull/1451)) (`0e670e3`)
- typescript "strict" ([#1446](https://github.com/Tonejs/Tone.js/pull/1446)) (`a3cf2f8`)
- option to use usermedia constraints ([#1330](https://github.com/Tonejs/Tone.js/pull/1330)) (`e112093`)
- onContextRunning ([#1407](https://github.com/Tonejs/Tone.js/pull/1407)) (`b28244a`)
- Deprecating getConstant ([#1406](https://github.com/Tonejs/Tone.js/pull/1406)) (`95311c2`)
- added width argument for AutoPanner ([#1399](https://github.com/Tonejs/Tone.js/pull/1399)) (`4b6117d`)
- Reverse delay ([#1395](https://github.com/Tonejs/Tone.js/pull/1395)) (`1cb07e6`)
- Transport.setTicksAtTime and Transport.setSecondsAtTime ([#1375](https://github.com/Tonejs/Tone.js/pull/1375)) (`e9612ec`)
- Player Progress ([#1364](https://github.com/Tonejs/Tone.js/pull/1364)) (`e8ca4c2`)

### Bug Fixes

- **Transport:** events missed at fractional tick start offsets ([#1586](https://github.com/Tonejs/Tone.js/pull/1586)) (`56f7d84`)
- **PolySynth:** release a note that is played again after releaseAll ([#1578](https://github.com/Tonejs/Tone.js/pull/1578)) (`b4c4559`)
- **transport:** loop at loopEnd when it converts to just over a whole tick ([#1543](https://github.com/Tonejs/Tone.js/pull/1543)) (`801f45b`)
- **Part:** cancel everything when cancel() is called without a time ([#1579](https://github.com/Tonejs/Tone.js/pull/1579)) (`f8c1fac`)
- **transport:** don't land a tick early when seconds convert to just under a tick ([#1542](https://github.com/Tonejs/Tone.js/pull/1542)) (`c0d6645`)
- **Solo:** unmute the other instances when a soloed one is disposed ([#1577](https://github.com/Tonejs/Tone.js/pull/1577)) (`2ad85c7`)
- **ToneAudioWorklet:** keep the channel count fixed in native contexts ([#1591](https://github.com/Tonejs/Tone.js/pull/1591)) (`734c227`)
- **ToneEvent:** don't throw in get() when value is null ([#1587](https://github.com/Tonejs/Tone.js/pull/1587)) (`6ee5349`)
- **OnePoleFilter:** keep the filter stable at high frequencies ([#1588](https://github.com/Tonejs/Tone.js/pull/1588)) (`c6c395c`)
- **Loop:** apply the mute option passed to the constructor ([#1581](https://github.com/Tonejs/Tone.js/pull/1581)) (`baf9dab`)
- **OmniOscillator:** apply the mute option passed to the constructor ([#1582](https://github.com/Tonejs/Tone.js/pull/1582)) (`beff118`)
- **Sequence:** reschedule edits to nested events ([#1566](https://github.com/Tonejs/Tone.js/pull/1566)) (`18ff813`)
- **examples:** update docs links ([#1564](https://github.com/Tonejs/Tone.js/pull/1564)) (`09c4566`)
- **Sequence:** forward state and cancel() to the internal Part ([#1563](https://github.com/Tonejs/Tone.js/pull/1563)) (`5bacb23`)
- **Emitter:** remove once callback before invoking it ([#1562](https://github.com/Tonejs/Tone.js/pull/1562)) (`792db77`)
- **Param:** evaluate chained setTargetAtTime curves in getValueAtTime ([#1559](https://github.com/Tonejs/Tone.js/pull/1559)) (`71b058f`)
- linearRampToValue when time is the same on TickSignal ([#1561](https://github.com/Tonejs/Tone.js/pull/1561)) (`f99515b`)
- finish loading mixed sample sources ([#1551](https://github.com/Tonejs/Tone.js/pull/1551)) (`6359d4a`)
- use the smoothing passed to FFT ([#1550](https://github.com/Tonejs/Tone.js/pull/1550)) (`885db1d`)
- **PatternGenerator:** play both values in alternateUp and alternateDown ([#1546](https://github.com/Tonejs/Tone.js/pull/1546)) (`8d6e28a`)
- **recorder:** resolve start promise when resuming ([#1532](https://github.com/Tonejs/Tone.js/pull/1532)) (`6869419`)
- **Time:** carry sixteenths that round up to 4 into the next beat ([#1540](https://github.com/Tonejs/Tone.js/pull/1540)) (`7e1389f`)
- Setting Constant Source Nodes to 0 ([#1535](https://github.com/Tonejs/Tone.js/pull/1535)) (`72efcb5`)
- keep a buffer's onload when it is wrapped before it loads ([#1529](https://github.com/Tonejs/Tone.js/pull/1529)) (`feb1375`)
- **Oscillator:** cache periodic waves by sample rate ([#1528](https://github.com/Tonejs/Tone.js/pull/1528)) (`c10c498`)
- Clock delivers state events and tick callbacks in time order ([#1515](https://github.com/Tonejs/Tone.js/pull/1515)) (`1dd7eaa`)
- changelog import ([#1527](https://github.com/Tonejs/Tone.js/pull/1527)) (`97cfc4d`)
- stop the native node once stop() takes effect ([#1522](https://github.com/Tonejs/Tone.js/pull/1522)) (`61aa95f`)
- Sampler.get() returns urls, baseUrl, onload and onerror ([#1508](https://github.com/Tonejs/Tone.js/pull/1508)) (`3ccb8ad`)
- **PatternGenerator:** keep randomWalk within the value range ([#1484](https://github.com/Tonejs/Tone.js/pull/1484)) (`023f6e4`)
- **ToneConstantSource:** preserve delayed start time ([#1458](https://github.com/Tonejs/Tone.js/pull/1458)) (`46ba41e`)
- clear pending ticks on stop when lastUpdated clock tick is behind `now()` ([#1514](https://github.com/Tonejs/Tone.js/pull/1514)) (`2586b2e`)
- TickSource skips the boundary tick when started between integer ticks ([#1504](https://github.com/Tonejs/Tone.js/pull/1504)) (`3995e16`)
- chromium issue on mac with waveform rendering ([#1497](https://github.com/Tonejs/Tone.js/pull/1497)) (`eaa580b`)
- Timeline.forEachBetween skips events sharing the range start time ([#1506](https://github.com/Tonejs/Tone.js/pull/1506)) (`50c62ec`)
- Part start/stop issues ([#1496](https://github.com/Tonejs/Tone.js/pull/1496)) (`769fca5`)
- Clock.start() flushes pending events/ticks before advancing a stale _lastUpdate ([#1487](https://github.com/Tonejs/Tone.js/pull/1487)) (`2e0b55e`)
- **test:** remove focused test modifiers ([#1453](https://github.com/Tonejs/Tone.js/pull/1453)) (`ac4cd10`)
- Checking for circular dependencies ([#1447](https://github.com/Tonejs/Tone.js/pull/1447)) (`4847d58`)
- Making clearInterval more efficient ([#1445](https://github.com/Tonejs/Tone.js/pull/1445)) (`b63dd9a`)
- Double tick trigger ([#1444](https://github.com/Tonejs/Tone.js/pull/1444)) (`24276e8`)
- handles playbackRate adjustment with Player ([#1443](https://github.com/Tonejs/Tone.js/pull/1443)) (`a766f61`)
- Offline callbacks use OfflineContext for rendering ([#1442](https://github.com/Tonejs/Tone.js/pull/1442)) (`95ae107`)
- TransportTime quantization issue ([#1441](https://github.com/Tonejs/Tone.js/pull/1441)) (`4579ea7`)
- npm publish ([#1413](https://github.com/Tonejs/Tone.js/pull/1413)) (`4438089`)
- --access public on publish ([#1412](https://github.com/Tonejs/Tone.js/pull/1412)) (`13d16a6`)
- fix npm perms ([#1411](https://github.com/Tonejs/Tone.js/pull/1411)) (`d0cbeb0`)
- updating npm perms ([#1410](https://github.com/Tonejs/Tone.js/pull/1410)) (`78a7a9b`)
- npm token ([#1409](https://github.com/Tonejs/Tone.js/pull/1409)) (`a017e66`)
- Updating NPM permissions ([#1408](https://github.com/Tonejs/Tone.js/pull/1408)) (`4f8033c`)
- minimum meter value ([#1404](https://github.com/Tonejs/Tone.js/pull/1404)) (`5dd4f61`)
- clean up oscillator connections onended ([#1393](https://github.com/Tonejs/Tone.js/pull/1393)) (`d27e6c1`)
- setting seconds fails with certain times ([#1380](https://github.com/Tonejs/Tone.js/pull/1380)) (`4150a22`)
- Connect and disconnect using signalConnect / signalDisconnect (`797dae4`)
- Signal disconnect ([#1373](https://github.com/Tonejs/Tone.js/pull/1373)) (`13df9b3`)
- **ci:** only run semantic pull request on pull_request ([#1367](https://github.com/Tonejs/Tone.js/pull/1367)) (`4ff2e8d`)

### Refactoring

- use optional chaining to reduce branching ([#1512](https://github.com/Tonejs/Tone.js/pull/1512)) (`ad84530`)

### Documentation

- Don't expose deprecated items by removing Category tag ([#1552](https://github.com/Tonejs/Tone.js/pull/1552)) (`47f49da`)
- Fix typo in effectSend comment ([#1398](https://github.com/Tonejs/Tone.js/pull/1398)) (`8f019fc`)
- update clock docs (`ee43c94`)
- Export Transport, Destination, Listener and Draw ([#1371](https://github.com/Tonejs/Tone.js/pull/1371)) (`fdaf8c1`)

### Chores

- **deps:** Bump websocket-driver and webpack-dev-server ([#1553](https://github.com/Tonejs/Tone.js/pull/1553)) (`72b45c6`)
- Updating examples testers ([#1539](https://github.com/Tonejs/Tone.js/pull/1539)) (`917514f`)
- **deps:** Bump @simple-git/argv-parser and simple-git ([#1519](https://github.com/Tonejs/Tone.js/pull/1519)) (`59f486c`)
- **deps:** Bump serialize-javascript and mocha ([#1494](https://github.com/Tonejs/Tone.js/pull/1494)) (`2610ef9`)
- **deps:** Bump brace-expansion ([#1485](https://github.com/Tonejs/Tone.js/pull/1485)) (`d8e056c`)
- Adding PR links to the CHANGELOG.md ([#1478](https://github.com/Tonejs/Tone.js/pull/1478)) (`fe84ff9`)
- putting skip comment in the body ([#1466](https://github.com/Tonejs/Tone.js/pull/1466)) (`c12e12a`)
- updating to version 24 ([#1465](https://github.com/Tonejs/Tone.js/pull/1465)) (`22518d5`)
- **deps:** Bump esbuild and @web/dev-server-esbuild ([#1460](https://github.com/Tonejs/Tone.js/pull/1460)) (`7220375`)
- fixing release auth ([#1464](https://github.com/Tonejs/Tone.js/pull/1464)) (`5f62bc3`)
- release uses bot ([#1463](https://github.com/Tonejs/Tone.js/pull/1463)) (`fd6c7e6`)
- setting up releases ([#1462](https://github.com/Tonejs/Tone.js/pull/1462)) (`fabcd14`)
- npm audit fix ([#1440](https://github.com/Tonejs/Tone.js/pull/1440)) (`4a00df5`)
- **deps:** Bump qs and express ([#1437](https://github.com/Tonejs/Tone.js/pull/1437)) (`cf7062b`)
- fix coverage link and type context-running tests ([#1435](https://github.com/Tonejs/Tone.js/pull/1435)) (`106c934`)
- **deps:** Bump ip-address and socks ([#1433](https://github.com/Tonejs/Tone.js/pull/1433)) (`843be22`)
- **deps:** Bump picomatch ([#1426](https://github.com/Tonejs/Tone.js/pull/1426)) (`4e030e8`)
- **deps:** Bump minimatch ([#1416](https://github.com/Tonejs/Tone.js/pull/1416)) (`db13709`)
- **deps:** Bump qs and body-parser ([#1403](https://github.com/Tonejs/Tone.js/pull/1403)) (`723ad4e`)
- **deps:** Bump qs and express ([#1396](https://github.com/Tonejs/Tone.js/pull/1396)) (`a96eb37`)
- **deps:** Bump on-headers and compression ([#1356](https://github.com/Tonejs/Tone.js/pull/1356)) (`feffad4`)
- updating license year ([#1372](https://github.com/Tonejs/Tone.js/pull/1372)) (`0174ba4`)
- **ci:** only running title validator on PR ([#1370](https://github.com/Tonejs/Tone.js/pull/1370)) (`36f67b6`)
- **ci:** updating Tone.js version on semantic release ([#1369](https://github.com/Tonejs/Tone.js/pull/1369)) (`37e9862`)
- **ci:** Adding semantic release ([#1368](https://github.com/Tonejs/Tone.js/pull/1368)) (`b74399e`)
- small nit change to changelog (`20fa955`)
- updating Changelog (`32ce675`)

## [15.1.22](https://github.com/Tonejs/Tone.js/compare/14.7.39...15.1.22) — 2025-04-27

### Features

- sub-tick scheduling (`33e14d0`)

### Bug Fixes

- loading non relative URLs (`f7bdff0`)
- load base64 encoded sounds when baseUrl is not empty (`a771811`)
- should set _sync in this.sync (`75f591a`)
