import { useEffect, useRef } from "react";
import { useProjectContext } from "../context/ProjectContext";
import { QuickActions } from "../components/home/QuickActions";
import { ProjectCard } from "../components/home/ProjectCard";
import { ContentFeed } from "../components/home/ContentFeed";
import { StatsBar } from "../components/home/StatsBar";

function WaveformHero() {
	const canvasRef = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		let animId: number;
		const startTime = performance.now();

		function resize() {
			const dpr = window.devicePixelRatio || 1;
			const rect = canvas!.getBoundingClientRect();
			canvas!.width = rect.width * dpr;
			canvas!.height = rect.height * dpr;
			ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
		}

		function draw() {
			const elapsed = (performance.now() - startTime) / 1000;
			const rect = canvas!.getBoundingClientRect();
			const w = rect.width;
			const h = rect.height;
			ctx!.clearRect(0, 0, w, h);

			const waves = [
				{ freq: 0.005, amp: 45, speed: 0.3, color: "rgba(244, 208, 138, 0.10)", lw: 3.5 },
				{ freq: 0.008, amp: 32, speed: 0.5, color: "rgba(244, 208, 138, 0.22)", lw: 2.5 },
				{ freq: 0.012, amp: 20, speed: 0.8, color: "rgba(0, 120, 212, 0.18)", lw: 2 },
				{ freq: 0.018, amp: 12, speed: 1.1, color: "rgba(90, 167, 255, 0.10)", lw: 1.5 },
			];

			const cy = h * 0.5;

			for (const wave of waves) {
				ctx!.beginPath();
				ctx!.strokeStyle = wave.color;
				ctx!.lineWidth = wave.lw;
				ctx!.lineCap = "round";
				ctx!.lineJoin = "round";

				for (let x = 0; x <= w; x += 2) {
					const y =
						cy +
						Math.sin(x * wave.freq + elapsed * wave.speed) * wave.amp +
						Math.sin(x * wave.freq * 1.6 + elapsed * wave.speed * 0.6) * wave.amp * 0.4;
					if (x === 0) ctx!.moveTo(x, y);
					else ctx!.lineTo(x, y);
				}
				ctx!.stroke();
			}

			animId = requestAnimationFrame(draw);
		}

		resize();
		window.addEventListener("resize", resize);
		draw();

		return () => {
			window.removeEventListener("resize", resize);
			cancelAnimationFrame(animId);
		};
	}, []);

	return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={{ opacity: 0.85 }} />;
}

export function HomeScreen() {
	const { recentProjects, refreshRecent } = useProjectContext();

	useEffect(() => {
		refreshRecent();
	}, [refreshRecent]);

	return (
		<div className="h-full overflow-y-auto">
			{/* Hero */}
			<div
				className="relative h-48 overflow-hidden"
				style={{ background: "linear-gradient(180deg, #252526 0%, #1e1e1e 100%)" }}
			>
				<WaveformHero />
				<div
					className="absolute inset-0 pointer-events-none"
					style={{
						background: "radial-gradient(ellipse 60% 80% at 50% 50%, rgba(244, 208, 138, 0.04) 0%, transparent 70%)",
					}}
				/>
				<div className="relative z-10 flex flex-col items-center justify-center h-full select-none">
					<h1
						className="text-4xl font-extrabold tracking-tight mb-1"
						style={{
							fontFamily: "'Syne', sans-serif",
							background: "linear-gradient(135deg, #f4d08a 0%, #ffffff 50%, #5aa7ff 100%)",
							backgroundSize: "200% auto",
							WebkitBackgroundClip: "text",
							WebkitTextFillColor: "transparent",
							backgroundClip: "text",
						}}
					>
						ATLAS
					</h1>
					<p
						className="text-[10px] tracking-[0.35em] uppercase font-medium"
						style={{ color: "var(--color-text-muted)" }}
					>
						Studio
					</p>
				</div>
				<div
					className="absolute bottom-0 left-0 right-0 h-16 pointer-events-none"
					style={{ background: "linear-gradient(transparent, var(--color-panel))" }}
				/>
			</div>

			{/* Content */}
			<div className="px-8 pb-14 -mt-2 relative z-10 space-y-8">
				<StatsBar />
				<QuickActions />

				{/* Recent Projects */}
				{recentProjects.length > 0 && (
					<section>
						<div className="flex items-baseline justify-between mb-4">
							<h2
								className="text-xs font-semibold uppercase tracking-[0.2em]"
								style={{ color: "var(--color-text-muted)" }}
							>
								Recent Projects
							</h2>
							<span className="text-[11px]" style={{ color: "var(--color-text-tertiary)" }}>
								{recentProjects.length} project{recentProjects.length !== 1 ? "s" : ""}
							</span>
						</div>
						<div className="grid grid-cols-4 gap-3">
							{recentProjects.slice(0, 8).map((project) => (
								<ProjectCard key={project.id} project={project} />
							))}
						</div>
					</section>
				)}

				<ContentFeed />
			</div>
		</div>
	);
}
