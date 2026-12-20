/** Small, native-resolution pixel scenes. Only the avatar and the route move.
 * Each trip through the four landscapes gets its own terrain, skyline and lights. */
export const WIDTH = 240;
export const HEIGHT = 96;
export const trail = [78, 80, 77, 74, 76, 80, 78, 74];

const palettes = [
  // Sky, horizon, glow, sun, distant hills, ridges, water, reflection, foliage, shade.
  ['#28478b', '#fc9186', '#ffd6a2', '#fff7b4', '#956392', '#554d8b', '#587cb1', '#ffbc91', '#204a61', '#102640'],
  ['#0c355f', '#42b5cb', '#b6f3df', '#fff7cb', '#5a96b2', '#386781', '#4b9eae', '#9ad9ce', '#1d505a', '#0b2f3e'],
  ['#252456', '#9f64ae', '#f69498', '#ffdfaf', '#855e9c', '#574477', '#665a9f', '#fc9baf', '#303367', '#191b43'],
  ['#102559', '#2d79ae', '#7fe9c8', '#d2f9fb', '#5087a4', '#325684', '#2d5483', '#66acc3', '#1e3a65', '#0a1c3e'],
];

export function paintPanorama(ctx: CanvasRenderingContext2D, chapter: number) {
  const biome = chapter % palettes.length;
  const [sky, dusk, rim, sun, far, ridge, lake, glint, pine, ink] = palettes[biome];
  let seed = 134 + chapter * 37;
  const rand = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  };
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
  }
  function disk(x: number, y: number, r: number, color: string) {
    for (let j = -r; j <= r; j++) {
      const w = Math.round(Math.sqrt(r * r - j * j));
      rect(x - w, y + j, 2 * w + 1, 1, color);
    }
  }
  function tree(x: number, y: number, h: number, color: string) {
    rect(x, y - h, 1, h, color);
    for (let j = 0; j < h - 2; j++) {
      const w = Math.floor(j * 0.19 + (j % 4) * 0.6);
      rect(x - w, y - h + j, 1 + 2 * w, 1, color);
    }
  }
  const gradient = ctx.createLinearGradient(0, 0, 0, 52);
  gradient.addColorStop(0, sky);
  gradient.addColorStop(0.7, dusk);
  gradient.addColorStop(1, rim);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < 53; i++) {
    const x = rand(WIDTH), y = rand(31);
    rect(x, y, 1, 1, i % 4 ? '#ffffff66' : '#ffffee');
    if (i % 12 === 0) {
      rect(x - 1, y, 3, 1, '#ffffff99');
      rect(x, y - 1, 1, 3, '#ffffff99');
    }
  }

  const sx = 144 + rand(21), sy = biome === 3 ? 20 : 32;
  disk(sx, sy, 22, sun + '12');
  disk(sx, sy, 16, sun + '22');
  disk(sx, sy, 10, sun);
  if (biome === 3) disk(sx + 4, sy - 3, 8, '#244c83');
  for (let i = 0; i < 18; i++) {
    const x = rand(WIDTH), y = 16 + rand(25);
    rect(x, y, 6 + rand(28), 1, rim + '77');
    rect(x + 4, y - 2, 4 + rand(15), 2, rim + '44');
  }
  // Staggered mountain silhouettes, with a warmer west face and snow on high peaks.
  for (let layer = 0; layer < 2; layer++) {
    for (let x = -15; x < WIDTH + 30; x += 22 + rand(20)) {
      const h = 7 + rand(layer ? 14 : 24);
      const peak = 55 + layer * 3 - h;
      const slope = 0.8 + rand(9) / 10;
      let edge = 0;
      for (let y = 0; y <= h; y++) {
        edge += rand(3) - 1;
        const w = Math.floor(slope * y);
        const left = x - w + edge;
        rect(left, peak + y, w * 2 + 1, 1, layer ? ridge : far);
        rect(left, peak + y, w + Math.sin(y / 3) * w / 3, 1, layer ? far + '99' : rim + '55');
        if (layer === 0 && h > 20 && y < 5 + rand(5)) {
          rect(left, peak + y, w + rand(3), 1, biome === 1 || biome === 3 ? '#d9faff' : rim);
        }
      }
    }
  }
  rect(0, 54, WIDTH, 30, lake);
  for (let i = 0; i < 165; i++) {
    const x = rand(WIDTH), y = 54 + rand(19);
    rect(x, y, 1 + rand(9), 1, i % 3 ? glint + '66' : ink + '55');
    if (i < 45) rect(sx - 6 + rand(13), y, 1 + rand(6), 1, i % 3 ? glint : sun);
  }

  // Landmarks on the far shore.
  for (let x = 172; x < WIDTH; x++) {
    const y = Math.floor(52 + (208 - x) * 0.13 + Math.cos(x / 8) * 1.8);
    rect(x, y, 1, 60 - y, pine);
    rect(x, 58, 1, 2 + rand(2), ink);
    if (x % 5 === 0 && (x < 187 || x > 213)) tree(x, y + 2, 6 + rand(13), pine);
  }
  if (biome === 0) {
    // Red-striped lighthouse and lantern room.
    for (let j = 0; j < 31; j++) {
      const w = 3 + Math.floor(j / 11);
      rect(202 - w, 21 + j, 2 * w, 1, j % 13 < 7 ? '#fff0d6' : '#e35b58');
      rect(202 + w - 3, 21 + j, 3, 1, '#492f6e70');
    }
    rect(196, 20, 12, 2, ink);
    rect(198, 14, 8, 6, ink);
    rect(199, 15, 6, 4, sun);
    for (let j = 0; j < 5; j++) rect(201 - j, 10 + j, 2 + j * 2, 1, '#c73d50');
    rect(201, 7, 1, 5, ink);
    rect(200, 46, 3, 6, ink);
    disk(201, 16, 8, '#fff3a825');
  } else if (biome === 1) {
    // A cabin tucked into the trees.
    tree(182, 53, 26, ink);
    tree(220, 52, 33, ink);
    rect(188, 39, 23, 14, '#743a3a');
    rect(204, 27, 4, 10, ink);
    for (let j = 0; j < 13; j++) {
      rect(199 - j, 28 + j, 1 + j * 2, 1, '#c26347');
      rect(198 - j, 28 + j, 3, 1, '#ffe4ba');
    }
    rect(198, 43, 4, 10, ink);
    for (const x of [190, 205]) rect(x, 43, 4, 5, '#ffe6a4');
    for (let j = 0; j < 5; j++) disk(206 + j, 25 - j * 3, 2, '#fff7ed77');
  } else if (biome === 2) {
    // City windows reflected in the bay.
    for (let x = 164; x < WIDTH; x += 7) {
      const y = 22 + rand(25);
      rect(x + 4, y - 3, 1, 4, pine);
      rect(x, y, 8, 56 - y, pine);
      rect(x + 4, y + 1, 4, 55 - y, ink);
      for (let j = y + 2; j < 56; j += 3) rect(x + rand(3) * 2, j, 2, 1, rand(2) ? sun : glint);
      rect(x, 60, 1, rand(7), glint + '99');
    }
  } else {
    // A high stone observatory above the lake.
    disk(200, 36, 12, '#abc1d3');
    rect(187, 36, 26, 17, '#526591');
    rect(187, 36, 11, 17, '#8799b8');
    rect(185, 35, 30, 2, ink);
    rect(198, 24, 4, 11, ink);
    for (let j = 0; j < 15; j++) rect(199 + j, 30 - j, 4, 4, ink);
    for (const x of [190, 196, 202, 208]) rect(x, 40, 2, 6, sun);
  }

  for (let x = 0; x < WIDTH; x++) {
    const y = 68 + Math.round(3 * Math.sin(x / 21) - Math.max(0, 65 - x) / 4);
    rect(x, y - rand(3), 1, HEIGHT - y + 4, pine);
    if (x % 4 === 0 && (x < 92 || x > 214)) tree(x, y + 2, 7 + rand(15), pine);
    rect(x, y + 4 + rand(3), 1, HEIGHT - y, ink);
  }
  for (const x of [1, 9, 22, 38, 68, 229, 239]) tree(x, 73, 21 + rand(25), ink);
  for (let i = 0; i < 150; i++) rect(rand(WIDTH), 83 + rand(13), 1 + rand(4), 1, i % 6 ? pine : glint + '99');
}

/** The same panorama fills the room window without the trail or its labels. */
export function windowPanorama(chapter: number) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) return undefined;
  paintPanorama(context, chapter);
  return canvas.toDataURL();
}
