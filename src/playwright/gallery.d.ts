import type { App } from "vue";

/**
 * Loads one story module on demand. The project's import.meta.glob call creates
 * these, and each module's default export is the story component.
 */
export type StoryLoader = () => Promise<unknown>;

/**
 * Options for the story gallery.
 */
export interface StoryGalleryOptions {
	/**
	 * Installs the project's CSS, plugins, stores or router on each new gallery
	 * app before it mounts. Create stores and the router inside this function
	 * so each app gets its own.
	 */
	setup?: (app: App) => void | Promise<void>;
}

/**
 * Install the browser hooks used by Playwright's component mount fixture.
 *
 * @param  stories
 *     Lazy .story.vue modules keyed by their /src paths.
 * @param  options
 *     Optional setup for each new gallery app.
 */
export declare function createStoryGallery(
	stories: Record<string, StoryLoader>,
	options?: StoryGalleryOptions,
): void;
