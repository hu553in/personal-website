type BloodRainTheme = 'dark' | 'light';

type BloodRainPaletteOverrides = Readonly<{
  color?: string;
  depth?: string;
}>;

type SpinePoint = Readonly<{
  radius: number;
  x: number;
  y: number;
}>;

type SurgeBead = {
  index: number;
  mass: number;
  progress: number;
  speed: number;
};

type BloodStream = {
  alphaScale: number;
  baseRadius: number;
  branched: boolean;
  branchVx: number;
  driftFreq: number;
  driftPhase: number;
  headMass: number;
  maxY: number;
  points: SpinePoint[];
  speed: number;
  stalled: boolean;
  surges: SurgeBead[];
  tipX: number;
  tipY: number;
  viscosity: number;
};

type RimWave = Readonly<{
  amp: number;
  freq: number;
  phase: number;
}>;

type BloodRainState = {
  active: boolean;
  elapsedMs: number;
  fade: number;
  height: number;
  nextSpawnMs: number;
  nextSurgeMs: number;
  rimDepth: number;
  rimWaves: readonly RimWave[];
  safeZoneWidth: number;
  streams: BloodStream[];
  width: number;
};

type BloodRainPalette = Readonly<{
  beadHighlight: string;
  core: string;
  coreDark: string;
  halo: string;
  haloAlpha: number;
  rim: string;
  washAlpha: number;
  washBottom: string;
  washTop: string;
}>;

const darkPalette: BloodRainPalette = {
  beadHighlight: 'rgba(255, 196, 206, 0.42)',
  core: '#b81328',
  coreDark: '#52050f',
  halo: 'rgba(185, 16, 36, 0.15)',
  haloAlpha: 1,
  rim: '#8a0c1d',
  washAlpha: 1,
  washBottom: 'rgba(130, 8, 22, 0)',
  washTop: 'rgba(140, 10, 26, 0.22)',
};

const lightPalette: BloodRainPalette = {
  beadHighlight: 'rgba(255, 246, 242, 0.62)',
  core: '#b5141e',
  coreDark: '#690810',
  halo: 'rgba(155, 16, 22, 0.065)',
  haloAlpha: 1,
  rim: '#a3101a',
  washAlpha: 1,
  washBottom: 'rgba(150, 14, 18, 0)',
  washTop: 'rgba(150, 14, 18, 0.075)',
};

const fadeOutMs = 760;
const pointStepPx = 9;
const maxDtMs = 34;
const minMarginPx = 64;
const shoulderWidthPx = 220;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const normalizeDimension = (value: number) => (Number.isFinite(value) && value > 0 ? value : 1);

const normalizeSafeZoneWidth = (value: number | undefined) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;

const maxStreamsForWidth = (width: number) => clamp(Math.round(width / 40), 7, 46);

const resolveBloodRainPalette = (
  theme: BloodRainTheme,
  overrides?: BloodRainPaletteOverrides
): BloodRainPalette => {
  const base = theme === 'dark' ? darkPalette : lightPalette;
  const color = overrides?.color?.trim() ?? '';
  const depth = overrides?.depth?.trim() ?? '';

  if (!color && !depth) {
    return base;
  }

  return {
    beadHighlight: base.beadHighlight,
    core: color || base.core,
    coreDark: depth || color || base.coreDark,
    halo: color || base.halo,
    haloAlpha: color ? (theme === 'dark' ? 0.15 : 0.065) : 1,
    rim: color || base.rim,
    washAlpha: color ? (theme === 'dark' ? 0.22 : 0.075) : 1,
    washBottom: color ? 'rgba(0, 0, 0, 0)' : base.washBottom,
    washTop: color || base.washTop,
  };
};

const pickStreamPlacement = (
  width: number,
  safeZoneWidth: number,
  random: () => number,
  zone?: 'center' | 'margin'
): Readonly<{ alphaScale: number; inCenter: boolean; x: number }> => {
  if (safeZoneWidth <= 0) {
    return {
      alphaScale: 0.72 + random() * 0.24,
      inCenter: false,
      x: clamp(14 + random() * Math.max(1, width - 28), 8, width - 8),
    };
  }

  const halfSafeZone = safeZoneWidth / 2;
  const centerLeft = width / 2 - halfSafeZone;
  const centerRight = width / 2 + halfSafeZone;
  const hasMargins = centerLeft > minMarginPx;
  const preferMargin = zone === 'margin' || (zone !== 'center' && random() < 0.68);

  if (hasMargins && preferMargin) {
    const leftSide = random() < 0.5;
    const x = leftSide
      ? 12 + random() * (centerLeft - 14)
      : centerRight + 4 + random() * (width - centerRight - 16);
    const distanceFromColumn = leftSide ? centerLeft - x : x - centerRight;
    const inShoulder = distanceFromColumn > 12 && distanceFromColumn < shoulderWidthPx;
    return {
      alphaScale: inShoulder ? 0.44 + random() * 0.18 : 0.78 + random() * 0.22,
      inCenter: false,
      x: clamp(x, 10, width - 10),
    };
  }

  const x = hasMargins
    ? centerLeft + 18 + random() * Math.max(1, centerRight - centerLeft - 36)
    : 14 + random() * Math.max(1, width - 28);
  const inCenter = hasMargins && x > centerLeft + 12 && x < centerRight - 12;
  return {
    alphaScale: inCenter ? 0.24 + random() * 0.14 : 0.62 + random() * 0.24,
    inCenter,
    x: clamp(x, 8, width - 8),
  };
};

const createStream = (
  width: number,
  height: number,
  safeZoneWidth: number,
  random: () => number,
  override?: Readonly<{
    alphaScale?: number;
    baseRadius?: number;
    branchVx?: number;
    startX?: number;
    startY?: number;
    zone?: 'center' | 'margin';
  }>
): BloodStream => {
  const placement =
    override?.startX === undefined
      ? pickStreamPlacement(width, safeZoneWidth, random, override?.zone)
      : {
          alphaScale: override.alphaScale ?? 0.78,
          inCenter: false,
          x: override.startX,
        };

  const isBranch = override?.startY !== undefined && override.startY > 0;
  const heavy = !isBranch && !placement.inCenter && random() < 0.36;
  const baseRadius =
    override?.baseRadius ??
    (heavy
      ? 3.2 + random() * 3.4
      : placement.inCenter
        ? 1.3 + random() * 1.9
        : 1.5 + random() * 2.5);
  const startY = override?.startY ?? 0;
  const reachFactor = heavy ? 0.62 + random() * 0.44 : 0.28 + random() * 0.64;

  return {
    alphaScale: placement.alphaScale,
    baseRadius,
    branched: isBranch,
    branchVx: override?.branchVx ?? 0,
    driftFreq: 0.014 + random() * 0.018,
    driftPhase: random() * Math.PI * 2,
    headMass: 0.65 + random() * 0.75 + (heavy ? 0.45 : 0),
    maxY: height * reachFactor,
    points: [{ radius: isBranch ? baseRadius * 0.85 : baseRadius, x: placement.x, y: startY }],
    speed: 44 + baseRadius * 24 + random() * 54,
    stalled: false,
    surges: [],
    tipX: placement.x,
    tipY: startY,
    viscosity: 0.22 + random() * 0.26,
  };
};

const createBloodRainState = (
  width: number,
  height: number,
  random: () => number = Math.random,
  safeZoneWidth = 0
): BloodRainState => {
  const safeWidth = normalizeDimension(width);
  const safeHeight = normalizeDimension(height);

  return {
    active: false,
    elapsedMs: 0,
    fade: 0,
    height: safeHeight,
    nextSpawnMs: 0,
    nextSurgeMs: 420,
    rimDepth: 0,
    rimWaves: [
      { amp: 3.2, freq: 0.0085, phase: random() * Math.PI * 2 },
      { amp: 2.2, freq: 0.021, phase: random() * Math.PI * 2 },
      { amp: 1.2, freq: 0.047, phase: random() * Math.PI * 2 },
    ],
    safeZoneWidth: normalizeSafeZoneWidth(safeZoneWidth),
    streams: [],
    width: safeWidth,
  };
};

const resizeBloodRainState = (
  state: BloodRainState,
  width: number,
  height: number,
  safeZoneWidth?: number
) => {
  const safeWidth = normalizeDimension(width);
  const safeHeight = normalizeDimension(height);
  const scaleX = safeWidth / state.width;

  if (Math.abs(scaleX - 1) > 0.001) {
    for (const stream of state.streams) {
      stream.tipX *= scaleX;
      stream.points = stream.points.map(point => ({
        radius: point.radius,
        x: point.x * scaleX,
        y: point.y,
      }));
    }
  }

  state.width = safeWidth;
  state.height = safeHeight;
  if (safeZoneWidth !== undefined) {
    state.safeZoneWidth = normalizeSafeZoneWidth(safeZoneWidth);
  }
};

const seedOpeningWave = (state: BloodRainState, random: () => number) => {
  const hasSafeZoneMargins =
    state.safeZoneWidth > 0 && state.width / 2 - state.safeZoneWidth / 2 > minMarginPx;

  if (hasSafeZoneMargins) {
    const marginCount = clamp(Math.round(state.width / 200), 5, 8);
    for (let i = 0; i < marginCount; i += 1) {
      state.streams.push(
        createStream(state.width, state.height, state.safeZoneWidth, random, { zone: 'margin' })
      );
    }
    const centerCount = state.width > 760 ? 3 : 2;
    for (let i = 0; i < centerCount; i += 1) {
      state.streams.push(
        createStream(state.width, state.height, state.safeZoneWidth, random, { zone: 'center' })
      );
    }
    return;
  }

  const count = clamp(Math.round(state.width / 78), 5, 10);
  const usableWidth = Math.max(1, state.width - 28);
  const slotWidth = usableWidth / count;
  for (let i = 0; i < count; i += 1) {
    const startX = clamp(14 + (i + 0.15 + random() * 0.7) * slotWidth, 10, state.width - 10);
    state.streams.push(
      createStream(state.width, state.height, state.safeZoneWidth, random, {
        alphaScale: 0.72 + random() * 0.24,
        startX,
      })
    );
  }
};

const setBloodRainActive = (
  state: BloodRainState,
  active: boolean,
  random: () => number = Math.random
) => {
  if (active && !state.active) {
    state.active = true;
    if (state.streams.length < 4) {
      seedOpeningWave(state, random);
      state.nextSpawnMs = 150;
      state.nextSurgeMs = 520;
    }
    return;
  }

  state.active = active;
};

const updateStream = (
  state: BloodRainState,
  stream: BloodStream,
  dtSec: number,
  random: () => number,
  branchesToAdd: BloodStream[]
) => {
  for (let index = stream.surges.length - 1; index >= 0; index -= 1) {
    const surge = stream.surges[index];
    if (!surge) {
      continue;
    }
    const maxIndex = Math.max(0, stream.points.length - 1);
    const advance = (surge.speed * dtSec) / pointStepPx;
    surge.progress += advance;
    while (surge.progress >= 1 && surge.index < maxIndex) {
      surge.progress -= 1;
      surge.index += 1;
    }
    if (surge.index >= maxIndex) {
      stream.headMass += surge.mass;
      stream.speed = Math.max(stream.speed, 62 + stream.baseRadius * 16);
      stream.maxY = Math.min(
        state.height + 28,
        Math.max(stream.maxY, stream.tipY + 70 + random() * 140)
      );
      stream.stalled = false;
      stream.surges.splice(index, 1);
    }
  }

  if (stream.stalled || stream.tipY > state.height + 32) {
    return;
  }

  const fadeDrag = state.active ? 1 : 0.45;
  const gravity = (58 + stream.baseRadius * 18) * stream.headMass * fadeDrag;
  stream.speed = clamp(
    stream.speed + (gravity - stream.speed * stream.viscosity * 1.45) * dtSec,
    12,
    340
  );

  const dy = stream.speed * dtSec;
  stream.tipY += dy;

  const wobble =
    Math.sin(stream.tipY * stream.driftFreq + stream.driftPhase) *
      (0.65 + stream.baseRadius * 0.11) +
    Math.sin(stream.tipY * stream.driftFreq * 2.3 + stream.driftPhase * 1.7) * 0.32;
  stream.tipX = clamp(stream.tipX + (wobble * 36 + stream.branchVx) * dtSec, 4, state.width - 4);
  stream.branchVx *= Math.max(0, 1 - dtSec * 4.5);
  stream.headMass = Math.max(0.18, stream.headMass - dy * (0.0011 + stream.viscosity * 0.0012));

  const last = stream.points.at(-1);
  if (!last || stream.tipY - last.y >= pointStepPx) {
    const progressRatio = clamp(stream.tipY / Math.max(120, stream.maxY), 0, 1);
    const localPinch = 0.88 + 0.16 * Math.sin(stream.tipY * 0.045 + stream.driftPhase);
    const radius = Math.max(0.9, stream.baseRadius * (1 - progressRatio * 0.36) * localPinch);
    stream.points.push({ radius, x: stream.tipX, y: stream.tipY });

    const minBranchY = Math.min(70, state.height * 0.24);
    const maxBranchY = state.height * 0.58;
    if (
      state.active &&
      !stream.branched &&
      stream.baseRadius >= 2.8 &&
      stream.tipY > minBranchY &&
      stream.tipY < maxBranchY &&
      state.streams.length + branchesToAdd.length < maxStreamsForWidth(state.width) &&
      random() < 0.045
    ) {
      stream.branched = true;
      const side = random() < 0.5 ? -1 : 1;
      branchesToAdd.push(
        createStream(state.width, state.height, state.safeZoneWidth, random, {
          alphaScale: stream.alphaScale * 0.86,
          baseRadius: Math.max(1.1, stream.baseRadius * 0.48),
          branchVx: side * (16 + random() * 18),
          startX: stream.tipX,
          startY: stream.tipY,
        })
      );
    }
  }

  if (stream.tipY >= stream.maxY || stream.headMass <= 0.2) {
    stream.stalled = true;
  }
};

const stepBloodRain = (
  state: BloodRainState,
  rawDtMs: number,
  random: () => number = Math.random
): boolean => {
  if (!Number.isFinite(rawDtMs) || rawDtMs <= 0) {
    return state.active || state.fade > 0;
  }

  const dtMs = Math.min(rawDtMs, maxDtMs);

  const dtSec = dtMs / 1000;
  state.elapsedMs += dtMs;

  if (state.active) {
    state.fade = Math.min(1, state.fade + dtMs / 240);
    state.rimDepth = Math.min(1, state.rimDepth + dtMs / 340);

    state.nextSpawnMs -= dtMs;
    const cap = maxStreamsForWidth(state.width);
    if (state.nextSpawnMs <= 0 && state.streams.length < cap) {
      state.streams.push(createStream(state.width, state.height, state.safeZoneWidth, random));
      state.nextSpawnMs = 135 + random() * 230;
    }

    state.nextSurgeMs -= dtMs;
    if (state.nextSurgeMs <= 0 && state.streams.length > 0) {
      const candidates = state.streams.filter(
        stream => stream.points.length >= 6 && stream.surges.length < 2 && stream.points[0]?.y === 0
      );
      if (candidates.length > 0) {
        const chosen = candidates[Math.floor(random() * candidates.length)];
        if (chosen) {
          chosen.surges.push({
            index: 0,
            mass: 0.45 + random() * 0.55,
            progress: 0,
            speed: 190 + chosen.baseRadius * 34 + random() * 90,
          });
        }
      }
      state.nextSurgeMs = 360 + random() * 480;
    }
  } else {
    state.fade = Math.max(0, state.fade - dtMs / fadeOutMs);
    state.rimDepth = Math.max(0, state.rimDepth - dtMs / fadeOutMs);
  }

  const branchesToAdd: BloodStream[] = [];
  for (const stream of state.streams) {
    updateStream(state, stream, dtSec, random, branchesToAdd);
  }
  for (const branch of branchesToAdd) {
    state.streams.push(branch);
  }

  if (!state.active && state.fade <= 0) {
    state.streams = [];
    state.rimDepth = 0;
    return false;
  }

  return true;
};

const evaluateRimY = (state: BloodRainState, x: number): number => {
  let y = 3.8;
  for (const wave of state.rimWaves) {
    y += Math.sin(x * wave.freq + wave.phase + state.elapsedMs * 0.0004) * wave.amp;
  }

  for (const stream of state.streams) {
    const root = stream.points[0];
    if (!root || root.y > 1) {
      continue;
    }
    const dx = x - root.x;
    const spread = stream.baseRadius * 6 + 16;
    if (Math.abs(dx) < spread) {
      const t = 1 - Math.abs(dx) / spread;
      const smooth = t * t * (3 - 2 * t);
      y += smooth * (stream.baseRadius * 1.65 + 2.4);
    }
  }

  return Math.max(1.2, y) * state.rimDepth;
};

const drawStreamRibbon = (
  ctx: CanvasRenderingContext2D,
  stream: BloodStream,
  widthScale: number,
  offsetX: number
) => {
  const { points } = stream;
  const first = points[0];
  if (!first) {
    return;
  }

  const last = points.at(-1) ?? first;
  const isTopRoot = first.y <= 1;
  const neckRadius = Math.max(0.75, last.radius * 0.72 * widthScale);
  const bulbRadius = Math.max(1.5, last.radius * 1.56 * widthScale);
  const bulbCenterY = stream.tipY + bulbRadius * 0.35;
  const rootFlare = isTopRoot ? 1.95 : 0.75;

  ctx.beginPath();
  ctx.moveTo(first.x + offsetX - first.radius * rootFlare * widthScale, first.y);

  for (let index = 1; index < points.length; index += 1) {
    const point = points[index];
    if (!point) {
      continue;
    }
    const flare = isTopRoot && point.y < 24 ? 1 + (1 - point.y / 24) * 0.9 : 1;
    const isNearTip = index === points.length - 1 && points.length > 2;
    const r = isNearTip ? neckRadius : point.radius * flare * widthScale;
    ctx.lineTo(point.x + offsetX - r, point.y);
  }

  ctx.bezierCurveTo(
    stream.tipX + offsetX - neckRadius,
    stream.tipY - bulbRadius * 0.35,
    stream.tipX + offsetX - bulbRadius * 1.08,
    bulbCenterY - bulbRadius * 0.2,
    stream.tipX + offsetX - bulbRadius,
    bulbCenterY
  );
  ctx.arc(stream.tipX + offsetX, bulbCenterY, bulbRadius, Math.PI, 0, true);
  ctx.bezierCurveTo(
    stream.tipX + offsetX + bulbRadius * 1.08,
    bulbCenterY - bulbRadius * 0.2,
    stream.tipX + offsetX + neckRadius,
    stream.tipY - bulbRadius * 0.35,
    last.x + offsetX + neckRadius,
    last.y
  );

  for (let index = points.length - 1; index >= 0; index -= 1) {
    const point = points[index];
    if (!point) {
      continue;
    }
    const flare = isTopRoot && point.y < 24 ? 1 + (1 - point.y / 24) * 0.9 : 1;
    const isNearTip = index === points.length - 1 && points.length > 2;
    const r =
      index === 0 && !isTopRoot
        ? first.radius * rootFlare * widthScale
        : isNearTip
          ? neckRadius
          : point.radius * flare * widthScale;
    ctx.lineTo(point.x + offsetX + r, point.y);
  }

  ctx.closePath();
  ctx.fill();
};

const drawWetHighlight = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string
) => {
  if (radius < 2.2) {
    return;
  }
  ctx.save();
  ctx.translate(x - radius * 0.28, y + radius * 0.12);
  ctx.rotate(-0.38);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.2, radius * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const renderBloodRain = (
  ctx: CanvasRenderingContext2D,
  state: BloodRainState,
  theme: BloodRainTheme,
  paletteOverrides?: BloodRainPaletteOverrides
) => {
  ctx.clearRect(0, 0, state.width, state.height);

  if (state.fade <= 0.002) {
    return;
  }

  const palette = resolveBloodRainPalette(theme, paletteOverrides);
  const masterAlpha = state.fade * state.fade * (3 - 2 * state.fade);

  const washHeight = Math.min(170, state.height * 0.22);
  const wash = ctx.createLinearGradient(0, 0, 0, washHeight);
  wash.addColorStop(0, palette.washTop);
  wash.addColorStop(1, palette.washBottom);
  ctx.save();
  ctx.globalAlpha = masterAlpha * palette.washAlpha;
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, state.width, washHeight);

  if (state.rimDepth > 0.01) {
    ctx.fillStyle = palette.rim;
    ctx.globalAlpha = masterAlpha * (theme === 'dark' ? 0.72 : 0.56);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(state.width, 0);
    const step = 6;
    for (let x = state.width; x >= 0; x -= step) {
      ctx.lineTo(x, evaluateRimY(state, x));
    }
    ctx.lineTo(0, evaluateRimY(state, 0));
    ctx.closePath();
    ctx.fill();
  }

  for (const stream of state.streams) {
    const streamAlpha = masterAlpha * stream.alphaScale;
    if (streamAlpha <= 0.01) {
      continue;
    }

    ctx.globalAlpha = streamAlpha * palette.haloAlpha;
    ctx.fillStyle = palette.halo;
    drawStreamRibbon(ctx, stream, 1.55, 0);

    ctx.globalAlpha = streamAlpha * (theme === 'dark' ? 0.86 : 0.72);
    ctx.fillStyle = palette.core;
    drawStreamRibbon(ctx, stream, 1, 0);

    if (stream.baseRadius >= 2.1) {
      ctx.globalAlpha = streamAlpha * (theme === 'dark' ? 0.62 : 0.38);
      ctx.fillStyle = palette.coreDark;
      drawStreamRibbon(ctx, stream, 0.56, 0.6);
    }

    for (const surge of stream.surges) {
      const p0 = stream.points[surge.index];
      const p1 = stream.points[surge.index + 1] ?? p0;
      if (!p0 || !p1) {
        continue;
      }
      const bx = p0.x + (p1.x - p0.x) * surge.progress;
      const by = p0.y + (p1.y - p0.y) * surge.progress;
      const br = Math.max(2, p0.radius * (1.28 + surge.mass * 0.4));

      ctx.globalAlpha = streamAlpha * 0.92;
      ctx.fillStyle = palette.coreDark;
      ctx.beginPath();
      ctx.ellipse(bx, by, br * 0.92, br * 1.24, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = streamAlpha;
      drawWetHighlight(ctx, bx, by, br, palette.beadHighlight);
    }

    const last = stream.points.at(-1);
    if (last) {
      const bulbRadius = Math.max(1.5, last.radius * 1.56);
      ctx.globalAlpha = streamAlpha;
      drawWetHighlight(
        ctx,
        stream.tipX,
        stream.tipY + bulbRadius * 0.28,
        bulbRadius,
        palette.beadHighlight
      );
    }
  }

  ctx.restore();
};

const readDocumentTheme = (): BloodRainTheme => {
  if (typeof document === 'undefined') {
    return 'light';
  }

  const root = document.documentElement;
  const scheme = root.dataset['colorScheme'] ?? root.dataset['theme'];
  if (scheme === 'dark') {
    return 'dark';
  }
  if (scheme === 'light') {
    return 'light';
  }

  if (root.classList.contains('dark')) {
    return 'dark';
  }
  if (root.classList.contains('light')) {
    return 'light';
  }

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  return 'light';
};

export type { BloodRainPaletteOverrides, BloodRainState, BloodRainTheme };
export {
  createBloodRainState,
  readDocumentTheme,
  renderBloodRain,
  resizeBloodRainState,
  resolveBloodRainPalette,
  setBloodRainActive,
  stepBloodRain,
};
