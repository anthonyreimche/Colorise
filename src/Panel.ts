// The Colorise panel: darktable's four sliders (colorize.c gui_init) in its
// order and wording, then the blend opacity. The hue track carries darktable's
// seven stops and the saturation track runs from its 0.2 grey to the fully
// saturated hue, repainted as the hue moves (update_saturation_slider_end_color).
// A drag writes the scope live and commits on release, so one gesture is one
// undo entry. A typed value is snapped to the slider's step, a hue past 0–360
// wraps round the circle, and the rest clamp to their tracks. Rendered with the
// host's React through createElement.
//
// A Colour field sits above the sliders for picking the tint by eye, by hex or
// from the photo. Its swatch is the tint as it renders at Source mix 0, so the
// field carries Lightness too, and a typed or picked colour comes back as
// given. It edits whatever useParamScope hands it: the photo's bag in the dock,
// a mask's in the Masking panel's Adjust tab.

import { hsl2rgb, linearToSrgb, rgb2hsl, srgbToLinear, type Params, type Vec3 } from "./model";
import { bagPatch, qualified, readParams } from "./params";
import { SNAP_FIELD } from "./preferences";
import { api, h } from "./runtime";
import type { Hsl, Rgb } from "./safelight";

/** darktable's hue slider stops, as display RGB. */
const HUE_TRACK_STOPS = [
  { colour: [1, 0, 0], at: 0 },
  { colour: [1, 1, 0], at: 0.166 },
  { colour: [0, 1, 0], at: 0.322 },
  { colour: [0, 1, 1], at: 0.498 },
  { colour: [0, 0, 1], at: 0.664 },
  { colour: [1, 0, 1], at: 0.83 },
  { colour: [1, 0, 0], at: 1 },
] as const;

/** darktable's saturation slider: 0.2 grey to the hue at full saturation. */
const SATURATION_TRACK_GREY: Rgb = [0.2, 0.2, 0.2];

/** The tint as it renders: the model's HSL colour, read as linear Rec.709,
 *  encoded for the swatch. */
export function tintToRgb(hue: number, saturation: number, lightness: number): Rgb {
  const [r, g, b] = hsl2rgb(hue / 360, saturation / 100, lightness / 100);
  return [linearToSrgb(r), linearToSrgb(g), linearToSrgb(b)];
}

/** tintToRgb's inverse: a typed or picked colour, decoded, as the model's HSL.
 *  A grey has no hue of its own, so it keeps `currentHue` (degrees). */
export function tintFromRgb(rgb: Rgb, currentHue: number): Hsl {
  const linear: Vec3 = [srgbToLinear(rgb[0]), srgbToLinear(rgb[1]), srgbToLinear(rgb[2])];
  const { h: hue, s: saturation, l: lightness } = rgb2hsl(linear);
  return { hue: saturation > 0 ? hue * 360 : currentHue, saturation: saturation * 100, lightness: lightness * 100 };
}

/** A typed or dragged value on the slider's whole step, inside 0..max. */
const stepped = (max: number) => (v: number): number => Math.min(max, Math.max(0, Math.round(v)));

/** A typed or dragged hue on its whole degree; past 0–360 it wraps round. */
function steppedHue(v: number): number {
  const deg = Math.round(v) || 0;
  return deg >= 0 && deg <= 360 ? deg : deg - 360 * Math.floor(deg / 360);
}

const FIELD_CHANNELS = ["hue", "saturation", "lightness"] as const;

const changedChannels = (before: Params, after: Params) =>
  FIELD_CHANNELS.filter((key) => before[key] !== after[key]);

/** The 8-bit colour the field draws for these params, as core's hex box reads it. */
const drawn = (q: Params): string =>
  tintToRgb(q.hue * 360, q.saturation * 100, q.lightness)
    .map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255))
    .join(",");

/** A Colour field gesture's history label: the one channel it changed, or the
 *  colour as a whole. */
function fieldLabel(before: Params, after: Params): string {
  const changed = changedChannels(before, after);
  return changed.length === 1 ? changed[0] : "colour";
}

/** The three channels as the field shows them, for a step that moved several. */
const colourDetail = (q: Params): string =>
  `Hue ${Math.round(q.hue * 360)}° · Saturation ${Math.round(q.saturation * 100)}% · Lightness ${Math.round(q.lightness)}%`;

/** The view as the module receives it: this stage's opacity at 0. */
const PICK_WITHOUT_STAGE = { paramBag: { [qualified("opacity")]: 0 } };

export function ColorisePanel() {
  const { Slider } = api().components;
  const { ColourField, Stack } = api().ui;
  const scope = api().develop.useParamScope();
  const t = api().i18n.useT();
  // The params as the field's current gesture found them, for its label.
  const fieldStart = api().react.useRef<Params | null>(null);
  // Core's hex box keeps its typed text until the colour the field draws
  // changes, so a typed colour that snaps onto one drawing as the current
  // colour would stay in the box. The field draws the colour as asked for one
  // render, which the box takes, then the stored one again; the layout effect
  // clears it before paint, so it never shows and the field keeps its state.
  const [asked, setAsked] = api().react.useState<Params | null>(null);
  api().react.useLayoutEffect(() => {
    if (asked) setAsked(null);
  }, [asked]);

  const p = readParams(scope.getParams());
  // Drags outrun React's renders, so each change starts from the bag the
  // scope holds now rather than this render's snapshot.
  const live = (): Params => readParams(scope.getParams());
  const apply = (next: Params) => scope.setParams(bagPatch(next));
  const commit = (what: string, detail?: string) => scope.commit(`Colorise ${what}`, detail === undefined ? undefined : { detail });

  const slider = (
    label: string,
    value: number,
    max: number,
    defaultValue: number,
    snap: (v: number) => number,
    update: (current: Params, v: number) => Params,
    trackBackground?: string,
  ) =>
    h(Slider, {
      key: label,
      label: t(label),
      value: Math.round(value),
      min: 0,
      max,
      step: 1,
      defaultValue,
      trackBackground,
      onChange: (v: number) => apply(update(live(), snap(v))),
      // Undo's step names are stored with the edit, so they stay English.
      onCommit: () => commit(label.toLowerCase()),
    });

  const percent = stepped(100);
  const { gradients } = api().ui;
  const hue = slider("Hue", p.hue * 360, 360, 0, steppedHue, (q, v) => ({ ...q, hue: v / 360 }), gradients.stops(HUE_TRACK_STOPS));
  const drawnAs = asked ?? p;
  // Unrounded, so a typed hex shows as typed unless Preferences snaps it.
  const colour = h(ColourField, {
    label: t("Colour"),
    hue: drawnAs.hue * 360,
    saturation: drawnAs.saturation * 100,
    lightness: drawnAs.lightness,
    toRgb: tintToRgb,
    fromRgb: (rgb: Rgb) => tintFromRgb(rgb, live().hue * 360),
    pick: PICK_WITHOUT_STAGE,
    title: t("The tint; the eyedropper takes it from the photo"),
    onChange: ({ hue: hueDeg, saturation: sat, lightness: light }) => {
      const current = live();
      // Read at each change rather than per render: Preferences can flip it
      // while the panel stays open.
      const snap = api().settings.get<boolean>(SNAP_FIELD, false);
      const given: Params = {
        ...current,
        hue: hueDeg / 360,
        ...(sat === undefined ? {} : { saturation: sat / 100 }),
        ...(light === undefined ? {} : { lightness: light }),
      };
      const next: Params = snap
        ? {
            ...given,
            hue: steppedHue(given.hue * 360) / 360,
            saturation: percent(given.saturation * 100) / 100,
            lightness: percent(given.lightness),
          }
        : given;
      if (drawn(next) === drawn(current) && drawn(given) !== drawn(current)) setAsked(given);
      // A step held at a track's end, or a hex that snaps back, changes
      // nothing: writing it would fill an untouched bag with defaults.
      if (changedChannels(current, next).length === 0) return;
      fieldStart.current ??= current;
      apply(next);
    },
    onCommit: () => {
      const start = fieldStart.current;
      fieldStart.current = null;
      if (!start) return;
      const end = live();
      commit(fieldLabel(start, end), changedChannels(start, end).length > 1 ? colourDetail(end) : undefined);
    },
  });

  // A mask's copy sits in the mask card, which insets its body already.
  return h(
    Stack,
    { gap: 2, style: scope.maskId === null ? { padding: 12 } : undefined },
    colour,
    hue,
    slider("Saturation", p.saturation * 100, 100, 50, percent, (q, v) => ({ ...q, saturation: v / 100 }), gradients.saturation(p.hue * 360, { neutral: SATURATION_TRACK_GREY, stops: 2 })),
    slider("Lightness", p.lightness, 100, 50, percent, (q, v) => ({ ...q, lightness: v })),
    slider("Source mix", p.sourceMix, 100, 50, percent, (q, v) => ({ ...q, sourceMix: v })),
    slider("Opacity", p.opacity, 100, 0, percent, (q, v) => ({ ...q, opacity: v })),
  );
}
