import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useImageLab } from "./useImageLab";
import {
	createTextElement,
	createShapeElement,
	createImageElement,
	createProject,
} from "../lib/imagelab/types";

describe("useImageLab", () => {
	describe("initial state", () => {
		it("creates a default project with empty elements", () => {
			const { result } = renderHook(() => useImageLab());
			expect(result.current.project.name).toBe("Untitled");
			expect(result.current.project.elements).toHaveLength(0);
			expect(result.current.selectedElementId).toBeNull();
			expect(result.current.project.canvas.width).toBe(1080);
			expect(result.current.project.canvas.height).toBe(1080);
		});

		it("starts with select tool mode", () => {
			const { result } = renderHook(() => useImageLab());
			expect(result.current.toolMode).toBe("select");
		});

		it("starts with zoom 1 and zero pan", () => {
			const { result } = renderHook(() => useImageLab());
			expect(result.current.zoom).toBe(1);
			expect(result.current.panOffset).toEqual({ x: 0, y: 0 });
		});

		it("starts with no undo/redo available", () => {
			const { result } = renderHook(() => useImageLab());
			expect(result.current.canUndo).toBe(false);
			expect(result.current.canRedo).toBe(false);
		});
	});

	describe("element CRUD", () => {
		it("adds an element and selects it", () => {
			const { result } = renderHook(() => useImageLab());
			const el = createTextElement({ text: "Hello" });

			act(() => {
				result.current.addElement(el);
			});

			expect(result.current.project.elements).toHaveLength(1);
			expect(result.current.project.elements[0].id).toBe(el.id);
			expect(result.current.selectedElementId).toBe(el.id);
		});

		it("updates an element with partial changes", () => {
			const { result } = renderHook(() => useImageLab());
			const el = createTextElement({ text: "Original" });

			act(() => {
				result.current.addElement(el);
			});
			act(() => {
				result.current.updateElement(el.id, { x: 50, y: 100 });
			});

			const updated = result.current.project.elements[0];
			expect(updated.x).toBe(50);
			expect(updated.y).toBe(100);
		});

		it("deletes an element and clears selection if it was selected", () => {
			const { result } = renderHook(() => useImageLab());
			const el = createShapeElement();

			act(() => {
				result.current.addElement(el);
			});
			expect(result.current.selectedElementId).toBe(el.id);

			act(() => {
				result.current.deleteElement(el.id);
			});

			expect(result.current.project.elements).toHaveLength(0);
			expect(result.current.selectedElementId).toBeNull();
		});

		it("deleting a non-selected element preserves selection", () => {
			const { result } = renderHook(() => useImageLab());
			const el1 = createTextElement({ text: "One" });
			const el2 = createShapeElement();

			act(() => {
				result.current.addElement(el1);
			});
			act(() => {
				result.current.addElement(el2);
			});
			act(() => {
				result.current.selectElement(el2.id);
			});
			act(() => {
				result.current.deleteElement(el1.id);
			});

			expect(result.current.project.elements).toHaveLength(1);
			expect(result.current.selectedElementId).toBe(el2.id);
		});

		it("duplicates an element with offset", () => {
			const { result } = renderHook(() => useImageLab());
			const el = createShapeElement({ x: 100, y: 100 });

			act(() => {
				result.current.addElement(el);
			});
			act(() => {
				result.current.duplicateElement(el.id);
			});

			expect(result.current.project.elements).toHaveLength(2);
			const dup = result.current.project.elements[1];
			expect(dup.x).toBe(120);
			expect(dup.y).toBe(120);
			expect(dup.id).not.toBe(el.id);
			expect(result.current.selectedElementId).toBe(dup.id);
		});

		it("moveElement updates position without adding undo snapshot", () => {
			const { result } = renderHook(() => useImageLab());
			const el = createTextElement({ x: 0, y: 0 });

			act(() => {
				result.current.addElement(el);
			});
			act(() => {
				result.current.undo();
			});
			act(() => {
				result.current.redo();
			});

			act(() => {
				result.current.moveElement(el.id, 50, 75);
			});

			expect(result.current.project.elements[0].x).toBe(50);
			expect(result.current.project.elements[0].y).toBe(75);
		});

		it("resizeElement updates dimensions", () => {
			const { result } = renderHook(() => useImageLab());
			const el = createShapeElement({ width: 100, height: 100 });

			act(() => {
				result.current.addElement(el);
			});
			act(() => {
				result.current.resizeElement(el.id, 250, 300);
			});

			expect(result.current.project.elements[0].width).toBe(250);
			expect(result.current.project.elements[0].height).toBe(300);
		});
	});

	describe("selection", () => {
		it("selects an element by id", () => {
			const { result } = renderHook(() => useImageLab());
			const el = createTextElement();

			act(() => {
				result.current.addElement(el);
			});
			act(() => {
				result.current.selectElement(null);
			});
			expect(result.current.selectedElementId).toBeNull();

			act(() => {
				result.current.selectElement(el.id);
			});
			expect(result.current.selectedElementId).toBe(el.id);
		});

		it("deselects when passing null", () => {
			const { result } = renderHook(() => useImageLab());
			const el = createTextElement();

			act(() => {
				result.current.addElement(el);
			});
			act(() => {
				result.current.selectElement(null);
			});

			expect(result.current.selectedElementId).toBeNull();
		});
	});

	describe("undo/redo", () => {
		it("undoes an add operation", () => {
			const { result } = renderHook(() => useImageLab());
			const el = createTextElement();

			act(() => {
				result.current.addElement(el);
			});
			expect(result.current.project.elements).toHaveLength(1);
			expect(result.current.canUndo).toBe(true);

			act(() => {
				result.current.undo();
			});

			expect(result.current.project.elements).toHaveLength(0);
			expect(result.current.canUndo).toBe(false);
			expect(result.current.canRedo).toBe(true);
		});

		it("redoes after undo", () => {
			const { result } = renderHook(() => useImageLab());
			const el = createTextElement();

			act(() => {
				result.current.addElement(el);
			});
			act(() => {
				result.current.undo();
			});
			expect(result.current.project.elements).toHaveLength(0);

			act(() => {
				result.current.redo();
			});

			expect(result.current.project.elements).toHaveLength(1);
			expect(result.current.canRedo).toBe(false);
		});

		it("clears redo stack on new mutation", () => {
			const { result } = renderHook(() => useImageLab());
			const el1 = createTextElement();
			const el2 = createShapeElement();

			act(() => {
				result.current.addElement(el1);
			});
			act(() => {
				result.current.undo();
			});
			expect(result.current.canRedo).toBe(true);

			act(() => {
				result.current.addElement(el2);
			});
			expect(result.current.canRedo).toBe(false);
		});

		it("handles multiple undo steps", () => {
			const { result } = renderHook(() => useImageLab());
			const el1 = createTextElement({ text: "One" });
			const el2 = createShapeElement();
			const el3 = createImageElement("test.png");

			act(() => { result.current.addElement(el1); });
			act(() => { result.current.addElement(el2); });
			act(() => { result.current.addElement(el3); });

			expect(result.current.project.elements).toHaveLength(3);

			act(() => { result.current.undo(); });
			expect(result.current.project.elements).toHaveLength(2);

			act(() => { result.current.undo(); });
			expect(result.current.project.elements).toHaveLength(1);

			act(() => { result.current.undo(); });
			expect(result.current.project.elements).toHaveLength(0);
		});
	});

	describe("layer ordering", () => {
		it("bringToFront moves element to highest zIndex", () => {
			const { result } = renderHook(() => useImageLab());
			const el1 = createTextElement({ zIndex: 0 });
			const el2 = createShapeElement({ zIndex: 1 });
			const el3 = createImageElement("img.png", { zIndex: 2 });

			act(() => { result.current.addElement(el1); });
			act(() => { result.current.addElement(el2); });
			act(() => { result.current.addElement(el3); });
			act(() => { result.current.bringToFront(el1.id); });

			const updated = result.current.project.elements.find((e) => e.id === el1.id);
			expect(updated!.zIndex).toBeGreaterThan(2);
		});

		it("sendToBack moves element to lowest zIndex", () => {
			const { result } = renderHook(() => useImageLab());
			const el1 = createTextElement({ zIndex: 0 });
			const el2 = createShapeElement({ zIndex: 1 });
			const el3 = createImageElement("img.png", { zIndex: 2 });

			act(() => { result.current.addElement(el1); });
			act(() => { result.current.addElement(el2); });
			act(() => { result.current.addElement(el3); });
			act(() => { result.current.sendToBack(el3.id); });

			const updated = result.current.project.elements.find((e) => e.id === el3.id);
			expect(updated!.zIndex).toBeLessThan(0);
		});

		it("bringForward swaps with element above", () => {
			const { result } = renderHook(() => useImageLab());
			const el1 = createTextElement({ zIndex: 0 });
			const el2 = createShapeElement({ zIndex: 1 });

			act(() => { result.current.addElement(el1); });
			act(() => { result.current.addElement(el2); });
			act(() => { result.current.bringForward(el1.id); });

			const updatedEl1 = result.current.project.elements.find((e) => e.id === el1.id);
			const updatedEl2 = result.current.project.elements.find((e) => e.id === el2.id);
			expect(updatedEl1!.zIndex).toBe(1);
			expect(updatedEl2!.zIndex).toBe(0);
		});

		it("sendBackward swaps with element below", () => {
			const { result } = renderHook(() => useImageLab());
			const el1 = createTextElement({ zIndex: 0 });
			const el2 = createShapeElement({ zIndex: 1 });

			act(() => { result.current.addElement(el1); });
			act(() => { result.current.addElement(el2); });
			act(() => { result.current.sendBackward(el2.id); });

			const updatedEl1 = result.current.project.elements.find((e) => e.id === el1.id);
			const updatedEl2 = result.current.project.elements.find((e) => e.id === el2.id);
			expect(updatedEl1!.zIndex).toBe(1);
			expect(updatedEl2!.zIndex).toBe(0);
		});
	});

	describe("canvas config", () => {
		it("updates canvas background color", () => {
			const { result } = renderHook(() => useImageLab());

			act(() => {
				result.current.setCanvasConfig({ backgroundColor: "#ff0000" });
			});

			expect(result.current.project.canvas.backgroundColor).toBe("#ff0000");
		});

		it("updates canvas dimensions", () => {
			const { result } = renderHook(() => useImageLab());

			act(() => {
				result.current.setCanvasConfig({ width: 1920, height: 1080 });
			});

			expect(result.current.project.canvas.width).toBe(1920);
			expect(result.current.project.canvas.height).toBe(1080);
		});

		it("applies preset dimensions", () => {
			const { result } = renderHook(() => useImageLab());

			act(() => {
				result.current.setCanvasPreset("youtube");
			});

			expect(result.current.project.canvas.width).toBe(1920);
			expect(result.current.project.canvas.height).toBe(1080);
		});

		it("applies story preset", () => {
			const { result } = renderHook(() => useImageLab());

			act(() => {
				result.current.setCanvasPreset("story");
			});

			expect(result.current.project.canvas.width).toBe(1080);
			expect(result.current.project.canvas.height).toBe(1920);
		});
	});

	describe("project management", () => {
		it("creates a new project and resets undo", () => {
			const { result } = renderHook(() => useImageLab());
			const el = createTextElement();

			act(() => { result.current.addElement(el); });
			expect(result.current.canUndo).toBe(true);

			act(() => { result.current.newProject("Fresh", "youtube"); });

			expect(result.current.project.name).toBe("Fresh");
			expect(result.current.project.elements).toHaveLength(0);
			expect(result.current.project.canvas.width).toBe(1920);
			expect(result.current.canUndo).toBe(false);
			expect(result.current.canRedo).toBe(false);
		});

		it("loads a project and resets undo", () => {
			const { result } = renderHook(() => useImageLab());
			const existingProject = createProject("Loaded", "og");
			const el = createTextElement({ text: "Pre-existing" });
			existingProject.elements = [el];

			act(() => { result.current.addElement(createShapeElement()); });
			expect(result.current.canUndo).toBe(true);

			act(() => { result.current.loadProject(existingProject); });

			expect(result.current.project.name).toBe("Loaded");
			expect(result.current.project.elements).toHaveLength(1);
			expect(result.current.project.elements[0].id).toBe(el.id);
			expect(result.current.project.canvas.width).toBe(1200);
			expect(result.current.canUndo).toBe(false);
			expect(result.current.canRedo).toBe(false);
		});
	});

	describe("tool mode", () => {
		it("changes tool mode", () => {
			const { result } = renderHook(() => useImageLab());

			act(() => { result.current.setToolMode("text"); });
			expect(result.current.toolMode).toBe("text");

			act(() => { result.current.setToolMode("shape"); });
			expect(result.current.toolMode).toBe("shape");

			act(() => { result.current.setToolMode("image"); });
			expect(result.current.toolMode).toBe("image");

			act(() => { result.current.setToolMode("select"); });
			expect(result.current.toolMode).toBe("select");
		});
	});

	describe("zoom and pan", () => {
		it("updates zoom level", () => {
			const { result } = renderHook(() => useImageLab());

			act(() => { result.current.setZoom(2); });
			expect(result.current.zoom).toBe(2);
		});

		it("updates pan offset", () => {
			const { result } = renderHook(() => useImageLab());

			act(() => { result.current.setPanOffset({ x: 100, y: -50 }); });
			expect(result.current.panOffset).toEqual({ x: 100, y: -50 });
		});
	});
});
