# `@lewishowles/testing/playwright`

Playwright config presets and component testing guidance.

## Requirements

- `@playwright/test` 1.65.2 or later
- Vite for `import.meta.glob`
- Vue

## Recipes

### Shared config recipe

Use one `configDir` value when loading `.env` and setting the snapshot directory. This keeps both paths relative to your Playwright config file, not this package.

```js
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";
import {
	chromiumProject,
	loadTestEnv,
	sharedUse,
	snapshotDir,
} from "@lewishowles/testing/playwright";

const configDir = dirname(fileURLToPath(import.meta.url));

loadTestEnv(configDir);

export default defineConfig({
	projects: [chromiumProject],
	snapshotDir: snapshotDir(configDir),
	use: {
		...sharedUse,
		baseURL: process.env.VITE_APP_URL,
	},
});
```

If a project already has local copies of these helpers, replace the local implementations with imports from this package and keep any project-specific values in the config file.

Before:

```js
const configDir = dirname(fileURLToPath(import.meta.url));

loadTestEnv(configDir);

export default defineConfig({
	snapshotDir: join(configDir, "snapshots"),
	use: {
		testIdAttribute: "data-test",
	},
});
```

After:

```js
const configDir = dirname(fileURLToPath(import.meta.url));

loadTestEnv(configDir);

export default defineConfig({
	snapshotDir: snapshotDir(configDir),
	use: {
		...sharedUse,
	},
});
```

## Exports

### `chromiumProject`

A Playwright project definition targeting Desktop Chrome. Pass it as an entry in the `projects` array of `defineConfig`.

```js
import { defineConfig } from "@playwright/test";
import { chromiumProject } from "@lewishowles/testing/playwright";

export default defineConfig({
	projects: [chromiumProject],
});
```

### `sharedUse`

Shared `use` options for Playwright E2E and component test configs. Spread into the `use` key of `defineConfig`.

Sets `testIdAttribute` to `data-test`, so `page.getByTestId("submit")` matches `data-test="submit"`.

```js
import { defineConfig } from "@playwright/test";
import { sharedUse } from "@lewishowles/testing/playwright";

export default defineConfig({
	use: { ...sharedUse },
});
```

### `loadTestEnv(configDir)`

Loads the project's `.env` file for Playwright workers. Pass `dirname(fileURLToPath(import.meta.url))` so the path resolves relative to the project root rather than this package.

Silently does nothing when `.env` is absent — in CI, environment variables come from the environment directly.

```js
import { dirname } from "node:path";
import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { loadTestEnv } from "@lewishowles/testing/playwright";

loadTestEnv(dirname(fileURLToPath(import.meta.url)));

export default defineConfig({ ... });
```

### `snapshotDir(configDir)`

Returns the absolute path to a `snapshots/` directory, resolved relative to the calling config file. Pass `dirname(fileURLToPath(import.meta.url))`.

```js
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";
import { snapshotDir } from "@lewishowles/testing/playwright";

const configDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
	snapshotDir: snapshotDir(configDir), // → /your-project/test/snapshots
});
```

## Component tests with stories

Write one Vue component per `.story.vue` file beside the component it shows. The story's default export is the component to mount. For example, `src/components/button/Button.story.vue` has the story ID `components/button/Button`: remove the leading `src/` and the `.story.vue` suffix.

```vue
<!-- src/components/button/Button.story.vue -->
<script setup>
import Button from "./Button.vue";

const props = defineProps({
	label: { type: String, default: "Save" },
});
</script>

<template>
	<Button :label="props.label" />
</template>
```

Serve a gallery page from your project's dev server. For a Vite project, place these two files under `playwright/gallery/` at the project root. The HTML page needs an element with ID `root`:

```html
<!-- playwright/gallery/index.html -->
<!doctype html>
<html lang="en">
	<head>
		<meta charset="UTF-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1.0" />
		<title>Component gallery</title>
	</head>
	<body>
		<div id="root"></div>
		<script type="module" src="/playwright/gallery/gallery.js"></script>
	</body>
</html>
```

Call `createStoryGallery` in the project, where Vite can resolve `import.meta.glob`. Pass lazy loaders for the story files under `/src/`. The optional `setup(app)` runs before each new gallery app mounts; use it for plugins and other app-wide setup. Import any CSS the stories need in this file.

```js
// playwright/gallery/gallery.js
import "/src/style.css";
import { createPinia } from "pinia";
import { createStoryGallery } from "@lewishowles/testing/playwright/gallery";

createStoryGallery(import.meta.glob("/src/**/*.story.vue"), {
	setup(app) {
		app.use(createPinia());
	},
});
```

If stories need a router, create and install it inside `setup` too. Create Pinia and the router there so a new gallery app receives new instances after unmount. `setup` may be asynchronous.

Point Playwright's `baseURL` and dev server at the gallery page. Give the tests their own port, so they never open another project that is already running on Vite's default port, 5173. If the test port is taken, the run stops with an error. The built-in `mount(storyId, props)` fixture opens that page and returns a Locator with `update(props)` and `unmount()` methods:

```js
import { defineConfig, devices } from "@playwright/test";
import { sharedUse } from "@lewishowles/testing/playwright";

// Port used only by the tests' dev server.
const testServerPort = 5199;
// Gallery page that the tests open.
const galleryUrl = `http://localhost:${testServerPort}/playwright/gallery/index.html`;

export default defineConfig({
	projects: [
		{
			name: "components",
			testDir: "./tests/components",
			use: {
				...devices["Desktop Chrome"],
				...sharedUse,
				baseURL: galleryUrl,
				serviceWorkers: "block",
				reuseContext: true,
			},
		},
	],
	webServer: {
		command: `npm run dev -- --port ${testServerPort} --strictPort`,
		url: galleryUrl,
		reuseExistingServer: false,
	},
});
```

Some Vite versions refuse to start a second dev server for the same project. If yours does, add `--bypass-lock` to the command so the tests can run while your own dev server is open.

For more on the mount fixture, see [Playwright's component testing guide](https://playwright.dev/docs/test-components).

Mount the story by its path-derived ID. Pass plain serialisable props as the second argument to `mount`:

```js
import { expect, test } from "@playwright/test";

test("shows the save button", async ({ mount }) => {
	const component = await mount("components/button/Button", { label: "Save" });

	await expect(component.getByRole("button", { name: "Save" })).toBeVisible();
});
```

The gallery keeps the Vue app until the test unmounts it:

| Action                                                | Story component             | Gallery app                 |
| ----------------------------------------------------- | --------------------------- | --------------------------- |
| First mount                                           | Created                     | Created; `setup` runs       |
| Mount the same story again, including `update(props)` | Kept; props update in place | Kept                        |
| Mount another story                                   | Replaced                    | Kept                        |
| `unmount()`                                           | Removed                     | Removed                     |
| Mount after unmount                                   | Created                     | Created; `setup` runs again |

Component state survives an update to the same story. Pinia store and router state carry over when another story is mounted in the same app. Unmount before mounting again when a test needs fresh app state.

An unknown story ID rejects the mount with `Unknown component story: <story ID>`, for example `Unknown component story: components/button/Missing`. If the gallery page has no `#root` element, `createStoryGallery` throws `The component gallery needs a #root element.`
