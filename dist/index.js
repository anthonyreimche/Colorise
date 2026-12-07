//#region src/model.ts
var e = Object.freeze({
	hue: 0,
	saturation: .5,
	lightness: 50,
	sourceMix: 50,
	opacity: 0
}), t = (e) => e < 0 ? 0 : e > 1 ? 1 : e;
function n(e, t, n) {
	return n < 1 ? e + (t - e) * n : n < 3 ? t : n < 4 ? e + (t - e) * (4 - n) : e;
}
function r(e, t, r) {
	if (t <= 0) return [
		r,
		r,
		r
	];
	let i = r < .5 ? r * (1 + t) : r + t - r * t, a = 2 * r - i, o = e * 6;
	return [
		n(a, i, o < 4 ? o + 2 : o - 4),
		n(a, i, o),
		n(a, i, o > 2 ? o - 2 : o + 4)
	];
}
var i = 152587890625e-16;
function a([e, t, n]) {
	let r = Math.max(e, t, n), a = Math.min(e, t, n), o = r - a, s = (a + r) / 2;
	if (o === 0) return {
		h: 0,
		s: 0,
		l: s
	};
	let c = s < .5 ? o / Math.max(r + a, i) : o / Math.max(2 - r - a, i), l = r === e ? (t - n) / o : r === t ? 2 + (n - e) / o : 4 + (e - t) / o;
	return l /= 6, l < 0 ? l += 1 : l > 1 && --l, {
		h: l,
		s: c,
		l: s
	};
}
function o(e) {
	return e < .04045 ? e / 12.92 : ((e + .055) / 1.055) ** 2.4;
}
function s(e) {
	let n = t(e);
	return n < .0031308 ? n * 12.92 : 1.055 * n ** (1 / 2.4) - .055;
}
var c = [
	.9642,
	1,
	.8249
], l = [
	.4360747,
	.3850649,
	.1430804,
	.2225045,
	.7168786,
	.0606169,
	.0139322,
	.0971045,
	.7141733
];
function u(e) {
	let [t, n, r, i, a, o, s, c, l] = e, u = a * l - o * c, d = -(i * l - o * s), f = i * c - a * s, p = t * u + n * d + r * f;
	return [
		u / p,
		-(n * l - r * c) / p,
		(n * o - r * a) / p,
		d / p,
		(t * l - r * s) / p,
		-(t * o - r * i) / p,
		f / p,
		-(t * c - n * s) / p,
		(t * a - n * i) / p
	];
}
var d = u(l), f = 216 / 24389, p = 24389 / 27, m = Math.cbrt(f);
function h(e) {
	let n = (e) => e < 0 ? 0 : e > 100 ? 100 : e;
	return {
		hue: e.hue >= 0 && e.hue <= 1 ? e.hue : e.hue - Math.floor(e.hue),
		saturation: t(e.saturation),
		lightness: n(e.lightness),
		sourceMix: n(e.sourceMix),
		opacity: n(e.opacity)
	};
}
//#endregion
//#region src/params.ts
var g = "colorise", _ = "Colorise", v = `${g}.lab`, y = [
	"hue",
	"saturation",
	"lightness",
	"sourceMix",
	"opacity"
], b = (e) => `${v}.${e}`;
function x(e) {
	let t = {};
	for (let n of y) t[b(n)] = e[n];
	return t;
}
function S(t) {
	let n = { ...e };
	for (let e of y) {
		let r = t[b(e)];
		typeof r == "number" && Number.isFinite(r) && (n[e] = r);
	}
	return h(n);
}
var C = () => x(e), w = "snapColourField", T = {
	title: _,
	fields: [{
		key: w,
		label: "Snap typed and picked colours to the slider steps",
		hint: "On, a hex or an eyedropper pick sets whole Hue, Saturation and Lightness steps, so the sliders read exactly what renders and the hex may shift slightly. Off, the colour stays exactly as typed or picked.",
		type: "boolean",
		default: !1
	}],
	keywords: [
		"hex",
		"eyedropper",
		"snap",
		"colour field"
	]
}, E = null;
function ee(e) {
	E = e;
}
function D() {
	if (!E) throw Error("[colorise] api() called before activate()");
	return E;
}
function O(e, t, ...n) {
	return D().react.createElement(e, t, ...n);
}
//#endregion
//#region src/Panel.ts
var k = [
	{
		colour: [
			1,
			0,
			0
		],
		at: 0
	},
	{
		colour: [
			1,
			1,
			0
		],
		at: .166
	},
	{
		colour: [
			0,
			1,
			0
		],
		at: .322
	},
	{
		colour: [
			0,
			1,
			1
		],
		at: .498
	},
	{
		colour: [
			0,
			0,
			1
		],
		at: .664
	},
	{
		colour: [
			1,
			0,
			1
		],
		at: .83
	},
	{
		colour: [
			1,
			0,
			0
		],
		at: 1
	}
], A = [
	.2,
	.2,
	.2
];
function j(e, t, n) {
	let [i, a, o] = r(e / 360, t / 100, n / 100);
	return [
		s(i),
		s(a),
		s(o)
	];
}
function M(e, t) {
	let { h: n, s: r, l: i } = a([
		o(e[0]),
		o(e[1]),
		o(e[2])
	]);
	return {
		hue: r > 0 ? n * 360 : t,
		saturation: r * 100,
		lightness: i * 100
	};
}
var N = (e) => (t) => Math.min(e, Math.max(0, Math.round(t)));
function P(e) {
	let t = Math.round(e) || 0;
	return t >= 0 && t <= 360 ? t : t - 360 * Math.floor(t / 360);
}
var F = [
	"hue",
	"saturation",
	"lightness"
], I = (e, t) => F.filter((n) => e[n] !== t[n]), L = (e) => j(e.hue * 360, e.saturation * 100, e.lightness).map((e) => Math.round(Math.min(1, Math.max(0, e)) * 255)).join(",");
function R(e, t) {
	let n = I(e, t);
	return n.length === 1 ? n[0] : "colour";
}
var z = (e) => `Hue ${Math.round(e.hue * 360)}° · Saturation ${Math.round(e.saturation * 100)}% · Lightness ${Math.round(e.lightness)}%`, B = { paramBag: { [b("opacity")]: 0 } };
function V() {
	let { Slider: e } = D().components, { ColourField: t, Stack: n } = D().ui, r = D().develop.useParamScope(), i = D().react.useRef(null), [a, o] = D().react.useState(null);
	D().react.useLayoutEffect(() => {
		a && o(null);
	}, [a]);
	let s = S(r.getParams()), c = () => S(r.getParams()), l = (e) => r.setParams(x(e)), u = (e, t) => r.commit(`Colorise ${e}`, t === void 0 ? void 0 : { detail: t }), d = (t, n, r, i, a, o, s) => O(e, {
		key: t,
		label: t,
		value: Math.round(n),
		min: 0,
		max: r,
		step: 1,
		defaultValue: i,
		trackBackground: s,
		onChange: (e) => l(o(c(), a(e))),
		onCommit: () => u(t.toLowerCase())
	}), f = N(100), { gradients: p } = D().ui, m = d("Hue", s.hue * 360, 360, 0, P, (e, t) => ({
		...e,
		hue: t / 360
	}), p.stops(k)), h = a ?? s, g = O(t, {
		label: "Colour",
		hue: h.hue * 360,
		saturation: h.saturation * 100,
		lightness: h.lightness,
		toRgb: j,
		fromRgb: (e) => M(e, c().hue * 360),
		pick: B,
		title: "The tint; the eyedropper takes it from the photo",
		onChange: ({ hue: e, saturation: t, lightness: n }) => {
			let r = c(), a = D().settings.get(w, !1), s = {
				...r,
				hue: e / 360,
				...t === void 0 ? {} : { saturation: t / 100 },
				...n === void 0 ? {} : { lightness: n }
			}, u = a ? {
				...s,
				hue: P(s.hue * 360) / 360,
				saturation: f(s.saturation * 100) / 100,
				lightness: f(s.lightness)
			} : s;
			L(u) === L(r) && L(s) !== L(r) && o(s), I(r, u).length !== 0 && (i.current ??= r, l(u));
		},
		onCommit: () => {
			let e = i.current;
			if (i.current = null, !e) return;
			let t = c();
			u(R(e, t), I(e, t).length > 1 ? z(t) : void 0);
		}
	});
	return O(n, {
		gap: 2,
		style: r.maskId === null ? { padding: 12 } : void 0
	}, g, m, d("Saturation", s.saturation * 100, 100, 50, f, (e, t) => ({
		...e,
		saturation: t / 100
	}), p.saturation(s.hue * 360, {
		neutral: A,
		stops: 2
	})), d("Lightness", s.lightness, 100, 50, f, (e, t) => ({
		...e,
		lightness: t
	})), d("Source mix", s.sourceMix, 100, 50, f, (e, t) => ({
		...e,
		sourceMix: t
	})), d("Opacity", s.opacity, 100, 0, f, (e, t) => ({
		...e,
		opacity: t
	})));
}
//#endregion
//#region src/stage.ts
function H(e) {
	let t = e.toPrecision(10);
	return t.includes("e") ? e.toFixed(12) : t;
}
function U(e) {
	return `mat3(${[
		0,
		3,
		6,
		1,
		4,
		7,
		2,
		5,
		8
	].map((t) => H(e[t])).join(", ")})`;
}
var W = H(f), G = H(m), K = H(p), q = `vec3(${c.map(H).join(", ")})`, J = `
#if SL_PROCESS_VERSION >= 2
vec3 czDecode(vec3 y) {
  vec3 a = abs(y);
  return sign(y) * mix(a / 12.92, pow((a + 0.055) / 1.055, vec3(2.4)), step(0.04045, a));
}
vec3 czEncode(vec3 x) {
  vec3 a = abs(x);
  return sign(x) * mix(a * 12.92, 1.055 * pow(a, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, a));
}
#endif
float czF(float t) {
  return t > ${W} ? pow(t, 1.0 / 3.0) : (${K} * t + 16.0) / 116.0;
}
float czFInv(float f) {
  return f > ${G} ? f * f * f : (116.0 * f - 16.0) / ${K};
}
vec3 czLab(vec3 rgb) {
  const mat3 toXyz = ${U(l)};
  vec3 r = (toXyz * rgb) / ${q};
  vec3 f = vec3(czF(r.x), czF(r.y), czF(r.z));
  return vec3(116.0 * f.y - 16.0, 500.0 * (f.x - f.y), 200.0 * (f.y - f.z));
}
vec3 czRgb(vec3 lab) {
  const mat3 toRgb = ${U(d)};
  float fy = (lab.x + 16.0) / 116.0;
  float fx = lab.y / 500.0 + fy;
  float fz = fy - lab.z / 200.0;
  return toRgb * (vec3(czFInv(fx), czFInv(fy), czFInv(fz)) * ${q});
}
float czHue2Rgb(float m1, float m2, float angle) {
  if (angle < 1.0) return m1 + (m2 - m1) * angle;
  if (angle < 3.0) return m2;
  return angle < 4.0 ? m1 + (m2 - m1) * (4.0 - angle) : m1;
}
vec3 czHsl2Rgb(float h, float s, float l) {
  if (s <= 0.0) return vec3(l);
  float m2 = l < 0.5 ? l * (1.0 + s) : l + s - l * s;
  float m1 = 2.0 * l - m2;
  float angle = h * 6.0;
  return vec3(
    czHue2Rgb(m1, m2, angle < 4.0 ? angle + 2.0 : angle - 4.0),
    czHue2Rgb(m1, m2, angle),
    czHue2Rgb(m1, m2, angle > 2.0 ? angle - 2.0 : angle + 4.0));
}
`, Y = "\n{\n#if SL_PROCESS_VERSION >= 2\n  float amount = clamp(opacity, 0.0, 100.0);\n  if (amount > 0.0) {\n    vec3 lab = czLab(czDecode(c));\n    vec3 tint = czLab(czHsl2Rgb(hue - floor(hue), clamp(saturation, 0.0, 1.0), clamp(lightness, 0.0, 100.0) * 0.01));\n    float keep = clamp(sourceMix, 0.0, 100.0);\n    vec3 coloured = vec3(tint.x - keep * 0.5 + lab.x * keep * 0.01, tint.y, tint.z);\n    c = czEncode(czRgb(mix(lab, coloured, amount * 0.01)));\n  }\n#else\n  if (opacity > 0.0) {\n    vec3 lab = czLab(srgbToLinear(clamp(c, 0.0, 1.0)));\n    vec3 tint = czLab(czHsl2Rgb(hue, saturation, lightness * 0.01));\n    vec3 coloured = vec3(tint.x - sourceMix * 0.5 + lab.x * sourceMix * 0.01, tint.y, tint.z);\n    c = linearToSrgb(czRgb(mix(lab, coloured, opacity * 0.01)));\n  }\n#endif\n}\n", X = {
	hue: {
		min: 0,
		max: 1,
		step: .001
	},
	saturation: {
		min: 0,
		max: 1,
		step: .01
	},
	lightness: {
		min: 0,
		max: 100,
		step: 1
	},
	sourceMix: {
		min: 0,
		max: 100,
		step: 1
	},
	opacity: {
		min: 0,
		max: 100,
		step: 1
	}
}, Z = {
	hue: "hue",
	saturation: "saturation",
	lightness: "lightness",
	sourceMix: "source mix",
	opacity: "opacity"
}, Q = {
	hue: {
		scale: 360,
		unit: "°",
		decimals: 0
	},
	saturation: {
		scale: 100,
		unit: "%",
		decimals: 0
	},
	lightness: {
		unit: "%",
		decimals: 0
	},
	sourceMix: {
		unit: "%",
		decimals: 0
	},
	opacity: {
		unit: "%",
		decimals: 0
	}
}, te = y.map((t) => ({
	key: t,
	glslType: "float",
	default: e[t],
	range: X[t],
	label: Z[t],
	display: Q[t]
}));
function ne() {
	return {
		id: v,
		name: _,
		phase: "display-adjust",
		space: { encoding: "perceptual" },
		glsl: Y,
		helpers: J,
		uniforms: te,
		dormantWhen: { opacity: 0 },
		presetScope: "global",
		mask: { maskable: !0 },
		after: [
			"colour-correction.lab",
			"saturation-curve.lab",
			"colour-zones.lab"
		]
	};
}
//#endregion
//#region src/index.ts
var re = `${g}.panel`, $ = null;
function ie() {
	let e = D().stores.useDevelopStore.getState();
	e.setDynParams(C()), e.commitEdit("Colorise reset", { detail: "All settings" });
}
function ae(e) {
	ee(e), $ = e, e.registerProcessingStage(ne()), e.registerPanel({
		id: re,
		title: _,
		component: V,
		defaultDock: {
			module: "develop",
			direction: "right",
			order: 7,
			width: 268
		},
		modules: ["develop"],
		onReset: ie,
		mask: {
			component: V,
			owns: y.map(b)
		}
	}), e.registerSettings(T);
}
function oe() {
	let e = $;
	if (e) {
		$ = null;
		try {
			e.unregisterProcessingStage(v);
		} catch (e) {
			console.warn("[colorise] deactivate failed:", e);
		}
	}
}
//#endregion
export { ae as activate, oe as deactivate };

//# sourceMappingURL=index.js.map