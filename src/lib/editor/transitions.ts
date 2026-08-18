import type { TransitionType } from "../encoding/types";

export type TransitionCategory =
	| "cuts_fades"
	| "push_slide"
	| "zoom_scale"
	| "blur_motion"
	| "wipes"
	| "shape"
	| "stylized";

export interface TransitionMeta {
	type: TransitionType;
	label: string;
	category: TransitionCategory;
	xfadeName: string;
}

export const TRANSITION_CATALOG: TransitionMeta[] = [
	// Cuts & Fades
	{ type: "crossfade", label: "Crossfade", category: "cuts_fades", xfadeName: "fade" },
	{ type: "dissolve", label: "Dissolve", category: "cuts_fades", xfadeName: "dissolve" },
	{ type: "fade_black", label: "Fade Black", category: "cuts_fades", xfadeName: "fadeblack" },
	{ type: "fade_white", label: "Fade White", category: "cuts_fades", xfadeName: "fadewhite" },
	{ type: "fade_fast", label: "Fast Fade", category: "cuts_fades", xfadeName: "fadefast" },
	{ type: "fade_slow", label: "Slow Fade", category: "cuts_fades", xfadeName: "fadeslow" },
	{ type: "fade_grays", label: "Desaturate", category: "cuts_fades", xfadeName: "fadegrays" },

	// Push & Slide
	{ type: "slide_left", label: "Slide Left", category: "push_slide", xfadeName: "slideleft" },
	{ type: "slide_right", label: "Slide Right", category: "push_slide", xfadeName: "slideright" },
	{ type: "slide_up", label: "Slide Up", category: "push_slide", xfadeName: "slideup" },
	{ type: "slide_down", label: "Slide Down", category: "push_slide", xfadeName: "slidedown" },
	{ type: "cover_left", label: "Cover Left", category: "push_slide", xfadeName: "coverleft" },
	{ type: "cover_right", label: "Cover Right", category: "push_slide", xfadeName: "coverright" },
	{ type: "cover_up", label: "Cover Up", category: "push_slide", xfadeName: "coverup" },
	{ type: "cover_down", label: "Cover Down", category: "push_slide", xfadeName: "coverdown" },
	{ type: "reveal_left", label: "Reveal Left", category: "push_slide", xfadeName: "revealleft" },
	{ type: "reveal_right", label: "Reveal Right", category: "push_slide", xfadeName: "revealright" },
	{ type: "reveal_up", label: "Reveal Up", category: "push_slide", xfadeName: "revealup" },
	{ type: "reveal_down", label: "Reveal Down", category: "push_slide", xfadeName: "revealdown" },

	// Zoom & Scale
	{ type: "zoom_in", label: "Zoom In", category: "zoom_scale", xfadeName: "zoomin" },
	{ type: "squeeze_h", label: "Squeeze H", category: "zoom_scale", xfadeName: "squeezeh" },
	{ type: "squeeze_v", label: "Squeeze V", category: "zoom_scale", xfadeName: "squeezev" },

	// Blur & Motion
	{ type: "hblur", label: "H-Blur", category: "blur_motion", xfadeName: "hblur" },
	{ type: "smooth_left", label: "Smooth Left", category: "blur_motion", xfadeName: "smoothleft" },
	{ type: "smooth_right", label: "Smooth Right", category: "blur_motion", xfadeName: "smoothright" },
	{ type: "smooth_up", label: "Smooth Up", category: "blur_motion", xfadeName: "smoothup" },
	{ type: "smooth_down", label: "Smooth Down", category: "blur_motion", xfadeName: "smoothdown" },
	{ type: "hl_wind", label: "Wind Left", category: "blur_motion", xfadeName: "hlwind" },
	{ type: "hr_wind", label: "Wind Right", category: "blur_motion", xfadeName: "hrwind" },
	{ type: "vu_wind", label: "Wind Up", category: "blur_motion", xfadeName: "vuwind" },
	{ type: "vd_wind", label: "Wind Down", category: "blur_motion", xfadeName: "vdwind" },

	// Wipes
	{ type: "wipe_left", label: "Wipe Left", category: "wipes", xfadeName: "wipeleft" },
	{ type: "wipe_right", label: "Wipe Right", category: "wipes", xfadeName: "wiperight" },
	{ type: "wipe_up", label: "Wipe Up", category: "wipes", xfadeName: "wipeup" },
	{ type: "wipe_down", label: "Wipe Down", category: "wipes", xfadeName: "wipedown" },
	{ type: "wipe_tl", label: "Wipe TL", category: "wipes", xfadeName: "wipetl" },
	{ type: "wipe_tr", label: "Wipe TR", category: "wipes", xfadeName: "wipetr" },
	{ type: "wipe_bl", label: "Wipe BL", category: "wipes", xfadeName: "wipebl" },
	{ type: "wipe_br", label: "Wipe BR", category: "wipes", xfadeName: "wipebr" },
	{ type: "diag_tl", label: "Diagonal TL", category: "wipes", xfadeName: "diagtl" },
	{ type: "diag_tr", label: "Diagonal TR", category: "wipes", xfadeName: "diagtr" },
	{ type: "diag_bl", label: "Diagonal BL", category: "wipes", xfadeName: "diagbl" },
	{ type: "diag_br", label: "Diagonal BR", category: "wipes", xfadeName: "diagbr" },

	// Shape
	{ type: "circle_crop", label: "Circle Crop", category: "shape", xfadeName: "circlecrop" },
	{ type: "circle_open", label: "Circle Open", category: "shape", xfadeName: "circleopen" },
	{ type: "circle_close", label: "Circle Close", category: "shape", xfadeName: "circleclose" },
	{ type: "rect_crop", label: "Rect Crop", category: "shape", xfadeName: "rectcrop" },
	{ type: "radial", label: "Radial", category: "shape", xfadeName: "radial" },

	// Stylized
	{ type: "pixelize", label: "Pixelize", category: "stylized", xfadeName: "pixelize" },
	{ type: "h_slice", label: "H-Slice", category: "stylized", xfadeName: "vdslice" },
	{ type: "v_slice", label: "V-Slice", category: "stylized", xfadeName: "hlslice" },
	{ type: "hr_slice", label: "HR-Slice", category: "stylized", xfadeName: "hrslice" },
	{ type: "vu_slice", label: "VU-Slice", category: "stylized", xfadeName: "vuslice" },
	{ type: "vert_open", label: "Vert Open", category: "stylized", xfadeName: "vertopen" },
	{ type: "vert_close", label: "Vert Close", category: "stylized", xfadeName: "vertclose" },
	{ type: "horz_open", label: "Horz Open", category: "stylized", xfadeName: "horzopen" },
	{ type: "horz_close", label: "Horz Close", category: "stylized", xfadeName: "horzclose" },
	{ type: "distance", label: "Distance", category: "stylized", xfadeName: "distance" },
];

export const TRANSITION_BY_TYPE: Map<TransitionType, TransitionMeta> = new Map(
	TRANSITION_CATALOG.map((t) => [t.type, t]),
);

export const XFADE_MAP: Record<string, string> = Object.fromEntries(
	TRANSITION_CATALOG.map((t) => [t.type, t.xfadeName]),
);

export const CATEGORY_LABELS: Record<TransitionCategory, string> = {
	cuts_fades: "Cuts & Fades",
	push_slide: "Push & Slide",
	zoom_scale: "Zoom & Scale",
	blur_motion: "Blur & Motion",
	wipes: "Wipes",
	shape: "Shape",
	stylized: "Stylized",
};

export function getTransitionsByCategory(category: TransitionCategory): TransitionMeta[] {
	return TRANSITION_CATALOG.filter((t) => t.category === category);
}

export const ALL_CATEGORIES: TransitionCategory[] = [
	"cuts_fades",
	"push_slide",
	"zoom_scale",
	"blur_motion",
	"wipes",
	"shape",
	"stylized",
];
