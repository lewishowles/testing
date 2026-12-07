# `@lewishowles/testing/playwright`

Playwright config presets and component testing guidance.

## Requirements

- `@playwright/test` 1.65.2 or later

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

The gallery page served by your dev server finds `*.story.*` files and renders a story. The built-in `mount(storyId, props)` fixture in `@playwright/test` opens the project's `baseURL`, calls `window.mount` with the story ID and props, and returns a Locator for the gallery root with `update(props)` and `unmount()` methods.

Earlier versions of this package exported `createMount` and `slotSvg` for Playwright's experimental Vue component testing package. Playwright removed the experimental component testing packages after 1.62. To migrate, move slots into a story, with one export per composition. Put plugins and other app-wide setup in the gallery's `window.mount` or a story decorator, and pass plain serialisable props as the second argument to `mount`.

Serve a gallery page from your project's dev server. The gallery implements `window.mount({ story, props })` and `window.unmount()` to render into a `#root` element. Point the component test project's `baseURL` at that page. `npx playwright init-skills` installs Playwright's `playwright-component-testing` skill, which can build the gallery; see [Playwright's component testing guide](https://playwright.dev/docs/test-components).

```js
import { defineConfig, devices } from "@playwright/test";
import { sharedUse } from "@lewishowles/testing/playwright";

export default defineConfig({
	projects: [
		{
			name: "components",
			testDir: "./tests/components",
			use: {
				...devices["Desktop Chrome"],
				...sharedUse,
				baseURL: "http://localhost:5173/playwright/gallery/index.html",
				serviceWorkers: "block",
				reuseContext: true,
			},
		},
	],
	webServer: {
		command: "npm run dev",
		url: "http://localhost:5173/playwright/gallery/index.html",
		reuseExistingServer: !process.env.CI,
	},
});
```

For a Vue component, export a story beside the component:

```js
// src/components/my-button.story.js
import { defineComponent, h } from "vue";
import MyButton from "./my-button.vue";

export const Save = defineComponent(() => () => h(MyButton, { label: "Save" }));
```

The story ID is the file path under `src/` without the `.story.*` extension, followed by the export name: `components/my-button/Save`.

Mount it by its story ID in a component test:

```js
import { expect, test } from "@playwright/test";

test("shows the save button", async ({ mount }) => {
	const component = await mount("components/my-button/Save");

	await expect(component.getByRole("button", { name: "Save" })).toBeVisible();
});
```
