type Token = { type: "num" | "id" | "op" | "lp" | "rp" | "comma" | "semi"; value: string };

function tokenize(src: string): Token[] {
	const tokens: Token[] = [];
	let i = 0;
	while (i < src.length) {
		const ch = src[i];
		if (" \t\n\r".includes(ch)) { i++; continue; }
		if (ch === "(") { tokens.push({ type: "lp", value: ch }); i++; continue; }
		if (ch === ")") { tokens.push({ type: "rp", value: ch }); i++; continue; }
		if (ch === ",") { tokens.push({ type: "comma", value: ch }); i++; continue; }
		if (ch === ";") { tokens.push({ type: "semi", value: ch }); i++; continue; }
		if ("+-*/^".includes(ch)) { tokens.push({ type: "op", value: ch }); i++; continue; }
		if ((ch >= "0" && ch <= "9") || ch === ".") {
			let n = "";
			while (i < src.length && ((src[i] >= "0" && src[i] <= "9") || src[i] === ".")) n += src[i++];
			tokens.push({ type: "num", value: n });
			continue;
		}
		if (/[a-zA-Z_]/.test(ch)) {
			let id = "";
			while (i < src.length && /[a-zA-Z0-9_]/.test(src[i])) id += src[i++];
			tokens.push({ type: "id", value: id });
			continue;
		}
		i++;
	}
	return tokens;
}

type ASTNode =
	| { type: "num"; value: number }
	| { type: "var"; name: string }
	| { type: "bin"; op: string; l: ASTNode; r: ASTNode }
	| { type: "un"; op: string; e: ASTNode }
	| { type: "call"; name: string; args: ASTNode[] }
	| { type: "seq"; exprs: ASTNode[] };

class Parser {
	private tokens: Token[];
	private pos = 0;
	constructor(tokens: Token[]) { this.tokens = tokens; }
	private peek() { return this.tokens[this.pos]; }
	private next() { return this.tokens[this.pos++]; }

	exprList(): ASTNode {
		const exprs: ASTNode[] = [this.expr()];
		while (this.peek()?.type === "semi") { this.next(); exprs.push(this.expr()); }
		return exprs.length === 1 ? exprs[0] : { type: "seq", exprs };
	}

	expr(): ASTNode { return this.additive(); }

	additive(): ASTNode {
		let left = this.multiplicative();
		while (this.peek()?.type === "op" && (this.peek()!.value === "+" || this.peek()!.value === "-")) {
			const op = this.next().value;
			left = { type: "bin", op, l: left, r: this.multiplicative() };
		}
		return left;
	}

	multiplicative(): ASTNode {
		let left = this.power();
		while (this.peek()?.type === "op" && (this.peek()!.value === "*" || this.peek()!.value === "/")) {
			const op = this.next().value;
			left = { type: "bin", op, l: left, r: this.power() };
		}
		return left;
	}

	power(): ASTNode {
		const base = this.unary();
		if (this.peek()?.type === "op" && this.peek()!.value === "^") {
			this.next();
			return { type: "bin", op: "**", l: base, r: this.power() };
		}
		return base;
	}

	unary(): ASTNode {
		if (this.peek()?.type === "op" && this.peek()!.value === "-") {
			this.next();
			return { type: "un", op: "-", e: this.unary() };
		}
		return this.primary();
	}

	primary(): ASTNode {
		const t = this.peek();
		if (!t) throw new Error("Unexpected end of expression");

		if (t.type === "num") { this.next(); return { type: "num", value: parseFloat(t.value) }; }

		if (t.type === "id") {
			this.next();
			if (this.peek()?.type === "lp") {
				this.next();
				const args: ASTNode[] = [];
				if (this.peek()?.type !== "rp") {
					args.push(this.exprList());
					while (this.peek()?.type === "comma") { this.next(); args.push(this.exprList()); }
				}
				if (this.peek()?.type === "rp") this.next();
				return { type: "call", name: t.value, args };
			}
			return { type: "var", name: t.value };
		}

		if (t.type === "lp") {
			this.next();
			const e = this.exprList();
			if (this.peek()?.type === "rp") this.next();
			return e;
		}

		throw new Error(`Unexpected token: ${t.type} "${t.value}"`);
	}
}

export interface ShaderCtx {
	A: number;
	B: number;
	P: number;
	X: number;
	Y: number;
	W: number;
	H: number;
	C: number;
	r: Float64Array;
	sA: (ch: number, x: number, y: number) => number;
	sB: (ch: number, x: number, y: number) => number;
}

function evaluate(n: ASTNode, ctx: ShaderCtx): number {
	switch (n.type) {
		case "num": return n.value;
		case "var": {
			switch (n.name) {
				case "A": return ctx.A;
				case "B": return ctx.B;
				case "P": return ctx.P;
				case "X": return ctx.X;
				case "Y": return ctx.Y;
				case "W": return ctx.W;
				case "H": return ctx.H;
				case "PLANE": return ctx.C;
				case "PI": return Math.PI;
				default: return 0;
			}
		}
		case "bin": {
			const l = evaluate(n.l, ctx);
			const r = evaluate(n.r, ctx);
			switch (n.op) {
				case "+": return l + r;
				case "-": return l - r;
				case "*": return l * r;
				case "/": return r !== 0 ? l / r : 0;
				case "**": return l ** r;
				default: return 0;
			}
		}
		case "un": return -evaluate(n.e, ctx);
		case "seq": {
			let result = 0;
			for (const e of n.exprs) result = evaluate(e, ctx);
			return result;
		}
		case "call": {
			switch (n.name) {
				case "st": {
					const idx = evaluate(n.args[0], ctx);
					const val = evaluate(n.args[1], ctx);
					ctx.r[idx] = val;
					return val;
				}
				case "ld": return ctx.r[evaluate(n.args[0], ctx)];
				case "if": {
					const cond = evaluate(n.args[0], ctx);
					return cond ? evaluate(n.args[1], ctx) : evaluate(n.args[2], ctx);
				}
				case "ifnot": {
					const cond = evaluate(n.args[0], ctx);
					return !cond ? evaluate(n.args[1], ctx) : (n.args[2] ? evaluate(n.args[2], ctx) : 0);
				}
				case "gt": return evaluate(n.args[0], ctx) > evaluate(n.args[1], ctx) ? 1 : 0;
				case "lt": return evaluate(n.args[0], ctx) < evaluate(n.args[1], ctx) ? 1 : 0;
				case "gte": return evaluate(n.args[0], ctx) >= evaluate(n.args[1], ctx) ? 1 : 0;
				case "lte": return evaluate(n.args[0], ctx) <= evaluate(n.args[1], ctx) ? 1 : 0;
				case "between": {
					const v = evaluate(n.args[0], ctx);
					return v >= evaluate(n.args[1], ctx) && v <= evaluate(n.args[2], ctx) ? 1 : 0;
				}
				case "clip": {
					const v = evaluate(n.args[0], ctx);
					const lo = evaluate(n.args[1], ctx);
					const hi = evaluate(n.args[2], ctx);
					return Math.max(lo, Math.min(hi, v));
				}
				case "mod": {
					const a = evaluate(n.args[0], ctx);
					const b = evaluate(n.args[1], ctx);
					return ((a % b) + b) % b;
				}
				case "sin": return Math.sin(evaluate(n.args[0], ctx));
				case "cos": return Math.cos(evaluate(n.args[0], ctx));
				case "pow": return Math.pow(evaluate(n.args[0], ctx), evaluate(n.args[1], ctx));
				case "sqrt": return Math.sqrt(evaluate(n.args[0], ctx));
				case "abs": return Math.abs(evaluate(n.args[0], ctx));
				case "min": return Math.min(evaluate(n.args[0], ctx), evaluate(n.args[1], ctx));
				case "max": return Math.max(evaluate(n.args[0], ctx), evaluate(n.args[1], ctx));
				case "floor": return Math.floor(evaluate(n.args[0], ctx));
				case "ceil": return Math.ceil(evaluate(n.args[0], ctx));
				case "trunc": return Math.trunc(evaluate(n.args[0], ctx));
				case "log": return Math.log(evaluate(n.args[0], ctx));
				case "hypot": return Math.hypot(evaluate(n.args[0], ctx), evaluate(n.args[1], ctx));
				case "atan2": return Math.atan2(evaluate(n.args[0], ctx), evaluate(n.args[1], ctx));
				case "a0": return ctx.sA(0, evaluate(n.args[0], ctx), evaluate(n.args[1], ctx));
				case "a1": return ctx.sA(1, evaluate(n.args[0], ctx), evaluate(n.args[1], ctx));
				case "a2": return ctx.sA(2, evaluate(n.args[0], ctx), evaluate(n.args[1], ctx));
				case "a3": return ctx.sA(3, evaluate(n.args[0], ctx), evaluate(n.args[1], ctx));
				case "b0": return ctx.sB(0, evaluate(n.args[0], ctx), evaluate(n.args[1], ctx));
				case "b1": return ctx.sB(1, evaluate(n.args[0], ctx), evaluate(n.args[1], ctx));
				case "b2": return ctx.sB(2, evaluate(n.args[0], ctx), evaluate(n.args[1], ctx));
				case "b3": return ctx.sB(3, evaluate(n.args[0], ctx), evaluate(n.args[1], ctx));
				default: return 0;
			}
		}
	}
}

export type ShaderFn = (ctx: ShaderCtx) => number;

const cache = new Map<string, ShaderFn>();

export function compileExpr(src: string): ShaderFn {
	let fn = cache.get(src);
	if (fn) return fn;
	const ast = new Parser(tokenize(src)).exprList();
	fn = (ctx: ShaderCtx) => evaluate(ast, ctx);
	cache.set(src, fn);
	return fn;
}
