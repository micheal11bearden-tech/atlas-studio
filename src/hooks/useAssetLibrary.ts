import { useState, useCallback } from "react";
import {
	listAssets,
	updateAsset,
	deleteAsset,
	type Asset,
	type AssetFilter,
} from "../lib/assets/bridge";

export function useAssetLibrary() {
	const [assets, setAssets] = useState<Asset[]>([]);
	const [loading, setLoading] = useState(false);

	const refresh = useCallback(async (filter?: AssetFilter) => {
		setLoading(true);
		try {
			const result = await listAssets(filter);
			setAssets(result);
		} finally {
			setLoading(false);
		}
	}, []);

	const toggleFavorite = useCallback(async (id: string) => {
		const asset = assets.find((a) => a.id === id);
		if (!asset) return;
		const updated = await updateAsset(id, { isFavorite: !asset.isFavorite });
		setAssets((prev) => prev.map((a) => (a.id === id ? updated : a)));
	}, [assets]);

	const rename = useCallback(async (id: string, name: string) => {
		const updated = await updateAsset(id, { name });
		setAssets((prev) => prev.map((a) => (a.id === id ? updated : a)));
	}, []);

	const remove = useCallback(async (id: string) => {
		const deleted = await deleteAsset(id);
		if (deleted) {
			setAssets((prev) => prev.filter((a) => a.id !== id));
		}
		return deleted;
	}, []);

	return { assets, loading, refresh, toggleFavorite, rename, remove };
}
