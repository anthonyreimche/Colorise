// A stand-in Safelight API over real React and zustand: the develop store
// holds a param bag, commits and registrations are recorded, the colour field
// records its props, settings live in a map, and the slider and ui kit are
// plain DOM so Testing Library can find controls by their labels.

import * as React from "react";
import { create } from "zustand";
import { gradients } from "./gradients";
import type {
  ButtonProps,
  ColourFieldProps,
  DevelopParams,
  DevelopStoreState,
  PanelContribution,
  ParamScope,
  SettingsContribution,
  ProcessingStageContribution,
  RowProps,
  SafelightAPI,
  SliderProps,
  StackProps,
  StateCreator,
  StoreApi,
  UiKit,
} from "../../src/safelight";

const e = React.createElement;

/** The sliders rendered, by label: the props of the latest render, so a test
 *  can hand onChange a typed value the range input would clamp. */
const sliders = new Map<string, SliderProps>();

/** A range input under the slider's label; the wrapper carries the track
 *  background so a test can read the gradient. Pointer-up commits. */
const Slider = (props: SliderProps) => {
  const { label, value, min, max, step, onChange, onCommit, trackBackground } = props;
  sliders.set(label, props);
  return e(
    "div",
    { "data-slider": label, "data-track": trackBackground ?? "" },
    e("input", {
      type: "range",
      "aria-label": label,
      value,
      min,
      max,
      step,
      onChange: (ev: React.ChangeEvent<HTMLInputElement>) => onChange(Number(ev.target.value)),
      onPointerUp: () => onCommit?.(),
    }),
  );
};

/** The colour fields rendered, by label: the props of the latest render, so a
 *  test reads hue/saturation/pick and calls onChange/onCommit as the field would. */
const fields = new Map<string, ColourFieldProps>();

const toHex = (rgb: readonly number[]) =>
  `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("")}`;
const fromHex = (hex: string): [number, number, number] | null =>
  /^#[0-9a-f]{6}$/i.test(hex) ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number] : null;

/** Records its props, and carries a hex box that keeps its draft as core's
 *  does: it resyncs only when the colour the props draw changes. */
const ColourField = (props: ColourFieldProps) => {
  fields.set(props.label, props);
  const { label, hue, saturation, lightness, toRgb, fromRgb } = props;
  const hex = toRgb ? toHex(toRgb(hue, saturation ?? 100, lightness ?? 50)) : "";
  const [text, setText] = React.useState(hex);
  const editing = React.useRef(false);
  React.useEffect(() => {
    if (!editing.current) setText(hex);
  }, [hex]);
  const take = () => {
    editing.current = false;
    const rgb = fromHex(text);
    if (!rgb || !fromRgb || toHex(rgb) === hex) {
      setText(hex);
      return;
    }
    props.onChange(fromRgb(rgb));
    props.onCommit?.();
  };
  return e(
    "div",
    {
      "data-colour-field": label,
      "data-hue": hue,
      "data-saturation": saturation,
      "data-lightness": lightness,
    },
    e("input", {
      type: "text",
      "aria-label": `${label} hex`,
      value: text,
      onFocus: () => (editing.current = true),
      onChange: (ev: React.ChangeEvent<HTMLInputElement>) => setText(ev.target.value),
      onBlur: take,
      onKeyDown: (ev: React.KeyboardEvent<HTMLInputElement>) => {
        if (ev.key === "Enter") take();
      },
    }),
  );
};

const ui: UiKit = {
  Button: ({ children, onClick, disabled, title, "aria-label": ariaLabel, "aria-pressed": ariaPressed }: ButtonProps) =>
    e("button", { type: "button", onClick, disabled, title, "aria-label": ariaLabel, "aria-pressed": ariaPressed }, children),
  Row: ({ children }: RowProps) => e("div", null, children),
  Stack: ({ children, style }: StackProps) => e("div", { "data-stack": "", style }, children),
  ColourField,
  tokens: {
    surface0: "#525252",
    border: "#3b3b3b",
    textMuted: "#9c9c9c",
  },
  gradients,
};

// The core's develop params are opaque to the extension; any object stands in.
const PARAMS = {} as DevelopParams;

export interface Rig {
  api: SafelightAPI;
  develop: StoreApi<DevelopStoreState>;
  commits: string[];
  /** The detail each commit gave, by commit order; undefined where none. */
  details: (string | undefined)[];
  stages: ProcessingStageContribution[];
  panels: PanelContribution[];
  unregisteredStages: string[];
  /** The Preferences sections registered. */
  settingsSections: SettingsContribution[];
  /** The extension's persisted settings, as Preferences would write them. */
  settings: Map<string, unknown>;
  /** The latest props of each ColourField rendered, by label. */
  fields: Map<string, ColourFieldProps>;
  /** The latest props of each Slider rendered, by label. */
  sliders: Map<string, SliderProps>;
  /** Puts what renders from here on inside a mask holding `bag`, as the core's
   *  Masking panel does; returns the mask's store. */
  inMask(bag?: Record<string, unknown>): StoreApi<{ bag: Record<string, unknown> }>;
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

/** Fills `{name}` placeholders the way core does; plural forms aren't needed here. */
const fill = (text: string, values?: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

export function fakeApi(
  bag: Record<string, unknown> = {},
  { language = "en", messages = {} as Record<string, string> } = {},
): Rig {
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return fill(messages[key] ?? key, values);
  };
  const commits: string[] = [];
  const details: (string | undefined)[] = [];
  const stages: ProcessingStageContribution[] = [];
  const panels: PanelContribution[] = [];
  const unregisteredStages: string[] = [];
  const settingsSections: SettingsContribution[] = [];
  const settings = new Map<string, unknown>();
  fields.clear();
  sliders.clear();
  let mask: StoreApi<{ bag: Record<string, unknown> }> | null = null;
  const develop: StoreApi<DevelopStoreState> = create<DevelopStoreState>()((set) => ({
    photoId: "p1",
    params: PARAMS,
    previewParams: null,
    paramBag: bag,
    setDynParams: (patch) => set((s) => ({ paramBag: { ...s.paramBag, ...patch } })),
    commitEdit: async (label) => {
      commits.push(label);
    },
  }));
  const photoScope: ParamScope = {
    maskId: null,
    getParam: (key) => develop.getState().paramBag[key],
    getParams: () => develop.getState().paramBag,
    setParams: (patch) => develop.getState().setDynParams(patch),
    commit: (label, options) => {
      details.push(options?.detail);
      void develop.getState().commitEdit(label);
    },
  };
  const maskScope = (store: StoreApi<{ bag: Record<string, unknown> }>): ParamScope => ({
    maskId: "mask-1",
    getParam: (key) => store.getState().bag[key],
    getParams: () => store.getState().bag,
    setParams: (patch) => store.setState((s) => ({ bag: { ...s.bag, ...patch } })),
    commit: (label, options) => {
      details.push(options?.detail);
      commits.push(`mask: ${label}`);
    },
  });
  const api: SafelightAPI = {
    version: 1,
    extensionId: "colorise",
    react: React,
    registerProcessingStage: (c) => void stages.push(c),
    unregisterProcessingStage: (id) => void unregisteredStages.push(id),
    registerPanel: (c) => void panels.push(c),
    registerSettings: (c) => void settingsSections.push(c),
    settings: {
      get: <T,>(key: string, fallback: T): T => (settings.has(key) ? (settings.get(key) as T) : fallback),
      set: (key, value) => void settings.set(key, value),
    },
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
    components: { Slider },
    ui,
    stores: {
      create: <T,>(init: StateCreator<T>) => create<T>()(init),
      useDevelopStore: develop,
    },
    develop: {
      // Subscribed, as the core's scopes are, so a write re-renders. A rig is
      // inside a mask or not for every render it makes, so the hook called is too.
      useParamScope: () => {
        if (mask) {
          mask((s) => s.bag);
          return maskScope(mask);
        }
        develop((s) => s.paramBag);
        return photoScope;
      },
    },
  };
  const inMask = (bag: Record<string, unknown> = {}) => {
    mask = create<{ bag: Record<string, unknown> }>()(() => ({ bag }));
    return mask;
  };
  return { api, develop, commits, details, stages, panels, unregisteredStages, settingsSections, settings, fields, sliders, inMask, asked };
}
