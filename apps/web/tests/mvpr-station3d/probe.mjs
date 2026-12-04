export async function instrumentStation(page) {
  await page.addInitScript(() => {
    window.stationProbe = { controller: null, frames: [], stage: [], contextLoss: 0 };
    window.addEventListener(
      'webglcontextlost',
      (event) => {
        if (event.target.closest('[data-station-viewport]')) {
          window.stationProbe.contextLoss++;
        }
      },
      true,
    );
  });
  await page.route(/\/assets\/(?:station-explorer-|index-)[^/]+\.js$/, async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    if (!source.includes('this.options.onFrame?.(this.getStats())')) {
      return route.fulfill({ response });
    }
    let body = source.replace(
      'this.options.onFrame?.(this.getStats())',
      '(window.stationProbe.controller=this,window.stationProbe.frames.push({time:performance.now(),...this.getStats()}),this.options.onFrame?.(this.getStats()))',
    );
    body = body.replace(
      /this\.renderer\.render\((this\.scene,this\.camera)\)/,
      '(window.stationProbe.start=performance.now(),this.renderer.render($1),window.stationProbe.stage.push([performance.now()-window.stationProbe.start,performance.now()]))',
    );
    body = body.replace(
      'this.framesRendered+=1',
      '(window.stationProbe.stage.at(-1)[1]=performance.now()-window.stationProbe.stage.at(-1)[1]),this.framesRendered+=1',
    );
    if (process.env.SENKIRO_PROFILE === 'no-labels') {
      body = body.replace('this.labelLayer?.update(', 'false&&this.labelLayer?.update(');
    }
    await route.fulfill({ response, body });
  });
}

export async function sceneSnapshot(page) {
  return page.evaluate(() => {
    const c = window.stationProbe?.controller;
    if (!c) {
      return null;
    }
    const canvas = c.renderer.domElement;
    const gl = c.renderer.getContext();
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const pose = c.currentPose();
    const box = canvas.getBoundingClientRect();
    return {
      state: c.getState(),
      pose: { ...pose, target: pose.target.toArray(), direction: pose.direction.toArray() },
      floorCount: new Set(c.dataset?.levels.map((level) => level.ordinal)).size,
      renderer: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      dpr: devicePixelRatio,
      physical: [canvas.width, canvas.height],
      css: [box.x, box.y, box.width, box.height],
      info: { ...c.renderer.info.memory },
      stats: c.getStats(),
    };
  });
}

export function waitForScene(page, previous = -1) {
  return page.waitForFunction(
    (previous) => {
      const controller = window.stationProbe?.controller;
      return Boolean(
        controller &&
          controller.getStats().framesRendered > previous &&
          document.querySelector('[data-station-viewport] canvas') ===
            controller.renderer.domElement,
      );
    },
    previous,
    { timeout: 45000 },
  );
}
