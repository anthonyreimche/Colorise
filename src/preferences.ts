// Colorise's section in Preferences ▸ Extensions.

import { EXT_NAME } from "./params";
import type { SettingsContribution } from "./safelight";

/** Whether a typed hex or a picked colour lands on the sliders' whole steps.
 *  Off by default: the colour stays exactly as typed or picked, so the slider
 *  readouts can sit up to half a step from it. */
export const SNAP_FIELD = "snapColourField";

export const PREFERENCES: SettingsContribution = {
  // Core labels an untitled section with the bare extension id.
  title: EXT_NAME,
  fields: [
    {
      key: SNAP_FIELD,
      label: "Snap typed and picked colours to the slider steps",
      hint:
        "On, a hex or an eyedropper pick sets whole Hue, Saturation and Lightness steps, so the sliders read exactly what renders and the hex may shift slightly. Off, the colour stays exactly as typed or picked.",
      type: "boolean",
      default: false,
    },
  ],
  keywords: ["hex", "eyedropper", "snap", "colour field"],
};
