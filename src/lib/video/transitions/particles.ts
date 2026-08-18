import type { ParticleEmitterNode } from "./types";

export interface Particle {
	x: number;
	y: number;
	vx: number;
	vy: number;
	life: number;
	maxLife: number;
	size: number;
	rotation: number;
	color: string;
	shape: "circle" | "square" | "star" | "custom";
	colorIndex: number;
}

export interface ParticlePool {
	particles: Particle[];
	maxParticles: number;
}

export function createParticlePool(maxParticles: number): ParticlePool {
	return { particles: [], maxParticles };
}

function seededRandom(seed: number, index: number): number {
	const x = Math.sin(seed + index * 127.1) * 43758.5453;
	return x - Math.floor(x);
}

export function emitParticles(
	pool: ParticlePool,
	emitter: ParticleEmitterNode,
	origin: { x: number; y: number },
	dtMs: number,
): ParticlePool {
	const particles = [...pool.particles];
	const { emission, particle: config } = emitter;

	let count: number;
	if (emission.burst > 0) {
		count = emission.burst;
	} else {
		count = Math.round(emission.rate * (dtMs / 1000));
	}

	const available = pool.maxParticles - particles.length;
	count = Math.min(count, available);

	const colors = Array.isArray(config.color) ? config.color : [config.color];

	for (let i = 0; i < count; i++) {
		const seed = emission.randomSeed + particles.length + i;
		const angle = (seededRandom(seed, 0) - 0.5) * (emission.spread * Math.PI / 180);
		const speed = config.velocity + (seededRandom(seed, 1) - 0.5) * 2 * config.velocityVariance;
		const size = config.sizeMin + seededRandom(seed, 2) * (config.sizeMax - config.sizeMin);
		const rot = config.rotation + (seededRandom(seed, 3) - 0.5) * 2 * config.rotationVariance;

		const colorIndex = Math.floor(seededRandom(seed, 4) * colors.length) % colors.length;

		particles.push({
			x: origin.x,
			y: origin.y,
			vx: Math.cos(angle - Math.PI / 2) * speed,
			vy: Math.sin(angle - Math.PI / 2) * speed,
			life: config.lifetime,
			maxLife: config.lifetime,
			size,
			rotation: rot,
			color: colors[colorIndex] ?? "#ffffff",
			shape: config.shape === "custom" ? "circle" : config.shape,
			colorIndex,
		});
	}

	return { ...pool, particles };
}

export function tickParticles(
	pool: ParticlePool,
	dtMs: number,
	gravity: number,
	drag: number,
): ParticlePool {
	const dtSec = dtMs / 1000;
	const dragFactor = Math.max(0, 1 - drag * dtSec);
	const particles = pool.particles
		.map((p) => ({
			...p,
			x: p.x + p.vx * dtSec,
			y: p.y + p.vy * dtSec,
			vx: p.vx * dragFactor,
			vy: (p.vy + gravity * dtSec) * dragFactor,
			life: p.life - dtMs,
			rotation: p.rotation + (p.vx > 0 ? 1 : -1) * dtSec * 30,
		}))
		.filter((p) => p.life > 0);

	return { ...pool, particles };
}

function drawStar(ctx: CanvasRenderingContext2D, size: number) {
	const points = 5;
	const outer = size / 2;
	const inner = outer * 0.4;
	ctx.beginPath();
	for (let i = 0; i < points * 2; i++) {
		const angle = (i * Math.PI) / points - Math.PI / 2;
		const r = i % 2 === 0 ? outer : inner;
		const x = Math.cos(angle) * r;
		const y = Math.sin(angle) * r;
		if (i === 0) ctx.moveTo(x, y);
		else ctx.lineTo(x, y);
	}
	ctx.closePath();
	ctx.fill();
}

export function renderParticles(
	ctx: CanvasRenderingContext2D,
	pool: ParticlePool,
): void {
	for (const p of pool.particles) {
		const alpha = Math.max(0, p.life / p.maxLife);
		ctx.save();
		ctx.globalAlpha = alpha;
		ctx.translate(p.x, p.y);
		ctx.rotate(p.rotation * Math.PI / 180);
		ctx.fillStyle = p.color;

		switch (p.shape) {
			case "circle":
				ctx.beginPath();
				ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
				ctx.fill();
				break;
			case "star":
				drawStar(ctx, p.size);
				break;
			case "square":
			default:
				ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
				break;
		}

		ctx.restore();
	}
}
