// @vitest-environment jsdom
/// <reference types="node" />
// Colorise in the interface's language (Safelight 3.2.11, #326). Its text is
// keyed by the English: the panel reads it through api.i18n, and what it
// registers (the panel's title, Preferences ▸ Colorise) Safelight translates
// under the same keys. Every locale file translates every key the extension
// shows; Undo's step names stay English, because they are saved with the edit.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, render } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it } from "vitest";
import manifest from "../safelight.json";
import { activate, deactivate } from "../src/index";
import { ColorisePanel } from "../src/Panel";
import { initRuntime } from "../src/runtime";
import { fakeApi } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, string> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

afterEach(() => {
  cleanup();
  deactivate();
});

/** Every key Colorise shows: what it registers, and what its panel asks for
 *  on the photo and inside a mask. */
function shownKeys(): Set<string> {
  const keys = new Set<string>();
  const rig = fakeApi();
  activate(rig.api);
  for (const p of rig.panels) keys.add(p.title);
  for (const s of rig.settingsSections) {
    if (s.title) keys.add(s.title);
    for (const f of s.fields) {
      keys.add(f.label);
      if (f.hint) keys.add(f.hint);
    }
  }
  keys.add(manifest.name);
  render(React.createElement(ColorisePanel));
  cleanup();
  rig.inMask();
  render(React.createElement(ColorisePanel));
  for (const k of rig.asked) keys.add(k);
  return keys;
}

describe("Colorise in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", () => {
    const keys = [...shownKeys()].sort();
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("labels its sliders and colour field in the language in use, and keeps Undo's step names in English", () => {
    const fr = locale("fr");
    const rig = fakeApi({}, { language: "fr", messages: fr });
    initRuntime(rig.api);
    render(React.createElement(ColorisePanel));
    expect([...rig.sliders.keys()]).toEqual([fr.Hue, fr.Saturation, fr.Lightness, fr["Source mix"], fr.Opacity]);
    expect(rig.fields.get(fr.Colour)?.title).toBe(fr["The tint; the eyedropper takes it from the photo"]);
    act(() => rig.sliders.get(fr.Opacity)!.onChange(40));
    act(() => rig.sliders.get(fr.Opacity)!.onCommit?.());
    expect(rig.commits).toEqual(["Colorise opacity"]);
  });
});
