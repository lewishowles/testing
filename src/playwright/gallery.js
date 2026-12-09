import { createApp, h, nextTick, shallowRef } from "vue";

/**
 * Install the browser hooks used by Playwright's component mount fixture.
 *
 * @param  {object}  stories
 *     Lazy story modules keyed by their paths under /src.
 * @param  {object}  options
 *     An optional setup(app) that prepares each new gallery app.
 *
 * @throws  {Error}
 *     When the gallery page has no #root element.
 */
export function createStoryGallery(stories, options = {}) {
	// Project setup called before each new app mounts.
	const { setup } = options;
	// The page element where Playwright expects each story to render.
	const root = document.getElementById("root");

	if (!root) {
		throw new Error("The component gallery needs a #root element.");
	}

	// Story loaders keyed by the IDs passed to Playwright's mount fixture.
	const storyLoaders = new Map(
		Object.entries(stories).map(([path, load]) => [getStoryId(path), load]),
	);

	// The component currently shown by the gallery app.
	const currentStory = shallowRef(null);
	// The props supplied for the current story.
	const currentProps = shallowRef({});

	// The story on screen; its ID keys the vnode so a new story starts fresh.
	let currentStoryId;
	// The Vue app lives until Playwright asks the gallery to unmount.
	let app;

	// The app root reacts to story and prop changes without recreating the app.
	const gallery = {
		/**
		 * Render the selected story, if one has been mounted.
		 *
		 * @returns  {import("vue").VNode|null}
		 *     The story vnode or an empty page.
		 */
		render() {
			return currentStory.value
				? h(currentStory.value, { ...currentProps.value, key: currentStoryId })
				: null;
		},
	};

	/**
	 * Show a story and resolve after Vue has rendered it.
	 *
	 * @param  {object}  params
	 *     The story ID and props passed by Playwright.
	 *
	 * @returns  {Promise<void>}
	 *     Resolves after the new story or props are on screen.
	 */
	async function mount(params) {
		// Playwright's story ID and props for this mount call.
		const { props = {}, story: storyId } = params;

		if (storyId === currentStoryId && app) {
			currentProps.value = props;

			await nextTick();

			return;
		}

		// A missing story must leave the currently mounted story intact.
		const story = await loadStory(storyId);

		currentStoryId = storyId;
		currentStory.value = story;
		currentProps.value = props;

		if (!app) {
			// A new app receives project setup before its first render.
			const nextApp = createApp(gallery);

			await setup?.(nextApp);

			nextApp.mount(root);

			app = nextApp;

			return;
		}

		await nextTick();
	}

	/**
	 * Load the component matching a Playwright story ID.
	 *
	 * @param  {string}  storyId
	 *     The requested path-derived story ID.
	 *
	 * @throws  {Error}
	 *     When no story matches the requested ID.
	 *
	 * @returns  {Promise<import("vue").Component>}
	 *     The Vue component from the story module.
	 */
	async function loadStory(storyId) {
		// The lazy loader for the requested story ID.
		const load = storyLoaders.get(storyId);

		if (!load) {
			throw new Error(`Unknown component story: ${storyId}`);
		}

		// The story module loaded from the project's source tree.
		const storyModule = await load();

		return storyModule.default;
	}

	/**
	 * Remove the current story and its Vue app.
	 */
	function unmount() {
		app?.unmount();
		app = undefined;
		currentStoryId = undefined;
		currentStory.value = null;
		currentProps.value = {};
	}

	window.mount = mount;
	window.unmount = unmount;
}

/**
 * Convert a /src story path into the ID used by Playwright specs.
 *
 * @param  {string}  path
 *     The path supplied by the project's import.meta.glob call.
 *
 * @returns  {string}
 *     The path without its /src prefix and .story.vue suffix.
 */
function getStoryId(path) {
	return path.replace(/^\/src\//, "").replace(/\.story\.vue$/, "");
}
