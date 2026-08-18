// ---------- Easing Functions ----------
// Each function takes t in [0,1] and returns the eased value in [0,1]
// (some functions like easeOutBack/easeOutElastic may overshoot slightly)

type EasingFn = (t: number) => number;

// ---- Linear ----

const linear: EasingFn = (t) => t;

// ---- Quadratic ----

const easeInQuad: EasingFn = (t) => t * t;
const easeOutQuad: EasingFn = (t) => t * (2 - t);
const easeInOutQuad: EasingFn = (t) =>
	t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

// ---- Cubic ----

const easeInCubic: EasingFn = (t) => t * t * t;
const easeOutCubic: EasingFn = (t) => {
	const u = t - 1;
	return u * u * u + 1;
};
const easeInOutCubic: EasingFn = (t) =>
	t < 0.5 ? 4 * t * t * t : 1 + (t - 1) * (2 * t - 2) * (2 * t - 2);

// ---- Quartic ----

const easeInQuart: EasingFn = (t) => t * t * t * t;
const easeOutQuart: EasingFn = (t) => {
	const u = t - 1;
	return 1 - u * u * u * u;
};
const easeInOutQuart: EasingFn = (t) => {
	const u = t - 1;
	return t < 0.5 ? 8 * t * t * t * t : 1 - 8 * u * u * u * u;
};

// ---- Back (overshoot) ----

const BACK_S = 1.70158;

const easeInBack: EasingFn = (t) =>
	t * t * ((BACK_S + 1) * t - BACK_S);
const easeOutBack: EasingFn = (t) => {
	const u = t - 1;
	return u * u * ((BACK_S + 1) * u + BACK_S) + 1;
};
const easeInOutBack: EasingFn = (t) => {
	const s = BACK_S * 1.525;
	if (t < 0.5) {
		return (2 * t) * (2 * t) * ((s + 1) * 2 * t - s) / 2;
	}
	const u = 2 * t - 2;
	return (u * u * ((s + 1) * u + s) + 2) / 2;
};

// ---- Elastic ----

const easeInElastic: EasingFn = (t) => {
	if (t === 0 || t === 1) return t;
	return -Math.pow(2, 10 * (t - 1)) * Math.sin((t - 1.1) * 5 * Math.PI);
};
const easeOutElastic: EasingFn = (t) => {
	if (t === 0 || t === 1) return t;
	return Math.pow(2, -10 * t) * Math.sin((t - 0.1) * 5 * Math.PI) + 1;
};

// ---- Bounce ----

const easeOutBounce: EasingFn = (t) => {
	const n1 = 7.5625;
	const d1 = 2.75;
	if (t < 1 / d1) {
		return n1 * t * t;
	} else if (t < 2 / d1) {
		const u = t - 1.5 / d1;
		return n1 * u * u + 0.75;
	} else if (t < 2.5 / d1) {
		const u = t - 2.25 / d1;
		return n1 * u * u + 0.9375;
	} else {
		const u = t - 2.625 / d1;
		return n1 * u * u + 0.984375;
	}
};
const easeInBounce: EasingFn = (t) => 1 - easeOutBounce(1 - t);

// ---------- Lookup Map ----------

const EASING_MAP: Record<string, EasingFn> = {
	linear,
	easeInQuad,
	easeOutQuad,
	easeInOutQuad,
	easeInCubic,
	easeOutCubic,
	easeInOutCubic,
	easeInQuart,
	easeOutQuart,
	easeInOutQuart,
	easeInBack,
	easeOutBack,
	easeInOutBack,
	easeInElastic,
	easeOutElastic,
	easeInBounce,
	easeOutBounce,
};

/**
 * Returns the easing function for the given name.
 * Falls back to linear if the name is unrecognized or undefined.
 */
export function getEasingFunction(name: string | undefined): EasingFn {
	if (!name) return linear;
	return EASING_MAP[name] ?? linear;
}
