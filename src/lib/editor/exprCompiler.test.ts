import { describe, it, expect } from "vitest";
import { compileExpr, type ShaderCtx } from "./exprCompiler";

function ctx(overrides: Partial<ShaderCtx> = {}): ShaderCtx {
	return {
		A: 200, B: 50, P: 0.5,
		X: 120, Y: 67, W: 240, H: 135,
		C: 0,
		r: new Float64Array(16),
		sA: (ch, x, y) => 200,
		sB: (ch, x, y) => 50,
		...overrides,
	};
}

describe("exprCompiler", () => {
	it("evaluates a simple crossfade (P=1 → full A)", () => {
		const shader = compileExpr("st(0,P);A*ld(0)+B*(1-ld(0))");
		const result = shader(ctx({ P: 1 }));
		expect(result).toBeCloseTo(200);
	});

	it("evaluates a simple crossfade (P=0 → full B)", () => {
		const shader = compileExpr("st(0,P);A*ld(0)+B*(1-ld(0))");
		const result = shader(ctx({ P: 0 }));
		expect(result).toBeCloseTo(50);
	});

	it("evaluates a crossfade (P=0.5 → midpoint)", () => {
		const shader = compileExpr("st(0,P);A*ld(0)+B*(1-ld(0))");
		const result = shader(ctx({ P: 0.5 }));
		expect(result).toBeCloseTo(125);
	});

	it("evaluates wipeleft (pixel left of boundary → B)", () => {
		const shader = compileExpr("st(0,P);if(gt(X,W*ld(0)),B,A)");
		// P=0.5, W=240, boundary at X=120. X=50 < 120 → A
		const result = shader(ctx({ X: 50, P: 0.5 }));
		expect(result).toBe(200);
	});

	it("evaluates wipeleft (pixel right of boundary → A)", () => {
		const shader = compileExpr("st(0,P);if(gt(X,W*ld(0)),B,A)");
		// P=0.5, W=240, boundary at X=120. X=200 > 120 → B
		const result = shader(ctx({ X: 200, P: 0.5 }));
		expect(result).toBe(50);
	});

	it("handles power operator", () => {
		const shader = compileExpr("st(0,P^3)");
		const c = ctx({ P: 0.5 });
		shader(c);
		expect(c.r[0]).toBeCloseTo(0.125);
	});

	it("handles sinusoidal easing", () => {
		const shader = compileExpr("st(0,sin(P*PI/2));A*ld(0)+B*(1-ld(0))");
		const result = shader(ctx({ P: 1 }));
		expect(result).toBeCloseTo(200);
	});

	it("handles smoothstep pattern (clip + smoothstep)", () => {
		const shader = compileExpr("st(1,clip(0.5,0,1));st(1,ld(1)*ld(1)*(3-2*ld(1)));ld(1)");
		const result = shader(ctx());
		expect(result).toBeCloseTo(0.5);
	});

	it("handles nested st/ld", () => {
		const shader = compileExpr("st(0,1);st(1,ld(0)+2);ld(1)");
		const result = shader(ctx());
		expect(result).toBeCloseTo(3);
	});

	it("handles between function", () => {
		const shader = compileExpr("between(5,0,10)");
		expect(shader(ctx())).toBe(1);
		const shader2 = compileExpr("between(15,0,10)");
		expect(shader2(ctx())).toBe(0);
	});

	it("handles mod function", () => {
		const shader = compileExpr("mod(7,3)");
		expect(shader(ctx())).toBeCloseTo(1);
	});

	it("handles unary minus", () => {
		const shader = compileExpr("st(0,-1);ld(0)");
		expect(shader(ctx())).toBe(-1);
	});

	it("handles texture sampling functions", () => {
		const shader = compileExpr("a0(X,Y)+b0(X,Y)");
		const result = shader(ctx());
		expect(result).toBe(250);
	});

	it("handles PLANE variable for alpha channel", () => {
		const shader = compileExpr("ifnot(3-PLANE,255)");
		expect(shader(ctx({ C: 0 }))).toBe(0);
		expect(shader(ctx({ C: 3 }))).toBe(255);
	});

	it("handles semicolons inside function args", () => {
		const shader = compileExpr("st(0,st(1,2);st(2,3);ld(1)+ld(2));ld(0)");
		expect(shader(ctx())).toBe(5);
	});

	it("evaluates the full fadeblack expression without error", () => {
		const expr = "st(0,P);st(1,ifnot(3-PLANE,255));st(2,st(2,clip((ld(0)-0.8)/0.2,0,1))*ld(2)*(3-2*ld(2)));st(2,A*ld(2)+ld(1)*(1-ld(2)));st(3,st(3,clip((ld(0)-0.2)/0.8,0,1))*ld(3)*(3-2*ld(3)));st(3,ld(1)*ld(3)+B*(1-ld(3)));ld(2)*ld(0)+ld(3)*(1-ld(0))";
		const shader = compileExpr(expr);
		const result = shader(ctx({ P: 1 }));
		expect(result).toBeGreaterThanOrEqual(0);
		expect(result).toBeLessThanOrEqual(255);
	});
});
