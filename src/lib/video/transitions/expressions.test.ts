import { describe, it, expect } from "vitest";
import { compileExpression, evaluateExpression, tryCompile } from "./expressions";
import type { ExpressionContext } from "./expressions";

const CTX: ExpressionContext = {
	time: 0.5,
	progress: 0.5,
	frame: 30,
	index: 0,
	value: 100,
	duration: 1,
};

describe("compileExpression", () => {
	it("parses a simple number", () => {
		const compiled = compileExpression("42");
		expect(evaluateExpression(compiled, CTX)).toBe(42);
	});

	it("parses basic arithmetic", () => {
		expect(evaluateExpression(compileExpression("2 + 3"), CTX)).toBe(5);
		expect(evaluateExpression(compileExpression("10 - 4"), CTX)).toBe(6);
		expect(evaluateExpression(compileExpression("3 * 4"), CTX)).toBe(12);
		expect(evaluateExpression(compileExpression("10 / 2"), CTX)).toBe(5);
	});

	it("respects operator precedence", () => {
		expect(evaluateExpression(compileExpression("2 + 3 * 4"), CTX)).toBe(14);
		expect(evaluateExpression(compileExpression("(2 + 3) * 4"), CTX)).toBe(20);
	});

	it("handles power operator", () => {
		expect(evaluateExpression(compileExpression("2 ^ 3"), CTX)).toBe(8);
	});

	it("handles unary negation", () => {
		expect(evaluateExpression(compileExpression("-5"), CTX)).toBe(-5);
		expect(evaluateExpression(compileExpression("-(2 + 3)"), CTX)).toBe(-5);
	});

	it("resolves context variables", () => {
		expect(evaluateExpression(compileExpression("time"), CTX)).toBe(0.5);
		expect(evaluateExpression(compileExpression("progress"), CTX)).toBe(0.5);
		expect(evaluateExpression(compileExpression("frame"), CTX)).toBe(30);
		expect(evaluateExpression(compileExpression("value"), CTX)).toBe(100);
	});

	it("evaluates built-in functions", () => {
		expect(evaluateExpression(compileExpression("sin(0)"), CTX)).toBe(0);
		expect(evaluateExpression(compileExpression("cos(0)"), CTX)).toBe(1);
		expect(evaluateExpression(compileExpression("abs(-5)"), CTX)).toBe(5);
		expect(evaluateExpression(compileExpression("floor(2.7)"), CTX)).toBe(2);
		expect(evaluateExpression(compileExpression("ceil(2.3)"), CTX)).toBe(3);
	});

	it("evaluates clamp", () => {
		expect(evaluateExpression(compileExpression("clamp(5, 0, 3)"), CTX)).toBe(3);
		expect(evaluateExpression(compileExpression("clamp(-1, 0, 3)"), CTX)).toBe(0);
		expect(evaluateExpression(compileExpression("clamp(2, 0, 3)"), CTX)).toBe(2);
	});

	it("evaluates lerp", () => {
		expect(evaluateExpression(compileExpression("lerp(0, 100, 0.5)"), CTX)).toBe(50);
		expect(evaluateExpression(compileExpression("lerp(10, 20, 0)"), CTX)).toBe(10);
	});

	it("evaluates ternary operator", () => {
		expect(evaluateExpression(compileExpression("progress > 0.5 ? 100 : 0"), CTX)).toBe(0);
		const lateCtx = { ...CTX, progress: 0.8 };
		expect(evaluateExpression(compileExpression("progress > 0.5 ? 100 : 0"), lateCtx)).toBe(100);
	});

	it("handles comparison operators", () => {
		expect(evaluateExpression(compileExpression("3 > 2"), CTX)).toBe(1);
		expect(evaluateExpression(compileExpression("3 < 2"), CTX)).toBe(0);
		expect(evaluateExpression(compileExpression("3 == 3"), CTX)).toBe(1);
		expect(evaluateExpression(compileExpression("3 != 3"), CTX)).toBe(0);
	});

	it("handles constants", () => {
		expect(evaluateExpression(compileExpression("PI"), CTX)).toBeCloseTo(Math.PI, 5);
	});

	it("handles complex expressions", () => {
		const expr = compileExpression("sin(time * PI * 2) * 100");
		const result = evaluateExpression(expr, CTX);
		expect(result).toBeCloseTo(Math.sin(0.5 * Math.PI * 2) * 100, 5);
	});

	it("handles noise function", () => {
		const expr = compileExpression("noise(time * 10, 42)");
		const result = evaluateExpression(expr, CTX);
		expect(result).toBeGreaterThanOrEqual(0);
		expect(result).toBeLessThanOrEqual(1);
	});

	it("divides by zero returns 0", () => {
		expect(evaluateExpression(compileExpression("5 / 0"), CTX)).toBe(0);
	});
});

describe("tryCompile", () => {
	it("returns ok for valid expressions", () => {
		const result = tryCompile("sin(time) * 100");
		expect(result.ok).toBe(true);
	});

	it("returns error for invalid expressions", () => {
		const result = tryCompile("sin(");
		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.error).toBeTruthy();
	});
});
