// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { h, inject, ref } from "vue";

import { createStoryGallery } from "./gallery.js";

// A stateful story that makes remounts visible in the rendered text.
const counterStory = {
	props: ["label"],
	/**
	 * Keep a click count for the life of this story instance.
	 *
	 * @param  {object}  props
	 *     The story props supplied by the gallery.
	 *
	 * @returns  {Function}
	 *     The story's render function.
	 */
	setup(props) {
		const clicks = ref(0);

		return () => h("button", { onClick: () => clicks.value++ }, `${props.label}: ${clicks.value}`);
	},
};

// Vite-style lazy loaders keyed by paths in the project source tree.
const stories = {
	"/src/components/button/Button.story.vue": async () => ({ default: counterStory }),
	"/src/components/card/Card.story.vue": async () => ({
		default: {
			/**
			 * Render the second story's own content.
			 *
			 * @returns  {import("vue").VNode}
			 *     The card story vnode.
			 */
			render() {
				return h("p", "Card story");
			},
		},
	}),
};

beforeEach(() => {
	document.body.innerHTML = '<div id="root"></div>';
});

afterEach(() => {
	window.unmount?.();
	delete window.mount;
	delete window.unmount;
	document.body.innerHTML = "";
});

describe("createStoryGallery", () => {
	it("Mounts a lazy story and runs project setup before rendering", async () => {
		const setup = vi.fn(async (app) => {
			await Promise.resolve();

			app.provide("message", "Configured");
		});

		const configuredStory = {
			/**
			 * Show a value provided by the project's setup step.
			 *
			 * @returns  {Function}
			 *     The story's render function.
			 */
			setup() {
				const message = inject("message");

				return () => h("p", message);
			},
		};

		const load = vi.fn(async () => ({ default: configuredStory }));

		createStoryGallery({ "/src/configured.story.vue": load }, { setup });

		expect(load).not.toHaveBeenCalled();

		await window.mount({ story: "configured" });

		expect(document.getElementById("root").textContent).toBe("Configured");
		expect(load).toHaveBeenCalledOnce();
		expect(setup).toHaveBeenCalledOnce();
	});

	it("Updates props while keeping the same story instance", async () => {
		createStoryGallery(stories);

		await window.mount({ story: "components/button/Button", props: { label: "Before" } });

		document.querySelector("button").click();

		await window.mount({ story: "components/button/Button", props: { label: "After" } });

		expect(document.querySelector("button").textContent).toBe("After: 1");
	});

	it("Replaces the current story when the requested ID changes", async () => {
		createStoryGallery(stories);

		await window.mount({ story: "components/button/Button", props: { label: "Button" } });
		await window.mount({ story: "components/card/Card" });

		expect(document.getElementById("root").textContent).toBe("Card story");
		expect(document.querySelector("button")).toBeNull();
	});

	it("Names an unknown story without changing the current one", async () => {
		createStoryGallery(stories);

		await window.mount({ story: "components/card/Card" });

		await expect(window.mount({ story: "missing/story" })).rejects.toThrow(
			"Unknown component story: missing/story",
		);
		await expect(window.mount({ story: "toString" })).rejects.toThrow(
			"Unknown component story: toString",
		);

		expect(document.getElementById("root").textContent).toBe("Card story");
	});

	it("Throws when the gallery page has no root element", () => {
		document.body.innerHTML = "";

		expect(() => createStoryGallery(stories)).toThrow(
			"The component gallery needs a #root element.",
		);
	});

	it("Unmounts the app and starts a fresh story on the next mount", async () => {
		const setup = vi.fn();

		createStoryGallery(stories, { setup });

		await window.mount({ story: "components/button/Button", props: { label: "Button" } });

		document.querySelector("button").click();
		window.unmount();

		expect(document.getElementById("root").textContent).toBe("");

		await window.mount({ story: "components/button/Button", props: { label: "Button" } });

		expect(document.querySelector("button").textContent).toBe("Button: 0");
		expect(setup).toHaveBeenCalledTimes(2);
	});
});
