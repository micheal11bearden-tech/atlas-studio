import { useState, useCallback } from "react";
import type { CaptionEntry, ClipCaptions } from "../../lib/captions/types";

interface CaptionEntryPanelProps {
	captions: ClipCaptions;
	onAddEntry: (entry: CaptionEntry) => void;
	onUpdateEntry: (entryId: string, updates: Partial<CaptionEntry>) => void;
	onRemoveEntry: (entryId: string) => void;
	onSeek: (timeMs: number) => void;
	currentTimeMs: number;
}

function formatTimestamp(ms: number): string {
	const totalSec = Math.floor(ms / 1000);
	const m = Math.floor(totalSec / 60);
	const s = totalSec % 60;
	const frac = Math.floor((ms % 1000) / 100);
	return `${m}:${String(s).padStart(2, "0")}.${frac}`;
}

function parseTimestamp(str: string): number | null {
	const match = str.trim().match(/^(\d+):(\d{1,2})(?:\.(\d{1,3}))?$/);
	if (!match) return null;
	const m = parseInt(match[1], 10);
	const s = parseInt(match[2], 10);
	const frac = match[3] ? parseInt(match[3].padEnd(3, "0"), 10) : 0;
	if (s >= 60) return null;
	return m * 60000 + s * 1000 + frac;
}

function EntryRow({
	entry,
	isActive,
	onUpdate,
	onRemove,
	onSeek,
}: {
	entry: CaptionEntry;
	isActive: boolean;
	onUpdate: (entryId: string, updates: Partial<CaptionEntry>) => void;
	onRemove: (entryId: string) => void;
	onSeek: (timeMs: number) => void;
}) {
	const [editing, setEditing] = useState(false);
	const [editText, setEditText] = useState(entry.text);
	const [editStart, setEditStart] = useState(formatTimestamp(entry.startMs));
	const [editEnd, setEditEnd] = useState(formatTimestamp(entry.endMs));

	const commitEdit = () => {
		const startMs = parseTimestamp(editStart);
		const endMs = parseTimestamp(editEnd);
		const updates: Partial<CaptionEntry> = {};
		if (editText !== entry.text) updates.text = editText;
		if (startMs != null && startMs !== entry.startMs) updates.startMs = startMs;
		if (endMs != null && endMs !== entry.endMs) updates.endMs = endMs;
		if (Object.keys(updates).length > 0) {
			onUpdate(entry.id, updates);
		}
		setEditing(false);
	};

	const wordCount = entry.words.length;

	return (
		<div
			className={`group rounded-lg border p-2 transition-colors ${
				isActive
					? "border-accent bg-accent/10"
					: "border-border bg-panel hover:border-border-strong"
			}`}
		>
			{editing ? (
				<div className="space-y-1.5">
					<textarea
						autoFocus
						value={editText}
						onChange={(e) => setEditText(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); commitEdit(); }
							if (e.key === "Escape") setEditing(false);
						}}
						className="w-full h-12 bg-card rounded px-2 py-1 text-[11px] text-text-primary border border-border focus:border-accent focus:outline-none resize-none"
					/>
					<div className="flex items-center gap-2">
						<input
							type="text"
							value={editStart}
							onChange={(e) => setEditStart(e.target.value)}
							className="w-16 bg-card text-[10px] text-text-primary px-1.5 py-0.5 rounded border border-border font-mono text-center"
							placeholder="0:00.0"
						/>
						<span className="text-[10px] text-text-muted">→</span>
						<input
							type="text"
							value={editEnd}
							onChange={(e) => setEditEnd(e.target.value)}
							className="w-16 bg-card text-[10px] text-text-primary px-1.5 py-0.5 rounded border border-border font-mono text-center"
							placeholder="0:05.0"
						/>
						<div className="flex-1" />
						<button
							onClick={commitEdit}
							className="text-[10px] text-accent hover:text-accent-soft px-1.5"
						>
							Save
						</button>
						<button
							onClick={() => setEditing(false)}
							className="text-[10px] text-text-muted hover:text-text-primary px-1.5"
						>
							Cancel
						</button>
					</div>
				</div>
			) : (
				<div className="flex items-start gap-2">
					<button
						onClick={() => onSeek(entry.startMs)}
						className="shrink-0 text-[10px] font-mono text-text-muted hover:text-accent mt-0.5 tabular-nums"
						title="Seek to this caption"
					>
						{formatTimestamp(entry.startMs)}
					</button>
					<button
						onClick={() => setEditing(true)}
						className="flex-1 text-left min-w-0"
					>
						<p className="text-[11px] text-text-primary leading-snug break-words">
							{entry.text}
						</p>
						<div className="flex items-center gap-2 mt-0.5">
							<span className="text-[9px] text-text-muted tabular-nums">
								{formatTimestamp(entry.startMs)} → {formatTimestamp(entry.endMs)}
							</span>
							{wordCount > 0 && (
								<span className="text-[9px] text-accent/60">
									{wordCount} words timed
								</span>
							)}
						</div>
					</button>
					<button
						onClick={() => onRemove(entry.id)}
						className="text-[10px] text-text-muted hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 p-0.5"
						title="Delete caption"
					>
						✕
					</button>
				</div>
			)}
		</div>
	);
}

export function CaptionEntryPanel({
	captions,
	onAddEntry,
	onUpdateEntry,
	onRemoveEntry,
	onSeek,
	currentTimeMs,
}: CaptionEntryPanelProps) {
	const [showAddForm, setShowAddForm] = useState(false);
	const [newText, setNewText] = useState("");
	const [newStart, setNewStart] = useState("");
	const [newEnd, setNewEnd] = useState("");

	const handleAdd = useCallback(() => {
		if (!newText.trim()) return;
		const startMs = parseTimestamp(newStart) ?? Math.round(currentTimeMs);
		const endMs = parseTimestamp(newEnd) ?? startMs + 3000;
		onAddEntry({
			id: crypto.randomUUID(),
			text: newText.trim(),
			startMs,
			endMs,
			words: [],
		});
		setNewText("");
		setNewStart("");
		setNewEnd("");
		setShowAddForm(false);
	}, [newText, newStart, newEnd, currentTimeMs, onAddEntry]);

	return (
		<div className="bg-card rounded-lg p-3">
			<div className="flex items-center justify-between mb-2">
				<p className="text-xs font-semibold text-text-secondary">
					Captions
					{captions.entries.length > 0 && (
						<span className="text-text-muted font-normal ml-1">
							({captions.entries.length})
						</span>
					)}
				</p>
				<button
					onClick={() => setShowAddForm(!showAddForm)}
					className="text-[10px] text-accent hover:text-accent-soft font-medium"
				>
					{showAddForm ? "Cancel" : "+ Add"}
				</button>
			</div>

			{showAddForm && (
				<div className="mb-2 p-2 rounded-lg bg-panel border border-border space-y-1.5">
					<textarea
						autoFocus
						value={newText}
						onChange={(e) => setNewText(e.target.value)}
						placeholder="Caption text..."
						className="w-full h-10 bg-card rounded px-2 py-1 text-[11px] text-text-primary placeholder:text-text-muted/50 border border-border focus:border-accent focus:outline-none resize-none"
					/>
					<div className="flex items-center gap-2">
						<input
							type="text"
							value={newStart}
							onChange={(e) => setNewStart(e.target.value)}
							placeholder={formatTimestamp(currentTimeMs)}
							className="w-16 bg-card text-[10px] text-text-primary px-1.5 py-0.5 rounded border border-border font-mono text-center placeholder:text-text-muted/50"
						/>
						<span className="text-[10px] text-text-muted">→</span>
						<input
							type="text"
							value={newEnd}
							onChange={(e) => setNewEnd(e.target.value)}
							placeholder={formatTimestamp(currentTimeMs + 3000)}
							className="w-16 bg-card text-[10px] text-text-primary px-1.5 py-0.5 rounded border border-border font-mono text-center placeholder:text-text-muted/50"
						/>
						<div className="flex-1" />
						<button
							onClick={handleAdd}
							disabled={!newText.trim()}
							className="text-[10px] text-accent hover:text-accent-soft font-medium disabled:opacity-40"
						>
							Add
						</button>
					</div>
				</div>
			)}

			{captions.entries.length === 0 ? (
				<div className="py-4 text-center">
					<p className="text-[11px] text-text-muted">No captions yet</p>
					<p className="text-[10px] text-text-tertiary mt-0.5">
						Auto-generate or add manually
					</p>
				</div>
			) : (
				<div className="space-y-1 max-h-64 overflow-y-auto">
					{captions.entries.map((entry) => (
						<EntryRow
							key={entry.id}
							entry={entry}
							isActive={currentTimeMs >= entry.startMs && currentTimeMs < entry.endMs}
							onUpdate={onUpdateEntry}
							onRemove={onRemoveEntry}
							onSeek={onSeek}
						/>
					))}
				</div>
			)}
		</div>
	);
}
