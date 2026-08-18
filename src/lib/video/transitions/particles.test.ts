import { describe, it, expect } from "vitest";
import {
	createParticlePool,
	emitParticles,
	tickParticles,
	type Particle,
	type ParticlePool,
} from "./particles";
import { createParticleEmitterNode } from "./types";

describe("createParticlePool", () => {
	it("creates an empty pool", () => {
		const pool = createParticlePool(500);
		expect(pool.particles).toEqual([]);
		expect(pool.maxParticles).toBe(500);
	});
});

describe("emitParticles", () => {
	it("adds particles to the pool from a point source", () => {
		const pool = createParticlePool(100);
		const emitter = createParticleEmitterNode("point", "mask-1");
		const updated = emitParticles(pool, emitter, { x: 100, y: 100 }, 16);
		expect(updated.particles.length).toBeGreaterThan(0);
	});

	it("does not exceed maxParticles", () => {
		const pool = createParticlePool(5);
		const emitter = createParticleEmitterNode("point", "mask-1");
		emitter.emission.rate = 10000;
		const updated = emitParticles(pool, emitter, { x: 0, y: 0 }, 1000);
		expect(updated.particles.length).toBeLessThanOrEqual(5);
	});

	it("burst emits all particles at once", () => {
		const pool = createParticlePool(100);
		const emitter = createParticleEmitterNode("point", "mask-1");
		emitter.emission.burst = 20;
		emitter.emission.rate = 0;
		const updated = emitParticles(pool, emitter, { x: 50, y: 50 }, 16);
		expect(updated.particles.length).toBe(20);
	});
});

describe("tickParticles", () => {
	it("moves particles based on velocity", () => {
		const p: Particle = {
			x: 100, y: 100,
			vx: 10, vy: 0,
			life: 1000, maxLife: 1000,
			size: 5, rotation: 0,
			color: "#fff",
			shape: "circle", colorIndex: 0,
		};
		const pool: ParticlePool = { particles: [p], maxParticles: 100 };
		const updated = tickParticles(pool, 100, 0, 0);
		expect(updated.particles[0].x).toBeGreaterThan(100);
	});

	it("removes dead particles (life <= 0)", () => {
		const p: Particle = {
			x: 0, y: 0,
			vx: 0, vy: 0,
			life: 10, maxLife: 1000,
			size: 5, rotation: 0,
			color: "#fff",
			shape: "circle", colorIndex: 0,
		};
		const pool: ParticlePool = { particles: [p], maxParticles: 100 };
		const updated = tickParticles(pool, 100, 0, 0);
		expect(updated.particles).toHaveLength(0);
	});

	it("applies gravity", () => {
		const p: Particle = {
			x: 0, y: 0,
			vx: 0, vy: 0,
			life: 1000, maxLife: 1000,
			size: 5, rotation: 0,
			color: "#fff",
			shape: "circle", colorIndex: 0,
		};
		const pool: ParticlePool = { particles: [p], maxParticles: 100 };
		const updated = tickParticles(pool, 100, 50, 0);
		expect(updated.particles[0].vy).toBeGreaterThan(0);
	});
});
