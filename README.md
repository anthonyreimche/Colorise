# Colorise for Safelight

A [Safelight](https://github.com/anthonyreimche/SafeLight) extension that lays
one solid colour over the photo in Lab, keeps as much of the photo's own
lightness as you like, and blends the result in at any opacity. Sepia,
cyanotype, a duotone field, a colour wash over a black-and-white conversion:
four sliders, an opacity and an eyedropper.

## What it does

The panel builds one Lab colour from **Hue**, **Saturation** and **Lightness**
(an HSL triple taken as linear Rec.709 and converted to D50 Lab), then writes
every pixel with that colour's a and b, and a lightness of

```
L' = L_colour − 50 · mix + L_photo · mix        (mix = Source mix / 100)
```

At **Source mix** 0 the photo becomes a flat colour field; at 100 it keeps its
own lightness, shifted by `L_colour − 50`. **Opacity** blends the result over
the photo per Lab channel, so 0 is the untouched photo and 100 is the tint at
full strength.

### The panel

- **Colour**: a swatch of the tint as it renders at Source mix 0. Click it
  for a large hue and saturation area, a lightness bar and a hex field; a
  typed hex sets Hue, Saturation and Lightness so the tint is exactly that
  colour. The eyedropper beside it does the same with the clicked colour of
  the photo (the 5×5 pixel average, read before this extension's own tint).
  Esc cancels. A step or a typed colour that leaves the tint as it was adds
  no history step.
- **Hue** 0–360°, over a rainbow track. A typed hue past either end wraps
  round the circle (500 is 140); the other sliders clamp typed values to
  their ranges, and every typed value snaps to a whole step.
- **Saturation** 0–100 %, over a track that runs from a 20 % grey to the
  current hue and repaints as Hue moves.
- **Lightness** 0–100 %.
- **Source mix** 0–100 %.
- **Opacity** 0–100 %, default 0: an untouched photo renders bit for bit
  unchanged, and the dock header's *Reset to defaults* gives it back.
- **In masks:** add Colorise to a mask from the Masking panel's Adjust tab to
  tint inside that mask only. The mask gets the five sliders with its own
  values, its colour field and eyedropper included.
  Masks need the current processing: on a photo edited in an earlier Safelight,
  use Update processing first.

### Preferences

Preferences ▸ Extensions ▸ Colorise has one setting, **Snap typed and picked
colours to the slider steps**, off by default. Off, a typed hex or an
eyedropper pick is kept exactly, so the sliders can read up to half a step
from it (#3366cc stores Lightness 31.85 and shows 32). On, the colour lands on
whole Hue, Saturation and Lightness steps, so the sliders read exactly what
renders and the hex may shift by a step.

## The math

The HSL conversion pre-scales its hue to 0–6, the sRGB → XYZ D50 matrix is
Bradford-adapted, the D50 white is rounded as the reference algorithm rounds
it, and the CIE constants are the standard ones. The tint's lightness is
`L − (mix · 100) / 2 + L_in · mix`. The opacity is a normal Lab blend:
`out = in · (1 − opacity) + tint · opacity` per channel.

### How it maps onto Safelight

The stage runs in Safelight's display-adjust phase, on the display-referred
image: on the display-encoded colour after the tone pipeline and before
vignette and grain, and after Colour Correction, Saturation Curve and Colour
Zones when those are installed. Per pixel it decodes with the host's transfer
function, converts to D50 Lab, applies the formula, and encodes back. On
photos at the current processing, nothing is clipped on the way: values past
white and colours outside sRGB, including any the tint creates, pass on to
the tools after it unclipped; the photo is clipped only on output. On photos
at older processing, the colour reaching the stage is already clipped to
[0, 1].
The tint's Lab is computed from the sliders inside the shader, so the saved
edit holds the four tint parameters plus the opacity, and a preset that
carries only some of them still renders right. At Opacity 0 the stage is
dormant and its branch is never taken. There is no pre-pass; the cost is a
few dozen instructions per pixel.

Limits to be aware of:

- The tint works from Safelight's display sRGB converted to Lab. Neutrals
  are exact; the lightness Source mix keeps is the display lightness.
- No blend modes beyond opacity. Masks come from Safelight's Masking panel.

### Tests

`npm test` runs on the CPU: the model against a transcription of the reference
algorithm (HSL to RGB and back over a hue × saturation × lightness grid, the
Lab plumbing, the parameter conversion and the per-pixel formula), the opacity
blend, the whole per-pixel path on display pixels, out-of-range params wrapped
and clamped, the param-bag contract, the GPU stage's contract (phase, space,
the five uniforms and their defaults, the opacity gate and dormant state, the
uniforms wrapped and clamped on the current processing, zero texture fetches,
decimal-point literals, constants formatted from the model), the panel in a
DOM (sliders, display scales, snapping, wrapping and clamping typed values,
commits and their history labels, the two coloured tracks, the colour field's
hex round trip, its pick bag and the snap preference, masks and their
padding), and the registration.

`npm run test:gpu` runs the stage through a Safelight checkout's WebGL harness
(headless Chromium on SwiftShader): the shader compiles inside the develop
program, an untouched photo is a bit-exact no-op (values outside [0, 1] on
process version 2 included), the default tint and stronger edits at several
source mixes and opacities render to within half-float capture precision of
the model, and a mask's tint lands inside the mask while every pixel outside it
stays bit for bit as the photo's own tint left it. It needs the Safelight
repository beside this one (or `SAFELIGHT_CORE=<path>`) with its dev
dependencies installed.

## Languages

From 1.2.0, on Safelight 3.2.11 or newer, the panel and Preferences ▸ Colorise follow Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text. Undo's step names stay in English, because they are saved with the edit.

## Install

Install from the Safelight **Extensions** window, or load this folder via
Developer Tools ▸ Extensions during development. A **Colorise** panel appears
in Develop (right dock). Build from source with `npm install && npm run build`
(outputs `dist/index.js`). Needs Safelight 3.2.8 or newer.

## License & credits

**GPL-3.0-or-later.** The algorithm and UI are a reimplementation of
darktable's colorize module, which is GPL-3.0; this extension is licensed under
the GPL to respect that. darktable is © its authors — see
[darktable-org/darktable](https://github.com/darktable-org/darktable). This is
an independent port and is not affiliated with or endorsed by the darktable
project.

### Faithfulness to darktable

The algorithm follows darktable's `colorize` module (`src/iop/colorize.c`,
params version 2) and the colour functions it calls (`hsl2rgb`, `rgb2hsl`,
`dt_Rec709_to_XYZ_D50`, `dt_XYZ_to_Lab`), including darktable's rounded D50
white and `process`'s lightness formula. The opacity is darktable's normal Lab
blend. The panel keeps the module's four sliders in its order and wording, its
seven-stop hue track and its 0.2 grey saturation track. The saved edit holds
darktable's own four parameters plus the opacity. The CPU tests check the
model against a transcription of darktable's `hsl2rgb` / `rgb2hsl`, Lab
plumbing, `commit_params` and `process`; the GPU tests render darktable's
defaults.

darktable applies the module in the Lab section of its pipeline, on the
display-referred image; Safelight's display-adjust phase is the equivalent,
and the stage sits after the Colour Correction, Saturation Curve and Colour
Zones ports as darktable's pipe orders those modules. Values outside sRGB
pass through as darktable's Lab modules leave them.

Differences from darktable:

- darktable feeds the module the Lab of its input profile; Safelight converts
  from its display sRGB. Neutrals match exactly; the lightness darktable's
  `source mix` keeps is Safelight's display lightness.
- No blend modes beyond opacity. Masks come from Safelight's Masking panel
  rather than darktable's drawn and parametric masks on the module.
- darktable's `color_picker_apply` reads the picked, display-encoded colour
  straight into hue and saturation, while the tint shows that triple as
  linear Rec.709, so a picked colour comes back lighter. Here the eyedropper
  and the hex field decode the colour first and set Lightness too, so the
  tint is the colour picked or typed.
- darktable's sliders hold their values inside their ranges; Safelight's take
  typed values past them, so a hue past 0–360° wraps round the circle and the
  others clamp, in the panel and in the stage.
