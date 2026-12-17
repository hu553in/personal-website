import { describe, expect, it, vi } from "vitest";

import {
  applyRevealWave,
  createAsciiField,
  getAsciiGrid,
  getCoverRadius,
  getWaveSpeed,
  isSourceReady,
  renderAsciiFrame,
  sampleAsciiSource,
  stampBrushStroke,
  stepAsciiTrail,
  supportsAsciiCanvas,
} from "./ascii-media-renderer";

const denseHighlightCharacters = new Set("ABDEGHKMNQRWX#@$");

const createMockDisplayCanvas = () => {
  const clearRect = vi.fn(() => {
    operations.push("clear");
  });
  const rectStyles: string[] = [];
  const rectAlphas: number[] = [];
  const glyphDraws: { glyph: string; style: string }[] = [];
  const operations: string[] = [];
  const setTransform = vi.fn();
  let styleAssignments = 0;
  let currentStyle = "";
  let currentAlpha = 1;

  const context = {
    clearRect,
    fillRect: vi.fn(() => {
      rectStyles.push(currentStyle);
      rectAlphas.push(currentAlpha);
      operations.push("rect");
    }),
    get fillStyle() {
      return currentStyle;
    },
    set fillStyle(value: string) {
      currentStyle = value;
      styleAssignments += 1;
    },
    fillText: vi.fn((glyph: string) => {
      glyphDraws.push({ glyph, style: currentStyle });
      operations.push("text");
    }),
    font: "",
    get globalAlpha() {
      return currentAlpha;
    },
    set globalAlpha(value: number) {
      currentAlpha = value;
    },
    setTransform,
    textAlign: "start",
    textBaseline: "alphabetic",
  };

  const canvas = {
    getContext: vi.fn(() => context),
    height: 0,
    width: 0,
  } as unknown as HTMLCanvasElement;

  return {
    canvas,
    clearRect,
    context,
    getStyleAssignments: () => styleAssignments,
    glyphDraws,
    operations,
    rectAlphas,
    rectStyles,
    resetMetrics: () => {
      rectStyles.length = 0;
      rectAlphas.length = 0;
      glyphDraws.length = 0;
      operations.length = 0;
      styleAssignments = 0;
    },
    setTransform,
  };
};

describe("ASCII media renderer", () => {
  it("computes readable grids across aspect ratios and caps total cells at 2000", () => {
    expect(getAsciiGrid(320)).toStrictEqual({ cols: 44, rows: 14 });
    expect(getAsciiGrid(592)).toStrictEqual({ cols: 76, rows: 24 });
    expect(getAsciiGrid(1200)).toStrictEqual({ cols: 80, rows: 25 });
    expect(getAsciiGrid(Number.NaN)).toStrictEqual({ cols: 76, rows: 24 });

    expect(getAsciiGrid(344, 192)).toStrictEqual({ cols: 44, rows: 14 });
    const square = getAsciiGrid(592, 592);
    expect(square.cols * square.rows).toBeLessThanOrEqual(2000);
    expect(square.cols / square.rows).toBeCloseTo(1 / 0.56, 1);

    const portrait = getAsciiGrid(360, 640);
    expect(portrait.cols * portrait.rows).toBeLessThanOrEqual(2000);
    expect(portrait.rows).toBeGreaterThan(30);

    const ultrawide = getAsciiGrid(840, 360);
    expect(ultrawide).toStrictEqual({ cols: 80, rows: 19 });

    const tallStrip = getAsciiGrid(1, 4000);
    expect(tallStrip.cols * tallStrip.rows).toBeLessThanOrEqual(2000);
  });

  it("scales cover radius and wave speed with container dimensions", () => {
    const cover = getCoverRadius({ x: 568, y: 306 }, 592, 330);
    expect(cover).toBeGreaterThan(Math.hypot(568, 306) + 96);
    expect(getWaveSpeed(cover)).toBeGreaterThan(1000);
  });

  it("stamps continuous strokes, settles stationary hover, and clears NaN/cooling cells", () => {
    const field = createAsciiField({ cols: 76, rows: 24 });

    stampBrushStroke(field, { x: 100, y: 165 }, { x: 420, y: 165 }, 592, 330);

    const middleRow = 12;
    const startCol = Math.floor((100 / 592) * 76);
    const midCol = Math.floor((260 / 592) * 76);
    const endCol = Math.floor((420 / 592) * 76);
    expect(field.heat[middleRow * 76 + startCol]).toBe(1);
    expect(field.heat[middleRow * 76 + midCol]).toBe(1);
    expect(field.heat[middleRow * 76 + endCol]).toBe(1);
    expect(field.heat[0]).toBe(0);

    const point = { x: 420, y: 165 };
    let settled = false;
    for (let step = 0; step < 60; step += 1) {
      const result = stepAsciiTrail(field, point, [point], 0.05, 592, 330);
      if (result.anyVisible && !result.changed) {
        settled = true;
        break;
      }
    }
    expect(settled).toBeTruthy();
    expect(field.heat[middleRow * 76 + startCol]).toBe(0);
    expect(field.heat[middleRow * 76 + endCol]).toBe(1);

    const beforeShortDecay = field.heat[middleRow * 76 + endCol] ?? 0;
    const shortDecay = stepAsciiTrail(field, null, [], 0.001, 592, 330);
    expect(shortDecay).toStrictEqual({ anyVisible: true, changed: true });
    expect(field.heat[middleRow * 76 + endCol]).toBeLessThan(beforeShortDecay);

    field.heat[0] = Number.NaN;
    stampBrushStroke(field, point, { x: Number.NaN, y: 10 }, 592, 330);
    expect(stepAsciiTrail(field, null, [], 0, 592, 330)).toStrictEqual({
      anyVisible: true,
      changed: true,
    });
    expect(field.heat[0]).toBe(0);

    let stillVisible = true;
    for (let step = 0; step < 60 && stillVisible; step += 1) {
      stillVisible = stepAsciiTrail(field, null, [], 0.05, 592, 330).anyVisible;
    }
    expect(stillVisible).toBeFalsy();
    expect(Math.max(...field.heat)).toBe(0);
  });

  it("expands and collapses full-frame ASCII through a ragged wave and guards invalid dimensions", () => {
    const field = createAsciiField({ cols: 44, rows: 14 });
    const origin = { x: 300, y: 160 };
    const cover = getCoverRadius(origin, 320, 178);

    expect(applyRevealWave(field, origin, cover, true, 0, 0)).toStrictEqual({
      allFull: false,
      anyVisible: false,
    });
    expect(
      applyRevealWave(field, origin, cover, true, Number.NaN, 178)
    ).toStrictEqual({ allFull: false, anyVisible: false });
    expect(Math.max(...field.heat)).toBe(0);

    const midway = applyRevealWave(field, origin, cover * 0.4, true, 320, 178);
    expect(midway.anyVisible).toBeTruthy();
    expect(midway.allFull).toBeFalsy();

    const complete = applyRevealWave(field, origin, cover, true, 320, 178);
    expect(complete.allFull).toBeTruthy();

    const collapsed = applyRevealWave(field, origin, 0, false, 320, 178);
    expect(collapsed.anyVisible).toBeFalsy();
  });

  it("batches adaptive backdrops before polarity-matched glyphs and skips transparent pixels", () => {
    const display = createMockDisplayCanvas();
    const pixels = new Uint8ClampedArray([
      250, 240, 200, 0, 250, 240, 200, 255, 60, 96, 108, 255, 60, 96, 108, 255,
    ]);

    const heat = new Float32Array([1, 1, 0.18, 0]);
    expect(
      renderAsciiFrame(
        display.canvas,
        pixels,
        { cols: 2, rows: 2 },
        160,
        90,
        2,
        heat,
        { fontFamily: '"Custom Mono", monospace' }
      )
    ).toBeTruthy();

    expect(display.context.font).toContain('"Custom Mono", monospace');
    expect(display.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    expect(display.clearRect).toHaveBeenCalledWith(0, 0, 160, 90);
    expect(display.rectStyles).toHaveLength(1);
    expect(display.rectStyles[0]).toMatch(/^rgba\(2\d\d,2\d\d,1\d\d,0\.95\)$/u);
    expect(display.glyphDraws).toHaveLength(2);
    expect(
      denseHighlightCharacters.has(display.glyphDraws[0]?.glyph ?? "")
    ).toBeTruthy();
    expect(display.glyphDraws[0]?.style).toMatch(
      /^rgba\([0-3]\d,[0-3]\d,[0-3]\d,/u
    );
    expect(display.glyphDraws[1]?.style).toMatch(/^rgba\(1\d\d,2\d\d,2\d\d,/u);
    expect(display.glyphDraws[0]?.glyph).not.toBe(display.glyphDraws[1]?.glyph);

    display.resetMetrics();
    const uniformPixels = new Uint8ClampedArray(4 * 4);
    for (let i = 0; i < 4; i += 1) {
      uniformPixels.set([250, 240, 200, 255], i * 4);
    }
    expect(
      renderAsciiFrame(
        display.canvas,
        uniformPixels,
        { cols: 2, rows: 2 },
        160,
        90,
        2
      )
    ).toBeTruthy();
    expect(display.operations).toStrictEqual([
      "clear",
      "rect",
      "rect",
      "rect",
      "rect",
      "rect",
      "text",
      "text",
      "text",
      "text",
    ]);
    expect(display.getStyleAssignments()).toBe(3);
    expect(display.rectStyles[0]).toBe("#060608");
  });

  it("renders no-box and dark fullBackground modes across lens, wave, and full phases", () => {
    const display = createMockDisplayCanvas();
    const pixels = new Uint8ClampedArray([
      250, 240, 220, 255, 80, 100, 120, 255, 4, 4, 4, 255, 200, 200, 200, 0,
    ]);
    const heat = new Float32Array([1, 0.5, 0.8, 1]);

    expect(
      renderAsciiFrame(
        display.canvas,
        pixels,
        { cols: 2, rows: 2 },
        160,
        90,
        1,
        undefined,
        { fullBackground: "same", mode: "no-box", phase: "full" }
      )
    ).toBeTruthy();
    expect(display.clearRect).toHaveBeenCalledWith(0, 0, 160, 90);
    expect(display.rectStyles).toHaveLength(0);
    expect(display.glyphDraws).toHaveLength(2);
    expect(display.glyphDraws[0]?.style).toMatch(/^rgba\([0-4]\d,[0-4]\d,/u);
    expect(display.glyphDraws[1]?.style).toMatch(/^rgba\(2\d\d,2\d\d,2\d\d,/u);

    display.resetMetrics();
    expect(
      renderAsciiFrame(
        display.canvas,
        pixels,
        { cols: 2, rows: 2 },
        160,
        90,
        1,
        undefined,
        {
          backgroundColor: "rgb(10, 12, 16)",
          fullBackground: "dark",
          mode: "no-box",
          phase: "full",
        }
      )
    ).toBeTruthy();
    expect(display.rectStyles).toStrictEqual(["rgb(10, 12, 16)"]);
    expect(display.glyphDraws).toHaveLength(2);
    expect(display.glyphDraws[0]?.style).toMatch(/^rgba\(255,255,255,/u);

    display.resetMetrics();
    expect(
      renderAsciiFrame(
        display.canvas,
        pixels,
        { cols: 2, rows: 2 },
        160,
        90,
        1,
        heat,
        {
          backgroundColor: "rgb(10, 12, 16)",
          fullBackground: "dark",
          mode: "adaptive",
          phase: "wave",
        }
      )
    ).toBeTruthy();
    expect(display.rectStyles).toHaveLength(4);
    expect(
      display.rectStyles.every((s) => s === "rgb(10, 12, 16)")
    ).toBeTruthy();
    expect(display.rectAlphas).toContain(1);
    expect(
      display.rectAlphas.some((alpha) => alpha > 0 && alpha < 1)
    ).toBeTruthy();
    expect(display.context.globalAlpha).toBe(1);
    expect(display.glyphDraws).toHaveLength(2);

    display.resetMetrics();
    expect(
      renderAsciiFrame(
        display.canvas,
        pixels,
        { cols: 2, rows: 2 },
        160,
        90,
        1,
        heat,
        { fullBackground: "dark", mode: "adaptive", phase: "lens" }
      )
    ).toBeTruthy();
    expect(display.rectStyles).toHaveLength(2);
    expect(display.rectStyles[0]).toMatch(/^rgba\(2\d\d,/u);
  });

  it("clears sample canvas before each draw, rejects errored videos, and caps display DPR at 2", () => {
    const unreadyImage = {
      complete: false,
      naturalWidth: 0,
    } as HTMLImageElement;
    const readyImage = {
      complete: true,
      naturalWidth: 832,
    } as HTMLImageElement;
    const unreadyVideo = {
      error: null,
      readyState: 1,
      videoWidth: 832,
    } as HTMLVideoElement;
    const erroredVideo = {
      error: { code: 3 },
      readyState: 4,
      videoWidth: 832,
    } as unknown as HTMLVideoElement;
    const readyVideo = {
      error: null,
      readyState: 2,
      videoWidth: 832,
    } as HTMLVideoElement;

    expect(isSourceReady(unreadyImage)).toBeFalsy();
    expect(isSourceReady(readyImage)).toBeTruthy();
    expect(isSourceReady(unreadyVideo)).toBeFalsy();
    expect(isSourceReady(erroredVideo)).toBeFalsy();
    expect(isSourceReady(readyVideo)).toBeTruthy();

    const clearRect = vi.fn();
    const drawImage = vi.fn();
    const sampleData = new Uint8ClampedArray(44 * 14 * 4).fill(220);

    const sampleCanvas = {
      getContext: vi.fn(() => ({
        clearRect,
        drawImage,
        getImageData: () => ({ data: sampleData }),
      })),
      height: 0,
      width: 0,
    } as unknown as HTMLCanvasElement;
    const display = createMockDisplayCanvas();

    const grid = { cols: 44, rows: 14 };
    expect(sampleAsciiSource(sampleCanvas, unreadyImage, grid)).toStrictEqual({
      kind: "not-ready",
    });
    expect(sampleAsciiSource(sampleCanvas, erroredVideo, grid)).toStrictEqual({
      kind: "not-ready",
    });

    const blockedCanvas = {
      getContext: vi.fn(() => ({
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        getImageData: () => {
          throw new DOMException("Canvas readback blocked", "SecurityError");
        },
      })),
      height: 0,
      width: 0,
    } as unknown as HTMLCanvasElement;
    expect(sampleAsciiSource(blockedCanvas, readyVideo, grid)).toStrictEqual({
      kind: "blocked",
    });

    const sample = sampleAsciiSource(sampleCanvas, readyVideo, grid);
    expect(sample).toStrictEqual({ kind: "ok", pixels: sampleData });
    expect(sampleCanvas.width).toBe(44);
    expect(sampleCanvas.height).toBe(14);
    expect(clearRect).toHaveBeenCalledWith(0, 0, 44, 14);
    expect(drawImage).toHaveBeenCalledWith(readyVideo, 0, 0, 44, 14);

    clearRect.mockClear();
    sampleAsciiSource(sampleCanvas, readyImage, grid);
    expect(clearRect).toHaveBeenCalledWith(0, 0, 44, 14);

    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue({
        getImageData: () => {
          throw new DOMException("Canvas readback blocked", "SecurityError");
        },
      } as unknown as CanvasRenderingContext2D);
    expect(supportsAsciiCanvas()).toBeFalsy();
    getContextSpy.mockRestore();

    expect(
      renderAsciiFrame(display.canvas, sampleData, grid, 0, 178, 2)
    ).toBeFalsy();
    expect(
      renderAsciiFrame(display.canvas, sampleData, grid, Number.NaN, 178, 2)
    ).toBeFalsy();
    expect(
      renderAsciiFrame(display.canvas, sampleData, grid, 320, 178, 3)
    ).toBeTruthy();
    expect(display.canvas.width).toBe(640);
    expect(display.canvas.height).toBe(356);
    expect(display.glyphDraws.length).toBeGreaterThan(0);
  });
});
