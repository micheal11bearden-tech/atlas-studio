interface CreditPack {
	amount: number;
	price: string;
	bonus?: string;
}

const PACKS: CreditPack[] = [
	{ amount: 50, price: "$4.99" },
	{ amount: 120, price: "$9.99", bonus: "+20 bonus" },
	{ amount: 300, price: "$19.99", bonus: "+60 bonus" },
	{ amount: 750, price: "$39.99", bonus: "+200 bonus" },
];

export function CreditPackCards() {
	return (
		<div className="grid grid-cols-4 gap-3">
			{PACKS.map((pack) => (
				<button
					key={pack.amount}
					className="group p-4 rounded-xl border text-center cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
					style={{
						borderColor: "var(--color-border)",
						background: "rgba(42, 42, 42, 0.45)",
					}}
				>
					<p className="text-2xl font-bold text-text-primary group-hover:text-brand transition-colors">
						{pack.amount}
					</p>
					<p className="text-[10px] uppercase tracking-wider mt-0.5" style={{ color: "var(--color-text-muted)" }}>
						credits
					</p>
					{pack.bonus && (
						<p className="text-[10px] font-semibold mt-1" style={{ color: "#f4d08a" }}>
							{pack.bonus}
						</p>
					)}
					<p className="text-sm font-semibold mt-3 text-text-secondary">
						{pack.price}
					</p>
				</button>
			))}
		</div>
	);
}
