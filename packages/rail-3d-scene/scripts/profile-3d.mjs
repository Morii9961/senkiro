import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { arch, cpus, platform, release, totalmem } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { computePercentiles } from '../src/testing/regression-hook.ts';
import {
  CANVAS,
  ENTRY_BUTTON,
  enterCorridor,
  FRAME_LOCK,
  launchBrowser,
  openAtlas,
  outputDirectory,
  readGpu,
  shotOptions,
  VIEWPORT,
  waitForAssets,
  waitForAtlas,
} from './shots-3d.mjs';

const WARMUP_MS = 10_000;
const SAMPLE_MS = 60_000;
const NETWORK = {
  local: null,
  '50mbps': {
    offline: false,
    latency: 40,
    downloadThroughput: 50_000_000 / 8,
    uploadThroughput: 50_000_000 / 8,
  },
};

// Installed before app code. Scope GL instrumentation to the rail canvas, leaving Atlas alone.
function installProbe({ entry, canvasSelector }) {
  const nativeGetContext = HTMLCanvasElement.prototype.getContext;
  const raf = window.requestAnimationFrame.bind(window);
  const contexts = [];
  const known = new WeakSet();
  let rail = null;
  let firstDraw = null;
  let clickedAt = null;
  let recording = null;

  document.addEventListener(
    'click',
    (event) => {
      if (event.target instanceof Element && event.target.closest(entry)) {
        clickedAt = performance.now();
        firstDraw = null;
      }
    },
    true,
  );

  function observeContext(gl) {
    const counts = {};
    const context = { ref: new WeakRef(gl), counts, lost: false };
    const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const pending = [];
    let framebuffer = null;
    let frame = null;
    let disjoint = false;

    gl.canvas.addEventListener('webglcontextlost', () => {
      context.lost = true;
    });
    contexts.push(context);
    for (const kind of [
      'Buffer',
      'Texture',
      'Framebuffer',
      'Renderbuffer',
      'Program',
      'Shader',
      'VertexArray',
      'Sampler',
    ]) {
      const create = `create${kind}`;
      const remove = `delete${kind}`;
      const createNative = gl[create].bind(gl);
      const removeNative = gl[remove].bind(gl);
      const handles = new WeakSet();
      counts[kind] = 0;
      gl[create] = (...args) => {
        const handle = createNative(...args);
        if (handle) {
          handles.add(handle);
          counts[kind] += 1;
        }
        return handle;
      };
      gl[remove] = (handle) => {
        if (handles.delete(handle)) {
          counts[kind] -= 1;
        }
        return removeNative(handle);
      };
    }

    const bindFramebuffer = gl.bindFramebuffer.bind(gl);
    gl.bindFramebuffer = (target, buffer) => {
      if (target !== gl.READ_FRAMEBUFFER) {
        framebuffer = buffer;
      }
      return bindFramebuffer(target, buffer);
    };

    function draw(mode, count, instances = 1) {
      if (firstDraw === null && clickedAt !== null && count > 0 && instances > 0) {
        firstDraw = {
          timestampMs: performance.now(),
          clickToFirstDrawMs: performance.now() - clickedAt,
        };
      }
      if (frame === null) {
        return;
      }
      const triangles =
        (mode === gl.TRIANGLES
          ? Math.floor(count / 3)
          : mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN
            ? Math.max(0, count - 2)
            : 0) * instances;
      frame.drawCalls += 1;
      frame.submittedTriangles += triangles;
      if (framebuffer === null) {
        frame.mainDrawCalls += 1;
        frame.mainTriangles += triangles;
      }
    }

    for (const [method, count, instanceCount] of [
      ['drawArrays', 2],
      ['drawElements', 1],
      ['drawArraysInstanced', 2, 3],
      ['drawElementsInstanced', 1, 4],
    ]) {
      const native = gl[method].bind(gl);
      gl[method] = (...args) => {
        draw(args[0], args[count], instanceCount === undefined ? 1 : args[instanceCount]);
        return native(...args);
      };
    }
    const multi = gl.getExtension('WEBGL_multi_draw');
    if (multi) {
      for (const [method, offset, length, instances] of [
        ['multiDrawArraysWEBGL', 3, 5, null],
        ['multiDrawElementsWEBGL', 1, 6, null],
        ['multiDrawArraysInstancedWEBGL', 3, 7, 5],
        ['multiDrawElementsInstancedWEBGL', 1, 8, 6],
      ]) {
        const native = multi[method].bind(multi);
        multi[method] = (...args) => {
          for (let i = 0; i < args[length]; i += 1) {
            draw(
              args[0],
              args[offset][args[offset + 1] + i],
              instances === null ? 1 : args[instances][args[instances + 1] + i],
            );
          }
          return native(...args);
        };
      }
    }

    function drain() {
      if (!timer || !recording) {
        return;
      }
      disjoint ||= gl.getParameter(timer.GPU_DISJOINT_EXT);
      while (pending.length && gl.getQueryParameter(pending[0].query, gl.QUERY_RESULT_AVAILABLE)) {
        const { query, sample } = pending.shift();
        sample.gpuMs = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
        gl.deleteQuery(query);
      }
    }

    return {
      context,
      timer,
      pending,
      drain,
      get disjoint() {
        return disjoint;
      },
      begin(sample) {
        frame = sample;
        if (!timer || disjoint || pending.length >= 32) {
          return null;
        }
        const query = gl.createQuery();
        if (query) {
          gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
        }
        return query;
      },
      end(query, sample) {
        frame = null;
        if (!query) {
          return;
        }
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        if (sample.drawCalls > 0) {
          pending.push({ query, sample });
        } else {
          gl.deleteQuery(query);
        }
      },
      clearQueries() {
        for (const { query } of pending.splice(0)) {
          gl.deleteQuery(query);
        }
      },
    };
  }

  HTMLCanvasElement.prototype.getContext = function (type, ...args) {
    const gl = nativeGetContext.call(this, type, ...args);
    if (type === 'webgl2' && gl && this.matches(canvasSelector) && !known.has(gl)) {
      known.add(gl);
      rail = observeContext(gl);
    }
    return gl;
  };

  window.requestAnimationFrame = (callback) =>
    raf((timestamp) => {
      const active = recording;
      const scene = rail;
      if (!active || !scene || !Reflect.get(window, '__SENKIRO_RAIL_3D_QA__')) {
        callback(timestamp);
        return;
      }
      scene.drain();
      if (active.complete) {
        callback(timestamp);
        return;
      }
      const sample = {
        timestamp,
        cpuMs: null,
        gpuMs: null,
        drawCalls: 0,
        mainDrawCalls: 0,
        mainTriangles: 0,
        submittedTriangles: 0,
      };
      const query = scene.begin(sample);
      const start = performance.now();
      try {
        callback(timestamp);
      } finally {
        sample.cpuMs = performance.now() - start;
        scene.end(query, sample);
        if (sample.drawCalls > 0) {
          active.frames.push(sample);
          active.complete = timestamp - active.frames[0].timestamp >= active.durationMs;
        }
      }
    });

  Reflect.set(window, '__SENKIRO_PROFILE_PROBE__', {
    firstDraw: () => firstDraw,
    begin: (durationMs) => {
      recording = { startedAt: performance.now(), durationMs, complete: false, frames: [] };
    },
    durationReached: () => recording?.complete === true,
    finished: () => recording?.complete === true && (rail?.pending.length ?? 0) === 0,
    stop: () => {
      rail.drain();
      const result = {
        ...recording,
        gpuSupported: !!rail.timer,
        gpuDisjoint: rail.disjoint,
        gpuPending: rail.pending.length,
      };
      rail.clearQueries();
      recording = null;
      return result;
    },
    resources: () => {
      // Keep only weak GL references so the probe cannot keep a detached canvas alive.
      if (!document.querySelector(canvasSelector)) {
        rail = null;
      }
      return contexts.map(({ ref, counts, lost }) => {
        const gl = ref.deref();
        const connected = gl?.canvas.isConnected ?? false;
        return { retained: !!gl, connected, lost, pendingDeletes: { ...counts } };
      });
    },
  });
}

function powerPlan() {
  if (platform() !== 'win32') {
    return null;
  }
  try {
    return execFileSync('powercfg.exe', ['/getactivescheme'], {
      encoding: 'utf8',
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
}

function powerSource() {
  if (platform() !== 'win32') {
    return null;
  }
  try {
    const result = execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        'Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SystemInformation]::PowerStatus.PowerLineStatus',
      ],
      { encoding: 'utf8', timeout: 5000, windowsHide: true },
    ).trim();
    return { Online: 'AC', Offline: 'battery' }[result] ?? null;
  } catch {
    return null;
  }
}

async function newContext(browser) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
    timezoneId: 'Asia/Tokyo',
  });
  await context.addInitScript(installProbe, { entry: ENTRY_BUTTON, canvasSelector: CANVAS });
  return context;
}

async function cdpNetwork(session, network) {
  await session.send('Network.enable');
  if (network) {
    await session.send('Network.emulateNetworkConditions', network);
  }
}

async function startup(page, url, audit) {
  await openAtlas(page, url);
  audit.reset();
  await enterCorridor(page);
  await page.waitForFunction(
    () => Reflect.get(window, '__SENKIRO_PROFILE_PROBE__').firstDraw() !== null,
  );
  const first = await page.evaluate(() =>
    Reflect.get(window, '__SENKIRO_PROFILE_PROBE__').firstDraw(),
  );
  await waitForAssets(page);
  const fullAssetsMs = await page.evaluate(
    (firstDrawMs) => performance.now() - firstDrawMs,
    first.timestampMs - first.clickToFirstDrawMs,
  );
  return {
    clickToFirstDrawMs: first.clickToFirstDrawMs,
    clickToFullAssetsObservedMs: fullAssetsMs,
    ...audit.read(),
  };
}

function auditCache(session) {
  const servedFromCache = new Set();
  const httpStatuses = new Map();
  const resources = new Map();
  let active = false;
  session.on('Network.requestServedFromCache', ({ requestId }) => servedFromCache.add(requestId));
  session.on('Network.responseReceived', ({ requestId, response }) => {
    if (active && /^https?:/.test(response.url)) {
      resources.set(requestId, {
        url: new URL(response.url).pathname,
        status: response.status,
        cacheHit: response.fromDiskCache || response.fromPrefetchCache,
        bytes: null,
      });
    }
  });
  session.on('Network.responseReceivedExtraInfo', ({ requestId, statusCode }) => {
    httpStatuses.set(requestId, statusCode);
  });
  session.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
    if (resources.has(requestId)) {
      resources.get(requestId).bytes = encodedDataLength;
    }
  });
  return {
    reset() {
      resources.clear();
      servedFromCache.clear();
      httpStatuses.clear();
      active = true;
    },
    read() {
      const requests = [...resources].map(([id, record]) => ({
        ...record,
        cacheHit: !!record.cacheHit || servedFromCache.has(id),
        revalidated: httpStatuses.get(id) === 304,
      }));
      return {
        requests,
        observedCacheHits: requests.filter(({ cacheHit }) => cacheHit).length,
        observedRevalidations: requests.filter(({ revalidated }) => revalidated).length,
      };
    },
  };
}

async function playback(page, tier) {
  await page.evaluate(
    (frame) => {
      const qa = Reflect.get(window, '__SENKIRO_RAIL_3D_QA__');
      qa.applyDeterministicState(frame);
    },
    {
      ...FRAME_LOCK,
      qualityTier: tier,
      checkpointName: 'K0',
      lightingPreset: 'noon',
      cameraPreset: 'forward',
    },
  );
  const play = page.locator('[data-rail-3d-play-toggle]');
  await page.locator('[data-rail-3d-play-toggle][aria-pressed="false"]').waitFor();
  await page.locator('[data-rail-3d-checkpoint="K0"]').click();
  await play.click();
  await page.locator('[data-rail-3d-play-toggle][aria-pressed="true"]').waitFor();
}

async function getTelemetry(page) {
  return page.evaluate(() => Reflect.get(window, '__SENKIRO_RAIL_3D_QA__').getTelemetry());
}

function analyzeFrames(measurement, tier) {
  const samples = measurement.frames;
  assert(
    samples.length > 1 && measurement.complete,
    'Expected a completed 60-second render sample.',
  );
  assert(samples[0].timestamp - measurement.startedAt < SAMPLE_MS / 10, 'No early render frames.');
  const elapsedMs = samples.at(-1).timestamp - samples[0].timestamp;
  assert(elapsedMs >= SAMPLE_MS, 'Render interval coverage is below 60 seconds.');
  const intervals = samples.slice(1).map((sample, index) => ({
    fromMs: samples[index].timestamp - samples[0].timestamp,
    toMs: sample.timestamp - samples[0].timestamp,
    ms: sample.timestamp - samples[index].timestamp,
  }));
  const frameMs = computePercentiles(intervals.map(({ ms }) => ms));
  const missingFrameThresholdMs = tier === 'default' ? 1.5 * (1000 / 60) : 1.5 * (1000 / 30);
  const gpuTimerQueryMs =
    measurement.gpuSupported && !measurement.gpuDisjoint
      ? computePercentiles(samples.map(({ gpuMs }) => gpuMs))
      : null;
  if (gpuTimerQueryMs === null) {
    for (const sample of samples) {
      sample.gpuMs = null;
    }
  }
  return {
    ...measurement,
    sampledFrameSpanMs: elapsedMs,
    frameMs,
    firstSampleOffsetMs: samples[0].timestamp - measurement.startedAt,
    lastSampleOffsetMs: samples.at(-1).timestamp - measurement.startedAt,
    cpuUpdateAndSubmitMs: computePercentiles(samples.map(({ cpuMs }) => cpuMs)),
    gpuTimerQueryMs,
    gpuTimerStatus: !measurement.gpuSupported
      ? 'unavailable'
      : measurement.gpuDisjoint
        ? 'disjoint'
        : gpuTimerQueryMs
          ? 'valid'
          : 'no-result',
    missingFrameThresholdMs,
    missingFrameIntervals: intervals.filter(({ ms }) => ms > missingFrameThresholdMs),
    drawCalls: computePercentiles(samples.map(({ drawCalls }) => drawCalls)),
    mainViewTriangles: computePercentiles(samples.map(({ mainTriangles }) => mainTriangles)),
    allPassTriangles: computePercentiles(
      samples.map(({ submittedTriangles }) => submittedTriangles),
    ),
  };
}

async function idleSample(page, session) {
  await page.waitForFunction(() => !Reflect.get(window, '__SENKIRO_RAIL_3D_QA__'));
  await page.evaluate(() => Reflect.get(window, '__SENKIRO_PROFILE_PROBE__').resources());
  await session.send('HeapProfiler.collectGarbage');
  const heap = await session.send('Runtime.getHeapUsage');
  const contexts = await page.evaluate(() =>
    Reflect.get(window, '__SENKIRO_PROFILE_PROBE__').resources(),
  );
  const retainedRailContexts = contexts.filter(({ retained, lost }) => retained && !lost);
  const retainedResourceCounts = {};
  for (const context of retainedRailContexts) {
    for (const [kind, count] of Object.entries(context.pendingDeletes)) {
      retainedResourceCounts[kind] = (retainedResourceCounts[kind] ?? 0) + count;
    }
  }
  return {
    heap,
    contexts,
    retainedRailContextCount: retainedRailContexts.length,
    retainedResourceCounts,
  };
}

async function samplePerformance(page, session, url, tier, report) {
  await openAtlas(page, url);
  report.leak.initial = await idleSample(page, session);
  await enterCorridor(page);
  await waitForAssets(page);
  await playback(page, tier);
  await page.waitForTimeout(WARMUP_MS);
  // Start the measured replay at K0 after a separate warm-up pass.
  await playback(page, tier);
  const startTelemetry = await getTelemetry(page);
  await page.evaluate((duration) => {
    const qa = Reflect.get(window, '__SENKIRO_RAIL_3D_QA__');
    qa.resetTelemetrySamples();
    Reflect.get(window, '__SENKIRO_PROFILE_PROBE__').begin(duration);
  }, SAMPLE_MS);
  await page.waitForFunction(
    () => Reflect.get(window, '__SENKIRO_PROFILE_PROBE__').durationReached(),
    null,
    { timeout: SAMPLE_MS + 30_000, polling: 250 },
  );
  await page
    .waitForFunction(() => Reflect.get(window, '__SENKIRO_PROFILE_PROBE__').finished(), null, {
      timeout: 3500,
      polling: 125,
    })
    .catch(() => {});
  const raw = await page.evaluate(() => Reflect.get(window, '__SENKIRO_PROFILE_PROBE__').stop());
  report.steady = {
    startTelemetry,
    endTelemetry: await getTelemetry(page),
    ...analyzeFrames(raw, tier),
  };
  await page.keyboard.press('Escape');
  await waitForAtlas(page);
  report.leak.afterProfile = await idleSample(page, session);
  for (let cycle = 1; cycle <= 10; cycle += 1) {
    await enterCorridor(page);
    await waitForAssets(page);
    const telemetry = await getTelemetry(page);
    const active = {
      resourceCounts: telemetry.resourceCounts,
      cpuBackingBytes: telemetry.cpuBackingBytes,
      gpuMemoryEstimateBytes: telemetry.gpuMemoryEstimateBytes,
    };
    await page.keyboard.press('Escape');
    await waitForAtlas(page);
    report.leak.cycles.push({ cycle, active, idle: await idleSample(page, session) });
  }
}

function evaluateGates(report) {
  const { steady, startup, leak, tier } = report;
  const defaultTier = tier === 'default';
  const compare = (value, limit) => ({
    value,
    limit,
    pass: value === null ? null : value <= limit,
  });
  const values = leak.cycles.map(({ idle }) => idle.retainedRailContextCount);
  const measureStartup = (runs) =>
    computePercentiles(runs.map(({ clickToFirstDrawMs }) => clickToFirstDrawMs));
  report.startup.coldMs = measureStartup(startup.cold);
  report.startup.warmMs = measureStartup(startup.warm);
  return {
    frameP50: compare(steady.frameMs.p50, defaultTier ? 16.7 : 33.3),
    frameP95: compare(steady.frameMs.p95, defaultTier ? 22 : 40),
    drawCalls: defaultTier ? compare(steady.drawCalls.max, 400) : null,
    mainViewTriangles: defaultTier ? compare(steady.mainViewTriangles.max, 1_000_000) : null,
    gpuP95: defaultTier ? compare(steady.gpuTimerQueryMs?.p95 ?? null, 16) : null,
    cpuP95: compare(steady.cpuUpdateAndSubmitMs.p95, 6),
    coldP95: compare(report.startup.coldMs.p95, 5000),
    warmP95: compare(report.startup.warmMs.p95, 1500),
    idleRailContexts: compare(Math.max(...values.slice(2)), 0),
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      ...shotOptions,
      tier: { type: 'string', default: 'default' },
      network: { type: 'string', default: 'local' },
      enforce: { type: 'boolean', default: false },
    },
  });
  assert(['default', 'compat'].includes(values.tier), 'Use --tier default or compat.');
  assert(Object.hasOwn(NETWORK, values.network), 'Use --network local or 50mbps.');
  const out = await outputDirectory(values.out, 'senkiro-p35-3d-profile-');
  const browser = await launchBrowser(values.channel);
  const report = {
    format: 1,
    resolution: VIEWPORT,
    dpr: 1,
    warmupMs: WARMUP_MS,
    sampleDurationMs: SAMPLE_MS,
    tier: values.tier,
    device: {
      os: platform(),
      release: release(),
      arch: arch(),
      cpu: cpus()[0]?.model ?? null,
      logicalCpus: cpus().length,
      memoryBytes: totalmem(),
      powerPlan: powerPlan(),
      powerSource: powerSource(),
      browser: browser.version(),
      channel: values.channel ?? null,
      gpu: null,
      gl: null,
    },
    url: values.url,
    network: { mode: values.network, cdp: NETWORK[values.network] },
    startup: { cold: [], warm: [] },
    steady: null,
    leak: { initial: null, afterProfile: null, cycles: [] },
    gates: null,
  };
  try {
    report.device.gpu = await readGpu(browser);
    for (let i = 0; i < 5; i += 1) {
      const context = await newContext(browser);
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(45_000);
        const session = await context.newCDPSession(page);
        await cdpNetwork(session, NETWORK[values.network]);
        await session.send('Network.clearBrowserCache');
        const audit = auditCache(session);
        report.startup.cold.push(await startup(page, values.url, audit));
        report.startup.warm.push(await startup(page, values.url, audit));
      } finally {
        await context.close();
      }
      process.stdout.write(`[profile] cold and warm startup pair ${i + 1}/5\n`);
    }
    const context = await newContext(browser);
    const page = await context.newPage();
    page.setDefaultTimeout(45_000);
    const session = await context.newCDPSession(page);
    await cdpNetwork(session, NETWORK[values.network]);
    await samplePerformance(page, session, values.url, values.tier, report);
    report.device.gl = report.steady.startTelemetry.capabilities;
    report.gates = evaluateGates(report);
    assert.equal(report.leak.cycles.length, 10);
    if (values.enforce) {
      assert(
        !Object.values(report.gates).some((gate) => gate?.pass === false),
        'Measured budget exceeded. See profile.json.',
      );
    }
  } finally {
    await browser.close();
    await writeFile(join(out, 'profile.json'), JSON.stringify(report, null, 2));
    process.stdout.write(`[profile] ${out}\n`);
  }
}

await main();
