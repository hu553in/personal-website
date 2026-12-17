const defaultAspect = 464 / 832;
const targetCellWidth = 7.8;
const minCols = 44;
const maxCols = 80;
const minRows = 12;
const maxCells = 2000;
const glyphAspect = 0.56;

const densityBands = [
  ".,'`",
  ":;-~",
  "+*=^/\\",
  "17ilrcsvxz",
  "234569aknuy?",
  "08bdeghpq%&",
  "ABDEGHKMNQRWX#@$",
] as const;
const darkThreshold = 0.045;
const minAlphaThreshold = 16;
const brightPolarityThreshold = 0.56;
const noBoxBrightPolarityThreshold = 0.58;
const luminanceGamma = 0.84;
const backdropMinScale = 0.46;
const backdropLuminanceSpan = 0.48;
const darkInkScale = 0.11;
const noBoxDarkInkScale = 0.14;
const brightGlyphBoost = 1.48;
const brightGlyphLift = 74;
const noBoxBrightGlyphBoost = 1.5;
const noBoxBrightGlyphLift = 80;
const darkGlyphBoost = 1.18;
const darkGlyphLift = 36;
const defaultAsciiBackground = "#060608";
const defaultFontFamily = "ui-monospace, monospace";
const opacitySteps = 20;
const glyphHeatPower = 0.75;
const backdropHeatPower = 2.4;
const maxTrailBackdropOpacity = 0.96;

const minBrushRadius = 68;
const maxBrushRadius = 112;
const brushWidthRatio = 0.19;
const brushVerticalRatio = 0.88;
const brushCoreRatio = 0.42;
const brushRimMinStrength = 0.14;
const brushRimSoftness = 0.24;
const trailDecayRate = 2.6;
const visibleHeatThreshold = 0.03;
const waveJaggedness = 96;
const waveDurationSeconds = 0.4;
const maxFrameElapsedSeconds = 1 / 15;
const maxDevicePixelRatio = 2;

type AsciiGrid = Readonly<{
  cols: number;
  rows: number;
}>;

type LensPoint = Readonly<{
  x: number;
  y: number;
}>;

type AsciiSource = HTMLImageElement | HTMLVideoElement;
type AsciiVisualState = "full" | "hidden" | "lens";
type AsciiMode = "adaptive" | "no-box";
type AsciiFullBackground = "dark" | "same";
type AsciiRenderPhase = "full" | "lens" | "wave";

type AsciiRenderOptions = Readonly<{
  backgroundColor?: string;
  fontFamily?: string;
  fullBackground?: AsciiFullBackground;
  mode?: AsciiMode;
  phase?: AsciiRenderPhase;
}>;

type ResolvedRenderStyle = "adaptive" | "dark" | "no-box";

interface AsciiField {
  cols: number;
  heat: Float32Array;
  noise: Float32Array;
  rows: number;
  scratch: Float32Array;
}

const hasValidDimensions = (cssWidth: number, cssHeight: number) =>
  Number.isFinite(cssWidth) &&
  Number.isFinite(cssHeight) &&
  cssWidth > 0 &&
  cssHeight > 0;

const getAsciiGrid = (cssWidth: number, cssHeight?: number): AsciiGrid => {
  const safeWidth = Number.isFinite(cssWidth) && cssWidth > 0 ? cssWidth : 592;
  const aspect =
    cssHeight !== undefined && Number.isFinite(cssHeight) && cssHeight > 0
      ? cssHeight / safeWidth
      : defaultAspect;
  let cols = Math.min(
    maxCols,
    Math.max(minCols, Math.round(safeWidth / targetCellWidth))
  );
  let rows = Math.max(minRows, Math.round(cols * aspect * glyphAspect));
  if (cols * rows > maxCells) {
    const scale = Math.sqrt(maxCells / (cols * rows));
    cols = Math.max(1, Math.floor(cols * scale));
    rows = Math.max(
      1,
      Math.min(Math.floor(maxCells / cols), Math.floor(rows * scale))
    );
  }
  return { cols, rows };
};

const getBrushRadius = (cssWidth: number) =>
  Math.min(
    maxBrushRadius,
    Math.max(minBrushRadius, cssWidth * brushWidthRatio)
  );

const getCoverRadius = (
  origin: LensPoint,
  cssWidth: number,
  cssHeight: number
) =>
  Math.hypot(
    Math.max(origin.x, cssWidth - origin.x),
    Math.max(origin.y, cssHeight - origin.y)
  ) +
  waveJaggedness * 1.5;

// Deterministic spatial hash in [0, 1) for irregular whole-cell edges and decay.
const getCellNoise = (col: number, row: number) => {
  const hashed = Math.sin(col * 127.1 + row * 311.7) * 43_758.5453;
  return hashed - Math.floor(hashed);
};

const createAsciiField = (grid: AsciiGrid, initialHeat = 0): AsciiField => {
  const count = grid.cols * grid.rows;
  const heat = new Float32Array(count);
  const noise = new Float32Array(count);
  const scratch = new Float32Array(count);

  if (initialHeat > 0) {
    heat.fill(initialHeat);
  }

  for (let row = 0; row < grid.rows; row += 1) {
    for (let col = 0; col < grid.cols; col += 1) {
      noise[row * grid.cols + col] = getCellNoise(col, row);
    }
  }

  return { cols: grid.cols, heat, noise, rows: grid.rows, scratch };
};

const stampBrushPoint = (
  field: AsciiField,
  point: LensPoint,
  cssWidth: number,
  cssHeight: number
) => {
  if (
    !hasValidDimensions(cssWidth, cssHeight) ||
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  ) {
    return;
  }

  const radiusX = getBrushRadius(cssWidth);
  const radiusY = radiusX * brushVerticalRatio;
  const cellWidth = cssWidth / field.cols;
  const cellHeight = cssHeight / field.rows;

  const minCol = Math.max(0, Math.floor((point.x - radiusX) / cellWidth));
  const maxCol = Math.min(
    field.cols - 1,
    Math.ceil((point.x + radiusX) / cellWidth)
  );
  const minRow = Math.max(0, Math.floor((point.y - radiusY) / cellHeight));
  const maxRow = Math.min(
    field.rows - 1,
    Math.ceil((point.y + radiusY) / cellHeight)
  );

  for (let row = minRow; row <= maxRow; row += 1) {
    const centerY = (row + 0.5) * cellHeight;
    const dy = (centerY - point.y) / radiusY;

    for (let col = minCol; col <= maxCol; col += 1) {
      const centerX = (col + 0.5) * cellWidth;
      const dx = (centerX - point.x) / radiusX;
      const distance = Math.hypot(dx, dy);

      if (distance > 1) {
        continue;
      }

      const index = row * field.cols + col;
      const jitter = field.noise[index] ?? 0;
      const edge = brushCoreRatio + jitter * (1 - brushCoreRatio);

      if (distance > edge) {
        continue;
      }

      const strength =
        distance <= brushCoreRatio
          ? 1
          : Math.min(
              1,
              Math.max(
                brushRimMinStrength,
                (edge - distance) / brushRimSoftness
              )
            );

      if (strength > (field.heat[index] ?? 0)) {
        field.heat[index] = strength;
      }
    }
  }
};

// Interpolate along fast pointer moves so the trail paints a continuous stroke.
const stampBrushStroke = (
  field: AsciiField,
  from: LensPoint | null,
  to: LensPoint,
  cssWidth: number,
  cssHeight: number
) => {
  if (!hasValidDimensions(cssWidth, cssHeight)) {
    return;
  }

  if (!from || !Number.isFinite(from.x) || !Number.isFinite(from.y)) {
    stampBrushPoint(field, to, cssWidth, cssHeight);
    return;
  }

  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const stepSize = Math.max(12, getBrushRadius(cssWidth) * 0.25);
  const steps = Math.max(1, Math.ceil(distance / stepSize));

  for (let step = 1; step <= steps; step += 1) {
    const t = step / steps;
    stampBrushPoint(
      field,
      {
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t,
      },
      cssWidth,
      cssHeight
    );
  }
};

const decayAsciiField = (field: AsciiField, elapsedSeconds: number) => {
  const safeElapsed = Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0;
  const dt = Math.min(Math.max(safeElapsed, 0), maxFrameElapsedSeconds);

  for (let index = 0; index < field.heat.length; index += 1) {
    const current = field.heat[index] ?? 0;
    if (!(current > visibleHeatThreshold)) {
      field.heat[index] = 0;
      continue;
    }

    const jitter = field.noise[index] ?? 0.5;
    const rate = trailDecayRate * (0.76 + jitter * 0.5);
    const next = current * Math.exp(-dt * rate);
    field.heat[index] = next > visibleHeatThreshold ? next : 0;
  }
};

const stepAsciiTrail = (
  field: AsciiField,
  from: LensPoint | null,
  points: readonly (LensPoint | null)[],
  elapsedSeconds: number,
  cssWidth: number,
  cssHeight: number
) => {
  field.scratch.set(field.heat);
  decayAsciiField(field, elapsedSeconds);
  let cursor = from;
  for (const point of points) {
    if (!point) {
      cursor = null;
      continue;
    }
    stampBrushStroke(field, cursor, point, cssWidth, cssHeight);
    cursor = point;
  }

  let anyVisible = false;
  let changed = false;

  for (let index = 0; index < field.heat.length; index += 1) {
    const next = field.heat[index] ?? 0;
    const prev = field.scratch[index] ?? 0;
    if (next > visibleHeatThreshold) {
      anyVisible = true;
    }
    if (next !== prev) {
      changed = true;
    }
  }

  return { anyVisible, changed };
};

const applyRevealWave = (
  field: AsciiField,
  origin: LensPoint,
  waveRadius: number,
  expanding: boolean,
  cssWidth: number,
  cssHeight: number
) => {
  if (!hasValidDimensions(cssWidth, cssHeight)) {
    return { allFull: false, anyVisible: false };
  }

  const cellWidth = cssWidth / field.cols;
  const cellHeight = cssHeight / field.rows;
  let visibleCount = 0;
  let fullCount = 0;

  for (let row = 0; row < field.rows; row += 1) {
    const centerY = (row + 0.5) * cellHeight;
    for (let col = 0; col < field.cols; col += 1) {
      const centerX = (col + 0.5) * cellWidth;
      const index = row * field.cols + col;
      const jitter = field.noise[index] ?? 0;
      const distance =
        Math.hypot(centerX - origin.x, centerY - origin.y) +
        jitter * waveJaggedness;
      const progress = Math.min(
        1,
        Math.max(0, (waveRadius - distance) / (waveJaggedness * 0.45))
      );

      if (expanding) {
        const next = Math.max(field.heat[index] ?? 0, progress);
        field.heat[index] = next;
      } else {
        const next = Math.min(field.heat[index] ?? 0, progress);
        field.heat[index] = next <= visibleHeatThreshold ? 0 : next;
      }

      const value = field.heat[index] ?? 0;
      if (value > visibleHeatThreshold) {
        visibleCount += 1;
      }
      if (value >= 0.99) {
        fullCount += 1;
      }
    }
  }

  return {
    allFull: fullCount === field.heat.length,
    anyVisible: visibleCount > 0,
  };
};

const getWaveSpeed = (coverRadius: number) =>
  Math.max(1, coverRadius / waveDurationSeconds);

const pickAsciiGlyph = (value: number, col: number, row: number) => {
  const clamped = Math.min(1, Math.max(0, value));
  const bandIndex = Math.min(
    densityBands.length - 1,
    Math.floor(clamped * densityBands.length)
  );
  const pool = densityBands[bandIndex] ?? ".";
  const microLevel = Math.floor(clamped * 28);
  const hash = Math.abs(col * 73 + row * 151 + microLevel * 31);
  return pool[hash % pool.length] ?? ".";
};

const quantizeChannel = (channel: number) =>
  Math.min(255, Math.max(0, Math.round(channel / 8) * 8));

const quantizeAlpha = (alpha: number) =>
  Math.min(1, Math.max(0, Math.round(alpha * opacitySteps) / opacitySteps));

const smoothstep = (value: number) => value * value * (3 - 2 * value);

const resolveRenderStyle = (
  mode: AsciiMode,
  fullBackground: AsciiFullBackground,
  phase: AsciiRenderPhase
): ResolvedRenderStyle => {
  if (fullBackground === "dark" && phase !== "lens") {
    return "dark";
  }
  return mode;
};

const pickCellBackdropStyle = (
  red: number,
  green: number,
  blue: number,
  luminance: number,
  backdropAlpha: number
) => {
  const scale = backdropMinScale + backdropLuminanceSpan * luminance;
  return `rgba(${quantizeChannel(red * scale)},${quantizeChannel(green * scale)},${quantizeChannel(blue * scale)},${backdropAlpha.toFixed(2)})`;
};

const pickGlyphStyle = (
  red: number,
  green: number,
  blue: number,
  luminance: number,
  value: number,
  cellOpacity: number,
  style: ResolvedRenderStyle
) => {
  if (style === "dark") {
    const alpha = quantizeAlpha(
      Math.min(1, (0.2 + value * 0.88) * cellOpacity)
    );
    if (alpha <= 0) {
      return null;
    }
    return `rgba(${quantizeChannel(red * darkGlyphBoost + darkGlyphLift)},${quantizeChannel(green * darkGlyphBoost + darkGlyphLift)},${quantizeChannel(blue * darkGlyphBoost + darkGlyphLift)},${alpha.toFixed(2)})`;
  }

  if (style === "no-box") {
    if (luminance >= noBoxBrightPolarityThreshold) {
      const alpha = quantizeAlpha(
        Math.min(
          0.9,
          (0.72 + (luminance - noBoxBrightPolarityThreshold) * 0.45) *
            cellOpacity
        )
      );
      if (alpha <= 0) {
        return null;
      }
      return `rgba(${quantizeChannel(red * noBoxDarkInkScale)},${quantizeChannel(green * noBoxDarkInkScale)},${quantizeChannel(blue * noBoxDarkInkScale)},${alpha.toFixed(2)})`;
    }

    const alpha = quantizeAlpha(
      Math.min(1, (0.42 + value * 0.7) * cellOpacity)
    );
    if (alpha <= 0) {
      return null;
    }
    return `rgba(${quantizeChannel(red * noBoxBrightGlyphBoost + noBoxBrightGlyphLift)},${quantizeChannel(green * noBoxBrightGlyphBoost + noBoxBrightGlyphLift)},${quantizeChannel(blue * noBoxBrightGlyphBoost + noBoxBrightGlyphLift)},${alpha.toFixed(2)})`;
  }

  if (luminance >= brightPolarityThreshold) {
    const alpha = quantizeAlpha(
      Math.min(0.92, 0.78 + (luminance - brightPolarityThreshold) * 0.35) *
        cellOpacity
    );
    if (alpha <= 0) {
      return null;
    }
    return `rgba(${quantizeChannel(red * darkInkScale)},${quantizeChannel(green * darkInkScale)},${quantizeChannel(blue * darkInkScale)},${alpha.toFixed(2)})`;
  }

  const alpha = quantizeAlpha(Math.min(1, (0.44 + value * 0.76) * cellOpacity));
  if (alpha <= 0) {
    return null;
  }
  return `rgba(${quantizeChannel(red * brightGlyphBoost + brightGlyphLift)},${quantizeChannel(green * brightGlyphBoost + brightGlyphLift)},${quantizeChannel(blue * brightGlyphBoost + brightGlyphLift)},${alpha.toFixed(2)})`;
};

const getBackdropAlpha = (cellHeat: number, fullFrame: boolean) =>
  fullFrame
    ? 1
    : quantizeAlpha(
        Math.min(
          maxTrailBackdropOpacity,
          cellHeat ** backdropHeatPower * maxTrailBackdropOpacity
        )
      );

const getGlyphOpacity = (cellHeat: number, fullFrame: boolean) =>
  fullFrame ? 1 : Math.min(1, cellHeat) ** glyphHeatPower;

const drawAdaptiveBackdrops = (
  context: CanvasRenderingContext2D,
  pixels: Uint8ClampedArray,
  grid: AsciiGrid,
  cellWidth: number,
  cellHeight: number,
  fullFrame: boolean,
  setFillStyle: (nextStyle: string) => void,
  heat?: Float32Array
) => {
  for (let row = 0; row < grid.rows; row += 1) {
    const cellTop = Math.round(row * cellHeight);
    const cellRectHeight = Math.round((row + 1) * cellHeight) - cellTop;

    for (let col = 0; col < grid.cols; col += 1) {
      const index = row * grid.cols + col;
      const cellHeat = fullFrame ? 1 : (heat?.[index] ?? 0);
      if (cellHeat <= visibleHeatThreshold) {
        continue;
      }

      const backdropAlpha = getBackdropAlpha(cellHeat, fullFrame);
      if (backdropAlpha <= 0) {
        continue;
      }

      const offset = index * 4;
      const pixelAlpha = pixels[offset + 3] ?? 0;
      if (pixelAlpha < minAlphaThreshold) {
        continue;
      }

      const red = pixels[offset] ?? 0;
      const green = pixels[offset + 1] ?? 0;
      const blue = pixels[offset + 2] ?? 0;
      const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
      if (luminance < darkThreshold) {
        continue;
      }

      setFillStyle(
        pickCellBackdropStyle(red, green, blue, luminance, backdropAlpha)
      );
      const cellLeft = Math.round(col * cellWidth);
      const cellRectWidth = Math.round((col + 1) * cellWidth) - cellLeft;
      context.fillRect(cellLeft, cellTop, cellRectWidth, cellRectHeight);
    }
  }
};

const drawDarkWaveBackdrops = (
  context: CanvasRenderingContext2D,
  grid: AsciiGrid,
  cellWidth: number,
  cellHeight: number,
  backgroundColor: string,
  setFillStyle: (nextStyle: string) => void,
  heat: Float32Array
) => {
  setFillStyle(backgroundColor);
  let lastAlpha = 1;

  for (let row = 0; row < grid.rows; row += 1) {
    const cellTop = Math.round(row * cellHeight);
    const cellRectHeight = Math.round((row + 1) * cellHeight) - cellTop;

    for (let col = 0; col < grid.cols; col += 1) {
      const index = row * grid.cols + col;
      const cellHeat = heat[index] ?? 0;
      if (cellHeat <= visibleHeatThreshold) {
        continue;
      }

      const cellAlpha = quantizeAlpha(smoothstep(Math.min(1, cellHeat)));
      if (cellAlpha <= 0) {
        continue;
      }

      if (cellAlpha !== lastAlpha) {
        context.globalAlpha = cellAlpha;
        lastAlpha = cellAlpha;
      }
      const cellLeft = Math.round(col * cellWidth);
      const cellRectWidth = Math.round((col + 1) * cellWidth) - cellLeft;
      context.fillRect(cellLeft, cellTop, cellRectWidth, cellRectHeight);
    }
  }

  if (lastAlpha !== 1) {
    context.globalAlpha = 1;
  }
};

const drawAsciiGlyphs = (
  context: CanvasRenderingContext2D,
  pixels: Uint8ClampedArray,
  grid: AsciiGrid,
  cellWidth: number,
  cellHeight: number,
  fullFrame: boolean,
  style: ResolvedRenderStyle,
  setFillStyle: (nextStyle: string) => void,
  heat?: Float32Array
) => {
  for (let row = 0; row < grid.rows; row += 1) {
    const drawY = (row + 0.52) * cellHeight;

    for (let col = 0; col < grid.cols; col += 1) {
      const index = row * grid.cols + col;
      const cellHeat = fullFrame ? 1 : (heat?.[index] ?? 0);
      if (cellHeat <= visibleHeatThreshold) {
        continue;
      }

      const offset = index * 4;
      const pixelAlpha = pixels[offset + 3] ?? 0;
      if (pixelAlpha < minAlphaThreshold) {
        continue;
      }

      const red = pixels[offset] ?? 0;
      const green = pixels[offset + 1] ?? 0;
      const blue = pixels[offset + 2] ?? 0;
      const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
      if (luminance < darkThreshold) {
        continue;
      }

      const cellOpacity = getGlyphOpacity(cellHeat, fullFrame);
      const value = Math.min(1, luminance) ** luminanceGamma;
      const glyphStyle = pickGlyphStyle(
        red,
        green,
        blue,
        luminance,
        value,
        cellOpacity,
        style
      );
      if (!glyphStyle) {
        continue;
      }

      setFillStyle(glyphStyle);
      context.fillText(
        pickAsciiGlyph(value, col, row),
        (col + 0.5) * cellWidth,
        drawY
      );
    }
  }
};

const drawAsciiPixels = (
  context: CanvasRenderingContext2D,
  pixels: Uint8ClampedArray,
  grid: AsciiGrid,
  cssWidth: number,
  cssHeight: number,
  dpr: number,
  heat?: Float32Array,
  options?: AsciiRenderOptions
) => {
  context.setTransform(dpr, 0, 0, dpr, 0, 0);

  const cellWidth = cssWidth / grid.cols;
  const cellHeight = cssHeight / grid.rows;
  const fontSize = Math.max(7.5, Math.min(cellHeight * 0.92, cellWidth * 1.48));
  const fullFrame = !heat;
  const mode = options?.mode ?? "adaptive";
  const fullBackground = options?.fullBackground ?? "same";
  const phase = options?.phase ?? (fullFrame ? "full" : "lens");
  const style = resolveRenderStyle(mode, fullBackground, phase);
  const backgroundColor = options?.backgroundColor || defaultAsciiBackground;
  const fontFamily = options?.fontFamily || defaultFontFamily;

  context.clearRect(0, 0, cssWidth, cssHeight);
  const paintSolidBackground = fullFrame && style !== "no-box";
  if (paintSolidBackground) {
    context.fillStyle = backgroundColor;
    context.fillRect(0, 0, cssWidth, cssHeight);
  }

  context.font = `500 ${fontSize.toFixed(1)}px ${fontFamily}`;
  context.textAlign = "center";
  context.textBaseline = "middle";

  let lastStyle = paintSolidBackground ? backgroundColor : "";
  const setFillStyle = (nextStyle: string) => {
    if (nextStyle !== lastStyle) {
      context.fillStyle = nextStyle;
      lastStyle = nextStyle;
    }
  };

  // Batch backdrops before glyphs so consecutive cells share fillStyle states.
  if (style === "adaptive") {
    drawAdaptiveBackdrops(
      context,
      pixels,
      grid,
      cellWidth,
      cellHeight,
      fullFrame,
      setFillStyle,
      heat
    );
  } else if (style === "dark" && !fullFrame && heat) {
    drawDarkWaveBackdrops(
      context,
      grid,
      cellWidth,
      cellHeight,
      backgroundColor,
      setFillStyle,
      heat
    );
  }

  drawAsciiGlyphs(
    context,
    pixels,
    grid,
    cellWidth,
    cellHeight,
    fullFrame,
    style,
    setFillStyle,
    heat
  );
};

const isSourceReady = (source: AsciiSource) => {
  if ("readyState" in source) {
    return !source.error && source.readyState >= 2 && source.videoWidth > 0;
  }

  return source.complete && source.naturalWidth > 0;
};

type AsciiSampleResult =
  | Readonly<{ kind: "blocked" }>
  | Readonly<{ kind: "not-ready" }>
  | Readonly<{ kind: "ok"; pixels: Uint8ClampedArray }>;

const supportsAsciiCanvas = () => {
  try {
    const probe = document.createElement("canvas");
    probe.width = 1;
    probe.height = 1;
    const context = probe.getContext("2d", { willReadFrequently: true });
    if (!context) {
      return false;
    }
    return context.getImageData(0, 0, 1, 1).data.length >= 4;
  } catch {
    return false;
  }
};

const sampleAsciiSource = (
  sampleCanvas: HTMLCanvasElement,
  source: AsciiSource,
  grid: AsciiGrid
): AsciiSampleResult => {
  if (!isSourceReady(source)) {
    return { kind: "not-ready" };
  }

  const sampleContext = sampleCanvas.getContext("2d", {
    willReadFrequently: true,
  });
  if (!sampleContext) {
    return { kind: "blocked" };
  }

  if (sampleCanvas.width !== grid.cols || sampleCanvas.height !== grid.rows) {
    sampleCanvas.width = grid.cols;
    sampleCanvas.height = grid.rows;
  }

  try {
    sampleContext.clearRect(0, 0, grid.cols, grid.rows);
    sampleContext.drawImage(source, 0, 0, grid.cols, grid.rows);
  } catch {
    return { kind: "not-ready" };
  }

  try {
    return {
      kind: "ok",
      pixels: sampleContext.getImageData(0, 0, grid.cols, grid.rows).data,
    };
  } catch {
    return { kind: "blocked" };
  }
};

const renderAsciiFrame = (
  displayCanvas: HTMLCanvasElement,
  pixels: Uint8ClampedArray,
  grid: AsciiGrid,
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio = 1,
  heat?: Float32Array,
  options?: AsciiRenderOptions
) => {
  if (!hasValidDimensions(cssWidth, cssHeight)) {
    return false;
  }

  const displayContext = displayCanvas.getContext("2d");
  if (!displayContext) {
    return false;
  }

  const dpr = Math.min(
    Math.max(Number.isFinite(devicePixelRatio) ? devicePixelRatio : 1, 1),
    maxDevicePixelRatio
  );
  const pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
  const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));

  if (
    displayCanvas.width !== pixelWidth ||
    displayCanvas.height !== pixelHeight
  ) {
    displayCanvas.width = pixelWidth;
    displayCanvas.height = pixelHeight;
  }

  drawAsciiPixels(
    displayContext,
    pixels,
    grid,
    cssWidth,
    cssHeight,
    dpr,
    heat,
    options
  );
  return true;
};

export {
  applyRevealWave,
  createAsciiField,
  defaultAsciiBackground,
  defaultFontFamily,
  getAsciiGrid,
  getCoverRadius,
  getWaveSpeed,
  isSourceReady,
  renderAsciiFrame,
  sampleAsciiSource,
  stampBrushStroke,
  stepAsciiTrail,
  supportsAsciiCanvas,
};
export type {
  AsciiField,
  AsciiFullBackground,
  AsciiMode,
  AsciiSource,
  AsciiVisualState,
  LensPoint,
};
