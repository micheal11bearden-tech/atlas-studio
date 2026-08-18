type ExprNode =
	| { type: "number"; value: number }
	| { type: "variable"; name: string }
	| { type: "binary"; op: string; left: ExprNode; right: ExprNode }
	| { type: "unary"; op: string; operand: ExprNode }
	| { type: "call"; name: string; args: ExprNode[] }
	| { type: "ternary"; condition: ExprNode; consequent: ExprNode; alternate: ExprNode };

export interface ExpressionContext {
	time: number;
	progress: number;
	frame: number;
	index: number;
	value: number;
	duration: number;
}

// ---------- Tokenizer ----------

interface Token {
	type: "number" | "ident" | "op" | "paren" | "comma" | "eof";
	value: string;
}

function tokenize(input: string): Token[] {
	const tokens: Token[] = [];
	let i = 0;

	while (i < input.length) {
		if (/\s/.test(input[i])) { i++; continue; }

		if (/[0-9.]/.test(input[i])) {
			let num = "";
			while (i < input.length && /[0-9.eE]/.test(input[i])) {
				num += input[i++];
			}
			tokens.push({ type: "number", value: num });
			continue;
		}

		if (/[a-zA-Z_]/.test(input[i])) {
			let ident = "";
			while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) {
				ident += input[i++];
			}
			tokens.push({ type: "ident", value: ident });
			continue;
		}

		if ("+-*/%^".includes(input[i])) {
			tokens.push({ type: "op", value: input[i++] });
			continue;
		}

		if ("<>=!&|?:".includes(input[i])) {
			let op = input[i++];
			if (i < input.length && "=&|".includes(input[i]) && (op + input[i]) !== "?") {
				op += input[i++];
			}
			tokens.push({ type: "op", value: op });
			continue;
		}

		if ("()".includes(input[i])) {
			tokens.push({ type: "paren", value: input[i++] });
			continue;
		}

		if (input[i] === ",") {
			tokens.push({ type: "comma", value: "," });
			i++;
			continue;
		}

		i++;
	}

	tokens.push({ type: "eof", value: "" });
	return tokens;
}

// ---------- Parser (recursive descent) ----------

class Parser {
	private tokens: Token[];
	private pos = 0;

	constructor(tokens: Token[]) {
		this.tokens = tokens;
	}

	private peek(): Token {
		return this.tokens[this.pos];
	}

	private advance(): Token {
		return this.tokens[this.pos++];
	}

	private expect(type: string, value?: string): Token {
		const t = this.advance();
		if (t.type !== type || (value !== undefined && t.value !== value)) {
			throw new Error(`Expected ${type}${value ? ` '${value}'` : ""}, got ${t.type} '${t.value}'`);
		}
		return t;
	}

	parse(): ExprNode {
		const node = this.parseTernary();
		if (this.peek().type !== "eof") {
			throw new Error(`Unexpected token: ${this.peek().value}`);
		}
		return node;
	}

	private parseTernary(): ExprNode {
		const condition = this.parseComparison();
		if (this.peek().type === "op" && this.peek().value === "?") {
			this.advance();
			const consequent = this.parseTernary();
			this.expect("op", ":");
			const alternate = this.parseTernary();
			return { type: "ternary", condition, consequent, alternate };
		}
		return condition;
	}

	private parseComparison(): ExprNode {
		let left = this.parseAddition();
		while (this.peek().type === "op" && ["<", ">", "<=", ">=", "==", "!="].includes(this.peek().value)) {
			const op = this.advance().value;
			const right = this.parseAddition();
			left = { type: "binary", op, left, right };
		}
		return left;
	}

	private parseAddition(): ExprNode {
		let left = this.parseMultiplication();
		while (this.peek().type === "op" && "+-".includes(this.peek().value)) {
			const op = this.advance().value;
			const right = this.parseMultiplication();
			left = { type: "binary", op, left, right };
		}
		return left;
	}

	private parseMultiplication(): ExprNode {
		let left = this.parsePower();
		while (this.peek().type === "op" && "*/%".includes(this.peek().value)) {
			const op = this.advance().value;
			const right = this.parsePower();
			left = { type: "binary", op, left, right };
		}
		return left;
	}

	private parsePower(): ExprNode {
		const base = this.parseUnary();
		if (this.peek().type === "op" && this.peek().value === "^") {
			this.advance();
			const exp = this.parsePower();
			return { type: "binary", op: "^", left: base, right: exp };
		}
		return base;
	}

	private parseUnary(): ExprNode {
		if (this.peek().type === "op" && this.peek().value === "-") {
			this.advance();
			const operand = this.parseUnary();
			return { type: "unary", op: "-", operand };
		}
		return this.parseAtom();
	}

	private parseAtom(): ExprNode {
		const token = this.peek();

		if (token.type === "number") {
			this.advance();
			return { type: "number", value: parseFloat(token.value) };
		}

		if (token.type === "ident") {
			this.advance();
			if (this.peek().type === "paren" && this.peek().value === "(") {
				this.advance();
				const args: ExprNode[] = [];
				if (!(this.peek().type === "paren" && this.peek().value === ")")) {
					args.push(this.parseTernary());
					while (this.peek().type === "comma") {
						this.advance();
						args.push(this.parseTernary());
					}
				}
				this.expect("paren", ")");
				return { type: "call", name: token.value, args };
			}
			return { type: "variable", name: token.value };
		}

		if (token.type === "paren" && token.value === "(") {
			this.advance();
			const expr = this.parseTernary();
			this.expect("paren", ")");
			return expr;
		}

		throw new Error(`Unexpected token: ${token.type} '${token.value}'`);
	}
}

// ---------- Evaluator ----------

function seededRandom(seed: number): number {
	const x = Math.sin(seed * 127.1) * 43758.5453;
	return x - Math.floor(x);
}

function smoothNoise(t: number, seed: number): number {
	const i = Math.floor(t);
	const f = t - i;
	const u = f * f * (3 - 2 * f);
	return seededRandom(i + seed * 1000) * (1 - u) + seededRandom(i + 1 + seed * 1000) * u;
}

const BUILTIN_FNS: Record<string, (...args: number[]) => number> = {
	sin: (x) => Math.sin(x),
	cos: (x) => Math.cos(x),
	tan: (x) => Math.tan(x),
	abs: (x) => Math.abs(x),
	floor: (x) => Math.floor(x),
	ceil: (x) => Math.ceil(x),
	round: (x) => Math.round(x),
	sqrt: (x) => Math.sqrt(x),
	pow: (x, y) => Math.pow(x, y ?? 2),
	min: (x, y) => Math.min(x, y ?? 0),
	max: (x, y) => Math.max(x, y ?? 0),
	clamp: (x, lo, hi) => Math.max(lo ?? 0, Math.min(hi ?? 1, x)),
	lerp: (a, b, t) => a + (b - a) * (t ?? 0),
	step: (edge, x) => (x ?? 0) >= edge ? 1 : 0,
	smoothstep: (lo, hi, x) => {
		const t = Math.max(0, Math.min(1, ((x ?? 0) - lo) / (hi - lo)));
		return t * t * (3 - 2 * t);
	},
	random: (seed) => seededRandom(seed ?? 0),
	noise: (t, seed) => smoothNoise(t ?? 0, seed ?? 0),
	sign: (x) => Math.sign(x),
	fract: (x) => x - Math.floor(x),
	mod: (x, y) => x - y * Math.floor(x / y),
	PI: () => Math.PI,
};

const CONSTANTS: Record<string, number> = {
	PI: Math.PI,
	TAU: Math.PI * 2,
	E: Math.E,
};

function evaluate(node: ExprNode, ctx: ExpressionContext): number {
	switch (node.type) {
		case "number":
			return node.value;

		case "variable": {
			if (node.name in ctx) return (ctx as Record<string, number>)[node.name];
			if (node.name in CONSTANTS) return CONSTANTS[node.name];
			return 0;
		}

		case "binary": {
			const left = evaluate(node.left, ctx);
			const right = evaluate(node.right, ctx);
			switch (node.op) {
				case "+": return left + right;
				case "-": return left - right;
				case "*": return left * right;
				case "/": return right !== 0 ? left / right : 0;
				case "%": return right !== 0 ? left % right : 0;
				case "^": return Math.pow(left, right);
				case "<": return left < right ? 1 : 0;
				case ">": return left > right ? 1 : 0;
				case "<=": return left <= right ? 1 : 0;
				case ">=": return left >= right ? 1 : 0;
				case "==": return left === right ? 1 : 0;
				case "!=": return left !== right ? 1 : 0;
				default: return 0;
			}
		}

		case "unary":
			return -evaluate(node.operand, ctx);

		case "call": {
			const fn = BUILTIN_FNS[node.name];
			if (!fn) return 0;
			const args = node.args.map((a) => evaluate(a, ctx));
			return fn(...args);
		}

		case "ternary": {
			const cond = evaluate(node.condition, ctx);
			return cond !== 0 ? evaluate(node.consequent, ctx) : evaluate(node.alternate, ctx);
		}
	}
}

// ---------- Public API ----------

export interface CompiledExpression {
	source: string;
	ast: ExprNode;
}

export function compileExpression(source: string): CompiledExpression {
	const tokens = tokenize(source);
	const parser = new Parser(tokens);
	const ast = parser.parse();
	return { source, ast };
}

export function evaluateExpression(
	compiled: CompiledExpression,
	ctx: ExpressionContext,
): number {
	return evaluate(compiled.ast, ctx);
}

export function tryCompile(source: string): { ok: true; compiled: CompiledExpression } | { ok: false; error: string } {
	try {
		const compiled = compileExpression(source);
		evaluateExpression(compiled, { time: 0, progress: 0, frame: 0, index: 0, value: 0, duration: 1 });
		return { ok: true, compiled };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : "Invalid expression" };
	}
}
