import { useState, useCallback, useEffect, useRef } from "react";
import {
	listSamples,
	searchSamples,
	importSample,
	deleteSample,
	getSampleCategories,
	type Sample,
	type SampleCategory,
	type SampleFilter,
} from "../lib/samples/bridge";

export function useSampleLibrary() {
	const [samples, setSamples] = useState<Sample[]>([]);
	const [categories, setCategories] = useState<{ category: SampleCategory; count: number }[]>([]);
	const [activeCategory, setActiveCategory] = useState<SampleCategory | null>(null);
	const [searchQuery, setSearchQuery] = useState("");
	const [loading, setLoading] = useState(false);
	const [previewingSampleId, setPreviewingSampleId] = useState<string | null>(null);
	const audioRef = useRef<HTMLAudioElement | null>(null);

	const refresh = useCallback(async () => {
		setLoading(true);
		try {
			const filter: SampleFilter = {};
			if (activeCategory) filter.category = activeCategory;
			if (searchQuery) filter.search = searchQuery;

			const [sampleList, cats] = await Promise.all([
				searchQuery ? searchSamples(searchQuery) : listSamples(filter),
				getSampleCategories(),
			]);
			setSamples(sampleList);
			setCategories(cats);
		} finally {
			setLoading(false);
		}
	}, [activeCategory, searchQuery]);

	useEffect(() => {
		void refresh();
	}, [refresh]);

	const selectCategory = useCallback((category: SampleCategory | null) => {
		setActiveCategory(category);
		setSearchQuery("");
	}, []);

	const search = useCallback((query: string) => {
		setSearchQuery(query);
	}, []);

	const importFile = useCallback(async (filePath: string, opts?: { name?: string; category?: SampleCategory }) => {
		const sample = await importSample(filePath, opts);
		await refresh();
		return sample;
	}, [refresh]);

	const removeSample = useCallback(async (id: string) => {
		await deleteSample(id);
		await refresh();
	}, [refresh]);

	const previewSample = useCallback((sample: Sample) => {
		if (audioRef.current) {
			audioRef.current.pause();
			audioRef.current = null;
		}

		if (previewingSampleId === sample.id) {
			setPreviewingSampleId(null);
			return;
		}

		const audio = new Audio(`file://${sample.filePath}`);
		audio.volume = 0.8;
		audio.play().catch(() => {});
		audio.addEventListener("ended", () => {
			setPreviewingSampleId(null);
			audioRef.current = null;
		});
		audioRef.current = audio;
		setPreviewingSampleId(sample.id);
	}, [previewingSampleId]);

	const stopPreview = useCallback(() => {
		if (audioRef.current) {
			audioRef.current.pause();
			audioRef.current = null;
		}
		setPreviewingSampleId(null);
	}, []);

	return {
		samples,
		categories,
		activeCategory,
		searchQuery,
		loading,
		previewingSampleId,
		selectCategory,
		search,
		importFile,
		removeSample,
		previewSample,
		stopPreview,
		refresh,
	};
}
