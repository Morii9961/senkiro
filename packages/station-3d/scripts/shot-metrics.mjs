function linear(value) {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function lab(rgb) {
  const [r, g, b] = rgb.map((value) => linear(value / 255));
  const f = (value) => (value > 216 / 24389 ? Math.cbrt(value) : ((24389 / 27) * value + 16) / 116);
  const x = f((r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047);
  const y = f(r * 0.2126729 + g * 0.7151522 + b * 0.072175);
  const z = f((r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

export function hueDistance(first, second) {
  const angle = (rgb) => {
    const [, a, b] = lab(rgb);
    return (Math.atan2(b, a) * 180) / Math.PI;
  };
  const difference = Math.abs(angle(first) - angle(second));
  return Math.min(difference, 360 - difference);
}

export function contrast(foreground, background) {
  const parse = (text) => text.match(/[\d.]+/g)?.map(Number) ?? [];
  const color = parse(foreground);
  const surface = parse(background);
  if (color.length < 3 || surface.length < 3 || surface[3] === 0) {
    return 0;
  }
  const luminance = (rgb) =>
    [0.2126, 0.7152, 0.0722].reduce(
      (sum, coefficient, i) => sum + coefficient * linear(rgb[i] / 255),
      0,
    );
  const [light, dark] = [luminance(color), luminance(surface)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/** Serialised by Playwright to run in the browser against the screenshot pixels. */
export async function readPixels(base64) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const { width, height } = image;
  const ctx = new OffscreenCanvas(width, height).getContext('2d');
  ctx.drawImage(image, 0, 0);
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const rgb = (x, y) => Array.from(rgba.slice((y * width + x) * 4, (y * width + x) * 4 + 3));
  const lut = Array.from({ length: 256 }, (_, value) => {
    const s = value / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const f = (value) => (value > 216 / 24389 ? Math.cbrt(value) : ((24389 / 27) * value + 16) / 116);
  const color = ([red, green, blue]) => {
    const [r, g, b] = [lut[red], lut[green], lut[blue]];
    const x = f((r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047);
    const y = f(r * 0.2126729 + g * 0.7151522 + b * 0.072175);
    const z = f((r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const counts = new Uint32Array(101);
  const [lb, ab, bb] = color(rgb(8, 8));
  let x0 = width;
  let y0 = height;
  let x1 = 0;
  let y1 = 0;
  let count = 0;
  const samples = [];
  for (let y = 5; y < height - 5; y += 1) {
    for (let x = 5; x < width - 5; x += 1) {
      const data = rgb(x, y);
      const [l, a, b] = color(data);
      if ((l - lb) ** 2 + (a - ab) ** 2 + (b - bb) ** 2 <= 36) {
        continue;
      }
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
      counts[Math.round(l)] += 1;
      count += 1;
      // Probe interiors of broad chromatic surfaces, avoiding antialiased outlines and thin bars.
      if (x % 17 === 0 && y % 13 === 0 && l >= 53 && Math.hypot(a, b) >= 12) {
        const planar = [
          [-3, 0],
          [3, 0],
          [0, -3],
          [0, 3],
        ].every(([dx, dy]) => {
          const other = color(rgb(x + dx, y + dy));
          return Math.hypot(other[0] - l, other[1] - a, other[2] - b) <= 4;
        });
        if (planar) {
          samples.push({ x, y, color: data });
        }
      }
    }
  }
  const quantile = (threshold) => {
    let total = 0;
    return counts.findIndex((n) => {
      total += n;
      return total >= threshold * count;
    });
  };
  const w = Math.max(0, x1 - x0 + 1);
  const h = Math.max(0, y1 - y0 + 1);
  return {
    widthShare: w / width,
    heightShare: h / height,
    area: w * h,
    median: quantile(0.5),
    p05: quantile(0.05),
    samples,
  };
}
