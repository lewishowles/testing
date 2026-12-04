import { describe, expect, test } from "vite-plus/test";
import { defineComponent, h } from "vue";
import { createMount } from "./create-mount.js";
import { setupVueMounting } from "./setup-vue-tests.js";

describe("setupVueMounting", () => {
	// Counts component unmounts across tests. This is a plain counter because
	// Vitest 5 clears mock call history between tests.
	let unmountCount = 0;

	setupVueMounting();

	test("the alias installs lookups and matchers", () => {
		const mount = createMount(
			defineComponent({
				/**
				 * Counts each removal so the next test can check the cleanup
				 * ran.
				 */
				unmounted() {
					unmountCount += 1;
				},
				/**
				 * Renders an element for the alias lookup and matcher checks.
				 *
				 * @returns  {object}
				 *     The rendered test node.
				 */
				render() {
					return h("div", { "data-test": "example", title: "Example" });
				},
			}),
		);

		const wrapper = mount();
		const element = wrapper.getByData("example");

		expect(wrapper.getAllByData("example")).toHaveLength(1);
		expect(element).toExist();
		expect(element).toHaveAttribute("title", "Example");
	});

	test("the alias unmounts wrappers after each test", () => {
		expect(unmountCount).toBe(1);
	});
});
