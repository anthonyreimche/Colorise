// @vitest-environment jsdom
// The Colorise panel in a DOM: darktable's four sliders then Opacity, on their
// display scales; a drag writes the bag live and commits once on release; the
// hue track carries darktable's seven stops and the saturation track ends at
// the hue; the eyedropper arms and disarms, and disarms when core lets its
// pick-drag tool go; inside a mask the panel edits the mask's bag and offers
// no eyedropper.

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { hsl2rgb, linearToSrgb, rgb2hsl, srgbToLinear } from "../src/model";
import { ColorisePanel } from "../src/Panel";
import { qualified, readParams } from "../src/params";
import { SNAP_FIELD } from "../src/preferences";
import { initRuntime } from "../src/runtime";
import { fakeApi, type Rig } from "./support/fake-api";

afterEach(cleanup);

const HUE_STOPS = [
  { colour: [1, 0, 0], at: 0 },
  { colour: [1, 1, 0], at: 0.166 },
  { colour: [0, 1, 0], at: 0.322 },
  { colour: [0, 1, 1], at: 0.498 },
  { colour: [0, 0, 1], at: 0.664 },
  { colour: [1, 0, 1], at: 0.83 },
  { colour: [1, 0, 0], at: 1 },
] as const;

/** What the panel drew before the tracks came from api.ui.gradients. */
const LEGACY_HUE_TRACK =
  "linear-gradient(to right, rgb(255,0,0) 0%, rgb(255,255,0) 16.6%, rgb(0,255,0) 32.2%, " +
  "rgb(0,255,255) 49.8%, rgb(0,0,255) 66.4%, rgb(255,0,255) 83%, rgb(255,0,0) 100%)";
const legacyCss = (rgb: readonly number[]) => `rgb(${rgb.map((v) => Math.round(v * 255)).join(",")})`;
const legacySaturationTrack = (hue: number) =>
  `linear-gradient(to right, rgb(51,51,51), ${legacyCss(hsl2rgb(hue, 1, 0.5))})`;
const plain = (css: string) => css.replace(/,\s+/g, ",");

let rig: Rig;

function mount(bag: Record<string, unknown> = {}, settings: Record<string, unknown> = {}) {
  rig = fakeApi(bag);
  for (const [key, value] of Object.entries(settings)) rig.settings.set(key, value);
  initRuntime(rig.api);
  render(React.createElement(ColorisePanel));
}

const params = () => readParams(rig.develop.getState().paramBag);
const slider = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const field = () => rig.fields.get("Colour")!;
const track = (label: string) => slider(label).closest("[data-slider]")?.getAttribute("data-track");
/** Types a value into a slider's number box: straight to onChange, as the
 *  core Slider hands over typed text past its track, then the commit. */
const typeInto = (label: string, value: number) => {
  act(() => rig.sliders.get(label)!.onChange(value));
  act(() => rig.sliders.get(label)!.onCommit?.());
};

const toHex = (rgb: readonly number[]) =>
  `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("")}`;
const fromHex = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

/** What core's ColourField does with a typed hex: fromRgb, then onChange with
 *  the field's channels and the commit; returns the hex it shows afterwards. */
function typeHex(hex: string): string {
  const c = field().fromRgb!(fromHex(hex));
  act(() => field().onChange({ hue: c.hue, saturation: c.saturation, lightness: c.lightness }));
  act(() => field().onCommit?.());
  const f = field();
  return toHex(f.toRgb!(f.hue, f.saturation!, f.lightness!));
}

const hexBox = () => screen.getByLabelText<HTMLInputElement>("Colour hex");
/** Types a hex into the field's box and presses Enter, as a user does. */
const enterHex = (hex: string) => {
  fireEvent.focus(hexBox());
  fireEvent.change(hexBox(), { target: { value: hex } });
  fireEvent.keyDown(hexBox(), { key: "Enter" });
};

describe("ColorisePanel", () => {
  it("lays out darktable's sliders in its order, then Opacity, on display scales", () => {
    mount();
    const labels = screen.getAllByRole("slider").map((el) => el.getAttribute("aria-label"));
    expect(labels).toEqual(["Hue", "Saturation", "Lightness", "Source mix", "Opacity"]);
    expect(slider("Hue")).toMatchObject({ min: "0", max: "360", value: "0" });
    expect(slider("Saturation")).toMatchObject({ min: "0", max: "100", value: "50" });
    expect(slider("Lightness")).toMatchObject({ min: "0", max: "100", value: "50" });
    expect(slider("Source mix")).toMatchObject({ min: "0", max: "100", value: "50" });
    expect(slider("Opacity")).toMatchObject({ min: "0", max: "100", value: "0" });
  });

  it("shows the stored values on their display scales", () => {
    mount({ [qualified("hue")]: 1 / 3, [qualified("saturation")]: 0.75, [qualified("opacity")]: 40 });
    expect(slider("Hue").value).toBe("120");
    expect(slider("Saturation").value).toBe("75");
    expect(slider("Opacity").value).toBe("40");
  });

  it("snaps an off-step stored value to the slider's whole step", () => {
    mount({ [qualified("lightness")]: 37.6, [qualified("sourceMix")]: 12.4, [qualified("opacity")]: 40.5 });
    expect(slider("Lightness").value).toBe("38");
    expect(slider("Source mix").value).toBe("12");
    expect(slider("Opacity").value).toBe("41");
  });

  it("writes the hue in turns live and commits once on release", () => {
    mount();
    fireEvent.change(slider("Hue"), { target: { value: "120" } });
    expect(params().hue).toBeCloseTo(1 / 3, 12);
    expect(rig.commits).toEqual([]);
    fireEvent.pointerUp(slider("Hue"));
    expect(rig.commits).toEqual(["Colorise hue"]);
  });

  it("writes saturation as a fraction and the percent sliders as they read", () => {
    mount();
    fireEvent.change(slider("Saturation"), { target: { value: "75" } });
    fireEvent.pointerUp(slider("Saturation"));
    fireEvent.change(slider("Lightness"), { target: { value: "30" } });
    fireEvent.pointerUp(slider("Lightness"));
    fireEvent.change(slider("Source mix"), { target: { value: "10" } });
    fireEvent.pointerUp(slider("Source mix"));
    fireEvent.change(slider("Opacity"), { target: { value: "40" } });
    fireEvent.pointerUp(slider("Opacity"));
    expect(params()).toEqual({ hue: 0, saturation: 0.75, lightness: 30, sourceMix: 10, opacity: 40 });
    expect(rig.commits).toEqual(["Colorise saturation", "Colorise lightness", "Colorise source mix", "Colorise opacity"]);
  });

  it("keeps the other values when one slider moves", () => {
    mount({ [qualified("hue")]: 0.5, [qualified("opacity")]: 70 });
    fireEvent.change(slider("Lightness"), { target: { value: "20" } });
    expect(params()).toEqual({ hue: 0.5, saturation: 0.5, lightness: 20, sourceMix: 50, opacity: 70 });
  });

  it("paints the hue track with darktable's seven stops", () => {
    mount();
    expect(track("Hue")).toBe(rig.api.ui.gradients.stops(HUE_STOPS));
    expect(plain(track("Hue")!)).toBe(plain(LEGACY_HUE_TRACK));
  });

  it("paints the saturation track from darktable's grey to the hue, following the hue", () => {
    mount({ [qualified("hue")]: 1 / 3 });
    expect(plain(track("Saturation")!)).toBe(plain(legacySaturationTrack(1 / 3)));
    expect(plain(track("Saturation")!)).toBe("linear-gradient(to right,rgb(51,51,51),rgb(0,255,0))");
    fireEvent.change(slider("Hue"), { target: { value: "240" } });
    expect(plain(track("Saturation")!)).toBe(plain(legacySaturationTrack(2 / 3)));
    expect(plain(track("Saturation")!)).toBe("linear-gradient(to right,rgb(51,51,51),rgb(0,0,255))");
  });

  it("puts a Colour field above the sliders carrying the tint's hue, saturation and lightness", () => {
    mount({ [qualified("hue")]: 0.5, [qualified("saturation")]: 0.25, [qualified("lightness")]: 30 });
    const el = document.querySelector("[data-colour-field]")!;
    expect(el.getAttribute("data-colour-field")).toBe("Colour");
    expect(el.compareDocumentPosition(slider("Hue")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(field().hue).toBe(180);
    expect(field().saturation).toBe(25);
    expect(field().lightness).toBe(30);
  });

  it("writes the field's hue and saturation as turns and a fraction, and commits once like the sliders", () => {
    mount({ [qualified("lightness")]: 30 });
    act(() => field().onChange({ hue: 120, saturation: 80, lightness: 30 }));
    expect(params()).toMatchObject({ hue: 1 / 3, saturation: 0.8, lightness: 30 });
    expect(slider("Hue").value).toBe("120");
    expect(rig.commits).toEqual([]);
    act(() => field().onCommit?.());
    expect(rig.commits).toEqual(["Colorise colour"]);
    expect(rig.details).toEqual(["Hue 120° · Saturation 80% · Lightness 30%"]);
  });

  it("gives a single-channel step no detail", () => {
    mount();
    act(() => field().onChange({ hue: 90, saturation: 50, lightness: 50 }));
    act(() => field().onCommit?.());
    expect(rig.commits).toEqual(["Colorise hue"]);
    expect(rig.details).toEqual([undefined]);
  });

  it("shows the tint as it renders: the model's colour read as linear Rec.709, sRGB-encoded", () => {
    mount({ [qualified("lightness")]: 30 });
    const shown = field().toRgb!(120, 80, 30);
    const expected = hsl2rgb(1 / 3, 0.8, 0.3).map(linearToSrgb);
    shown.forEach((v, i) => expect(v).toBeCloseTo(expected[i], 12));
  });

  it("reads a picked or typed colour back through the same linear reading", () => {
    mount();
    const lin = [0.8, 0.4, 0.2].map(srgbToLinear) as [number, number, number];
    const { h, s, l } = rgb2hsl(lin);
    const got = field().fromRgb!([0.8, 0.4, 0.2]);
    expect(got.hue).toBeCloseTo(h * 360, 9);
    expect(got.saturation).toBeCloseTo(s * 100, 9);
    expect(got.lightness).toBeCloseTo(l * 100, 9);
  });

  it("samples the photo with this stage's opacity at 0", () => {
    mount();
    expect(field().pick).toEqual({ paramBag: { [qualified("opacity")]: 0 } });
  });

  it("pads its body as core's panels and Channel Mixer do", () => {
    mount();
    expect(document.querySelector<HTMLElement>("[data-stack]")!.style.padding).toBe("12px");
  });
});

describe("the Colour field's hex", () => {
  for (const lightness of [50, 30]) {
    for (const hex of ["#3366cc", "#808080", "#c08040", "#ff0000", "#000000", "#ffffff", "#0a1b2c"]) {
      it(`shows ${hex} as typed at Lightness ${lightness}`, () => {
        mount({ [qualified("lightness")]: lightness });
        expect(typeHex(hex)).toBe(hex);
      });
    }
  }

  it("keeps the hue when a grey is typed", () => {
    mount({ [qualified("hue")]: 0.6 });
    typeHex("#808080");
    expect(params().hue).toBeCloseTo(0.6, 12);
    expect(params().saturation).toBe(0);
  });
});

describe("the Colour field with snapping on in Preferences", () => {
  const snapOn = { [SNAP_FIELD]: true };
  /** The stored tint on the sliders' scales. */
  const shown = () => ({ hue: params().hue * 360, saturation: params().saturation * 100, lightness: params().lightness });

  it("stores a typed hex on the sliders' whole steps, so they read what renders", () => {
    mount({}, snapOn);
    typeHex("#3366cc");
    const { hue, saturation, lightness } = shown();
    expect(hue).toBeCloseTo(230, 9);
    expect(saturation).toBeCloseTo(90, 9);
    expect(lightness).toBe(32);
    expect(slider("Hue").value).toBe("230");
    expect(slider("Saturation").value).toBe("90");
    expect(slider("Lightness").value).toBe("32");
  });

  it("stores a picked colour on the sliders' whole steps", () => {
    mount({}, snapOn);
    const c = field().fromRgb!([0.71, 0.12, 0.15]);
    act(() => field().onChange({ hue: c.hue, saturation: c.saturation, lightness: c.lightness }));
    act(() => field().onCommit?.());
    for (const v of Object.values(shown())) expect(v).toBeCloseTo(Math.round(v), 9);
    expect(rig.commits).toEqual(["Colorise colour"]);
  });

  it("keeps a hue near the top of the circle at 360", () => {
    mount({}, snapOn);
    act(() => field().onChange({ hue: 359.7, saturation: 50, lightness: 50 }));
    expect(params().hue).toBe(1);
  });

  it("shows the stored colour in the hex box when a typed hex snaps back onto the current one", () => {
    mount({}, snapOn);
    enterHex("#0a1b2c");
    expect(hexBox().value).toBe("#071524");
    const stored = params();
    enterHex("#0a1b2c");
    expect(params()).toEqual(stored);
    expect(hexBox().value).toBe("#071524");
  });

  it("shows the stored colour in the hex box when a typed hex snaps onto another step that draws the same", () => {
    mount({}, snapOn);
    enterHex("#0a1b2c");
    enterHex("#0a1b2d");
    expect(params().hue * 360).toBeCloseTo(220, 9);
    expect(hexBox().value).toBe("#071524");
  });

  it("keeps the field open and the hex box focused when a typed hex snaps back onto the current colour", () => {
    mount({}, snapOn);
    enterHex("#0a1b2c");
    const before = document.querySelector("[data-colour-field]");
    hexBox().focus();
    enterHex("#0a1b2c");
    expect(document.querySelector("[data-colour-field]")).toBe(before);
    expect(document.activeElement).toBe(hexBox());
  });

  it("keeps the field in place through a drag step that lands on the colour it already has", () => {
    mount({ [qualified("hue")]: 0.5, [qualified("saturation")]: 0.4 }, snapOn);
    const before = document.querySelector("[data-colour-field]");
    act(() => field().onChange({ hue: 180, saturation: 40, lightness: 50 }));
    expect(document.querySelector("[data-colour-field]")).toBe(before);
  });

  it("leaves a typed hex exact while off, as it starts", () => {
    mount();
    typeHex("#3366cc");
    expect(params().lightness).not.toBe(Math.round(params().lightness));
  });
});

describe("typed values", () => {
  it("wraps a hue past 0–360 round the circle", () => {
    mount();
    typeInto("Hue", 500);
    expect(params().hue).toBeCloseTo(140 / 360, 12);
    typeInto("Hue", -30);
    expect(params().hue).toBeCloseTo(330 / 360, 12);
    typeInto("Hue", 360);
    expect(params().hue).toBe(1);
    typeInto("Hue", 720);
    expect(params().hue).toBe(0);
  });

  it("clamps the percent sliders to 0–100", () => {
    mount();
    typeInto("Saturation", 300);
    typeInto("Lightness", -50);
    typeInto("Source mix", 150);
    typeInto("Opacity", -5);
    expect(params()).toMatchObject({ saturation: 1, lightness: 0, sourceMix: 100, opacity: 0 });
    typeInto("Opacity", 250);
    expect(params().opacity).toBe(100);
  });

  it("snaps a typed value to the slider's whole step, so it renders as it reads", () => {
    mount();
    typeInto("Hue", 33.7);
    typeInto("Lightness", 12.4);
    typeInto("Saturation", 40.6);
    expect(params()).toMatchObject({ hue: 34 / 360, lightness: 12, saturation: 0.41 });
    expect(slider("Hue").value).toBe("34");
  });

  it("shows a stored out-of-range value as the one that renders", () => {
    mount({ [qualified("hue")]: 500 / 360, [qualified("saturation")]: 3, [qualified("lightness")]: -50 });
    expect(slider("Hue").value).toBe("140");
    expect(slider("Saturation").value).toBe("100");
    expect(slider("Lightness").value).toBe("0");
  });
});

describe("the Colour field's history labels", () => {
  it("names the one channel that changed", () => {
    mount({ [qualified("hue")]: 0.5, [qualified("saturation")]: 0.4, [qualified("lightness")]: 30 });
    act(() => field().onChange({ hue: 180, saturation: 41, lightness: 30 }));
    act(() => field().onCommit?.());
    act(() => field().onChange({ hue: 181, saturation: 41, lightness: 30 }));
    act(() => field().onCommit?.());
    act(() => field().onChange({ hue: 181, saturation: 41, lightness: 35 }));
    act(() => field().onCommit?.());
    expect(rig.commits).toEqual(["Colorise saturation", "Colorise hue", "Colorise lightness"]);
  });

  it("calls a change to more than one channel the colour", () => {
    mount();
    typeHex("#3366cc");
    expect(rig.commits).toEqual(["Colorise colour"]);
  });

  it("writes nothing and adds no step when a field gesture changes nothing", () => {
    mount();
    act(() => field().onChange({ hue: 0, saturation: 50, lightness: 50 }));
    act(() => field().onCommit?.());
    expect(rig.develop.getState().paramBag).toEqual({});
    expect(rig.commits).toEqual([]);
  });

  it("adds no step when a typed hex snaps back onto the current colour", () => {
    mount({}, { [SNAP_FIELD]: true });
    enterHex("#0a1b2c");
    enterHex("#0a1b2c");
    expect(rig.commits).toEqual(["Colorise colour"]);
  });

  it("names a drag by what it changed from its start, over every live step", () => {
    mount({ [qualified("saturation")]: 0.4 });
    act(() => field().onChange({ hue: 0, saturation: 42, lightness: 50 }));
    act(() => field().onChange({ hue: 0, saturation: 47, lightness: 50 }));
    act(() => field().onCommit?.());
    act(() => field().onChange({ hue: 10, saturation: 47, lightness: 50 }));
    act(() => field().onChange({ hue: 20, saturation: 50, lightness: 50 }));
    act(() => field().onCommit?.());
    expect(rig.commits).toEqual(["Colorise saturation", "Colorise colour"]);
  });
});

// The same panel edits a mask in the Masking panel's Adjust tab.
describe("ColorisePanel in a mask", () => {
  function mountInMask(maskBag: Record<string, unknown> = {}, photoBag: Record<string, unknown> = {}) {
    rig = fakeApi(photoBag);
    const mask = rig.inMask(maskBag);
    initRuntime(rig.api);
    render(React.createElement(ColorisePanel));
    return mask;
  }

  it("shows the mask's values, not the photo's", () => {
    mountInMask({ [qualified("opacity")]: 30 }, { [qualified("opacity")]: 80 });
    expect(slider("Opacity").value).toBe("30");
  });

  it("writes to the mask, leaves the photo's bag alone, and commits once", () => {
    const mask = mountInMask();
    fireEvent.change(slider("Opacity"), { target: { value: "40" } });
    fireEvent.pointerUp(slider("Opacity"));
    expect(readParams(mask.getState().bag).opacity).toBe(40);
    expect(rig.develop.getState().paramBag).toEqual({});
    expect(rig.commits).toEqual(["mask: Colorise opacity"]);
  });

  it("offers the Colour field, writing to the mask", () => {
    const mask = mountInMask({ [qualified("hue")]: 0.5 });
    expect(field().hue).toBe(180);
    expect(field().pick).not.toBe(false);
    act(() => field().onChange({ hue: 240, saturation: 50, lightness: 50 }));
    act(() => field().onCommit?.());
    expect(readParams(mask.getState().bag)).toMatchObject({ hue: 2 / 3, saturation: 0.5 });
    expect(rig.develop.getState().paramBag).toEqual({});
    expect(rig.commits).toEqual(["mask: Colorise hue"]);
    expect(screen.getAllByRole("slider")).toHaveLength(5);
  });

  it("shows the stored colour in the mask's hex box when a typed hex snaps onto another step that draws the same", () => {
    rig = fakeApi();
    rig.settings.set(SNAP_FIELD, true);
    rig.inMask();
    initRuntime(rig.api);
    render(React.createElement(ColorisePanel));
    enterHex("#0a1b2c");
    enterHex("#0a1b2d");
    expect(hexBox().value).toBe("#071524");
  });

  it("adds no padding of its own inside the mask card, which insets its body already", () => {
    mountInMask();
    expect(document.querySelector<HTMLElement>("[data-stack]")!.style.padding).toBe("");
  });
});
