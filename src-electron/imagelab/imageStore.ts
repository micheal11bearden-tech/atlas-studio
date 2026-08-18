import path from "node:path";
import fs from "node:fs";

export class ImageLabStore {
	private dir: string;

	constructor(dir: string) {
		this.dir = dir;
		fs.mkdirSync(dir, { recursive: true });
	}

	save(id: string, data: string): void {
		const filePath = path.join(this.dir, `${id}.json`);
		fs.writeFileSync(filePath, data, "utf-8");
	}

	load(id: string): string | null {
		const filePath = path.join(this.dir, `${id}.json`);
		if (!fs.existsSync(filePath)) return null;
		return fs.readFileSync(filePath, "utf-8");
	}

	list(): string[] {
		const entries = fs.readdirSync(this.dir).filter((f) => f.endsWith(".json"));
		return entries.map((f) => f.replace(".json", ""));
	}

	delete(id: string): boolean {
		const filePath = path.join(this.dir, `${id}.json`);
		if (!fs.existsSync(filePath)) return false;
		fs.unlinkSync(filePath);
		return true;
	}
}
