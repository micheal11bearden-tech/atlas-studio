export type EasingType =
	| "linear"
	| "quadratic_in"
	| "quadratic_out"
	| "quadratic_in_out"
	| "cubic_in"
	| "cubic_out"
	| "cubic_in_out"
	| "quartic_in"
	| "quartic_out"
	| "quartic_in_out"
	| "quintic_in"
	| "quintic_out"
	| "quintic_in_out"
	| "sinusoidal_in"
	| "sinusoidal_out"
	| "sinusoidal_in_out"
	| "exponential_in"
	| "exponential_out"
	| "exponential_in_out"
	| "circular_in"
	| "circular_out"
	| "circular_in_out"
	| "elastic_in"
	| "elastic_out"
	| "elastic_in_out"
	| "back_in"
	| "back_out"
	| "back_in_out"
	| "bounce_in"
	| "bounce_out"
	| "bounce_in_out";

export type EasingCategory = "smooth" | "sharp" | "playful";

export interface EasingMeta {
	type: EasingType;
	label: string;
	category: EasingCategory;
	expr: string;
}

// Expressions sourced from xfade-easing (github.com/scriptituk/xfade-easing).
// In FFmpeg custom expression mode, P goes from 1→0 during the transition.
// Each expression stores curved progress in st(0,...) for transitions to read via ld(0).

export const EASING_CATALOG: EasingMeta[] = [
	// Smooth
	{ type: "linear", label: "Linear", category: "smooth", expr: "st(0,P)" },

	{ type: "sinusoidal_in", label: "Sine In", category: "smooth", expr: "st(0,sin(P*PI/2))" },
	{ type: "sinusoidal_out", label: "Sine Out", category: "smooth", expr: "st(0,1-cos(P*PI/2))" },
	{ type: "sinusoidal_in_out", label: "Sine In-Out", category: "smooth", expr: "st(0,(1-cos(P*PI))/2)" },

	{ type: "quadratic_in", label: "Quad In", category: "smooth", expr: "st(0,(2-P)*P)" },
	{ type: "quadratic_out", label: "Quad Out", category: "smooth", expr: "st(0,P*P)" },
	{ type: "quadratic_in_out", label: "Quad In-Out", category: "smooth", expr: "st(0,if(lt(P,0.5),P*P*2,(2-P)*P*2-1))" },

	{ type: "cubic_in", label: "Cubic In", category: "smooth", expr: "st(0,1-(1-P)^3)" },
	{ type: "cubic_out", label: "Cubic Out", category: "smooth", expr: "st(0,P^3)" },
	{ type: "cubic_in_out", label: "Cubic In-Out", category: "smooth", expr: "st(0,if(lt(P,0.5),4*P^3,1-4*(1-P)^3))" },

	// Sharp
	{ type: "quartic_in", label: "Quart In", category: "sharp", expr: "st(0,1-(1-P)^4)" },
	{ type: "quartic_out", label: "Quart Out", category: "sharp", expr: "st(0,P^4)" },
	{ type: "quartic_in_out", label: "Quart In-Out", category: "sharp", expr: "st(0,if(lt(P,0.5),8*P^4,1-8*(1-P)^4))" },

	{ type: "quintic_in", label: "Quint In", category: "sharp", expr: "st(0,1-(1-P)^5)" },
	{ type: "quintic_out", label: "Quint Out", category: "sharp", expr: "st(0,P^5)" },
	{ type: "quintic_in_out", label: "Quint In-Out", category: "sharp", expr: "st(0,if(lt(P,0.5),16*P^5,1-16*(1-P)^5))" },

	{ type: "exponential_in", label: "Expo In", category: "sharp", expr: "st(0,if(gte(P,1),1,1-2^(-10*P)))" },
	{ type: "exponential_out", label: "Expo Out", category: "sharp", expr: "st(0,if(lte(P,0),0,2^(10*P-10)))" },
	{ type: "exponential_in_out", label: "Expo In-Out", category: "sharp", expr: "st(0,if(lt(P,0.5),if(lte(P,0),0,2^(20*P-11)),if(gte(P,1),1,1-2^(9-20*P))))" },

	{ type: "circular_in", label: "Circ In", category: "sharp", expr: "st(0,sqrt((2-P)*P))" },
	{ type: "circular_out", label: "Circ Out", category: "sharp", expr: "st(0,1-sqrt(1-P*P))" },
	{ type: "circular_in_out", label: "Circ In-Out", category: "sharp", expr: "st(0,if(lt(P,0.5),1-sqrt(1-P*P*4),1+sqrt((2-P)*P*4-3))/2)" },

	// Playful
	{ type: "back_in", label: "Back In", category: "playful", expr: "st(0,1-(1-P)^2*(1-P*2.70158));st(0,clip(ld(0),0,1))" },
	{ type: "back_out", label: "Back Out", category: "playful", expr: "st(0,(P*2.70158-1.70158)*P*P);st(0,clip(ld(0),0,1))" },
	{ type: "back_in_out", label: "Back In-Out", category: "playful", expr: "st(0,if(lt(P,0.5),(P*7.18982-2.59491)*P*P*2,(P*7.18982-4.59491)*(1-P)^2*2+1));st(0,clip(ld(0),0,1))" },

	{ type: "elastic_in", label: "Elastic In", category: "playful", expr: "st(0,1-cos(P*20.944)/2^(10*P));st(0,clip(ld(0),0,1))" },
	{ type: "elastic_out", label: "Elastic Out", category: "playful", expr: "st(0,cos((1-P)*20.944)/2^(10*(1-P)));st(0,clip(ld(0),0,1))" },
	{ type: "elastic_in_out", label: "Elastic In-Out", category: "playful", expr: "st(0,st(1,cos(st(2,P*2-1)*13.9626)/2);st(2,2^(10*ld(2)));if(lt(P,0.5),ld(1)*ld(2),1-ld(1)/ld(2)));st(0,clip(ld(0),0,1))" },

	{ type: "bounce_in", label: "Bounce In", category: "playful", expr: "st(0,if(lt(P,0.363636),7.5625*P*P,if(lt(P,0.727273),7.5625*(P-0.545455)^2+0.75,if(lt(P,0.909091),7.5625*(P-0.818182)^2+0.9375,7.5625*(P-0.954545)^2+0.984375))))" },
	{ type: "bounce_out", label: "Bounce Out", category: "playful", expr: "st(0,st(0,1-P);1-(if(lt(ld(0),0.363636),7.5625*ld(0)*ld(0),if(lt(ld(0),0.727273),7.5625*(ld(0)-0.545455)^2+0.75,if(lt(ld(0),0.909091),7.5625*(ld(0)-0.818182)^2+0.9375,7.5625*(ld(0)-0.954545)^2+0.984375)))))" },
	{ type: "bounce_in_out", label: "Bounce In-Out", category: "playful", expr: "st(0,st(1,st(0,st(2,lt(P,0.5)*2-1)*(1-2*P));if(lt(ld(0),0.363636),7.5625*ld(0)*ld(0),if(lt(ld(0),0.727273),7.5625*(ld(0)-0.545455)^2+0.75,if(lt(ld(0),0.909091),7.5625*(ld(0)-0.818182)^2+0.9375,7.5625*(ld(0)-0.954545)^2+0.984375))));(1-ld(2)*ld(1))/2)" },
];

export const EASING_BY_TYPE: Map<EasingType, EasingMeta> = new Map(
	EASING_CATALOG.map((e) => [e.type, e]),
);

export const EASING_CATEGORY_LABELS: Record<EasingCategory, string> = {
	smooth: "Smooth",
	sharp: "Sharp",
	playful: "Playful",
};

export const ALL_EASING_CATEGORIES: EasingCategory[] = ["smooth", "sharp", "playful"];
