// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import { ProjectStore } from "./projectStore";

const SCHEMA = `
CREATE TABLE projects (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	description TEXT DEFAULT '',
	thumbnail_path TEXT,
	tags TEXT DEFAULT '[]',
	beatlab_state_path TEXT,
	video_state_path TEXT,
	imagelab_state_path TEXT,
	soundlab_state_path TEXT,
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL
);
`;

describe("ProjectStore", () => {
	let db: Database.Database;
	let store: ProjectStore;

	beforeEach(() => {
		db = new Database(":memory:");
		db.exec(SCHEMA);
		store = new ProjectStore(db);
	});

	afterEach(() => {
		db.close();
	});

	it("creates a project and returns it", () => {
		const project = store.create({ name: "My Project" });
		expect(project.name).toBe("My Project");
		expect(project.id).toBeTruthy();
		expect(project.description).toBe("");
		expect(project.tags).toEqual([]);
	});

	it("creates a project with description", () => {
		const project = store.create({ name: "Beat", description: "A trap beat" });
		expect(project.description).toBe("A trap beat");
	});

	it("lists projects ordered by updated_at desc", () => {
		store.create({ name: "First" });
		store.create({ name: "Second" });
		store.create({ name: "Third" });

		const projects = store.list();
		expect(projects.length).toBe(3);
		expect(projects[0].name).toBe("Third");
	});

	it("filters projects by search term", () => {
		store.create({ name: "Beat Project" });
		store.create({ name: "Video Project" });
		store.create({ name: "Beat Session" });

		const results = store.list({ search: "Beat" });
		expect(results.length).toBe(2);
	});

	it("limits results", () => {
		store.create({ name: "A" });
		store.create({ name: "B" });
		store.create({ name: "C" });

		const results = store.list({ limit: 2 });
		expect(results.length).toBe(2);
	});

	it("gets a project by id", () => {
		const created = store.create({ name: "Test" });
		const fetched = store.get(created.id);
		expect(fetched).not.toBeNull();
		expect(fetched!.name).toBe("Test");
	});

	it("returns null for nonexistent project", () => {
		expect(store.get("nonexistent")).toBeNull();
	});

	it("updates a project", () => {
		const project = store.create({ name: "Old Name" });
		const updated = store.update(project.id, { name: "New Name", tags: ["beat", "trap"] });
		expect(updated.name).toBe("New Name");
		expect(updated.tags).toEqual(["beat", "trap"]);
	});

	it("deletes a project", () => {
		const project = store.create({ name: "Temp" });
		expect(store.delete(project.id)).toBe(true);
		expect(store.get(project.id)).toBeNull();
	});

	it("returns false when deleting nonexistent project", () => {
		expect(store.delete("nonexistent")).toBe(false);
	});
});
