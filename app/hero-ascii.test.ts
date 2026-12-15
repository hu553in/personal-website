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
} from "./hero-ascii";

const denseHighlightCharacters = new Set("ABDEGHKMNQRWX#@$");

const createMockDisplayCanvas = () => {
  const clearRect = vi.fn();
  const rectStyles: string[] = [];
  const glyphDraws: { glyph: string; style: string }[] = [];
  const operations: string[] = [];
  const setTransform = vi.fn();
  let styleAssignments = 0;
  let currentStyle = "";

  const context = {
    clearRect,
    fillRect: vi.fn(() => {
      rectStyles.push(currentStyle);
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
    getStyleAssignments: () => styleAssignments,
    glyphDraws,
    operations,
    rectStyles,
    resetMetrics: () => {
      rectStyles.length = 0;
      glyphDraws.length = 0;
      operations.length = 0;
      styleAssignments = 0;
    },
    setTransform,
  };
};

describe("hero ASCII engine", () => {
  it("keeps glyph density readable from narrow phones to desktop widths", () => {
    expect(getAsciiGrid(320)).toStrictEqual({ cols: 44, rows: 14 });
    expect(getAsciiGrid(592)).toStrictEqual({ cols: 76, rows: 24 });
    expect(getAsciiGrid(1200)).toStrictEqual({ cols: 80, rows: 25 });
    expect(getAsciiGrid(Number.NaN)).toStrictEqual({ cols: 76, rows: 24 });
  });

  it("scales cover radius and wave speed with hero dimensions", () => {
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

    // Holding the pointer stationary at the end cools the old tail, then settles with changed=false.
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

    // A short 1ms cooling step reduces positive heat cells and reports changed=true (separate from NaN cleanup).
    const beforeShortDecay = field.heat[middleRow * 76 + endCol] ?? 0;
    const shortDecay = stepAsciiTrail(field, null, [], 0.001, 592, 330);
    expect(shortDecay).toStrictEqual({ anyVisible: true, changed: true });
    expect(field.heat[middleRow * 76 + endCol]).toBeLessThan(beforeShortDecay);

    // NaN cells and invalid stroke coordinates clear cleanly without trapping decay in an active loop.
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

  it("batches adaptive backdrops before polarity-matched glyphs in trail and full-frame modes", () => {
    const display = createMockDisplayCanvas();
    const pixels = new Uint8ClampedArray([
      // Dark sky pixel -> skipped
      5, 5, 5, 255,
      // Bright gold highlight -> bright adaptive backdrop + dark etched ink glyph
      250,
      240, 200, 255,
      // Mid teal mist on soft outer rim (heat 0.18 -> glyph only, no cell box)
      60, 96, 108, 255,
      // Cool teal mist (unheated in trail test -> skipped)
      60, 96, 108, 255,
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
        heat
      )
    ).toBeTruthy();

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

    // Full-frame mode batches all backdrops before glyphs so repeated cells reuse fillStyle.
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
    // Base background + 1 shared backdrop style + 1 shared glyph style = 3 style switches for 9 draws.
    expect(display.getStyleAssignments()).toBe(3);
    expect(display.rectStyles[0]).toBe("#060608");
  });

  it("samples ready sources, rejects errored videos, and caps display DPR at 2", () => {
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

    const drawImage = vi.fn();
    const sampleData = new Uint8ClampedArray(44 * 14 * 4).fill(220);

    const sampleCanvas = {
      getContext: vi.fn(() => ({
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
    expect(drawImage).toHaveBeenCalledWith(readyVideo, 0, 0, 44, 14);

    // Capability probe returns false when getImageData is blocked even if getContext succeeds.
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
