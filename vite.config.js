import { defineConfig } from "vite-plus";
import { base, comments, lintConfig } from "@lewishowles/lint-config/layers";
import fmt from "./.oxfmtrc.json" with { type: "json" };
import oxlintrc from "./.oxlintrc.json" with { type: "json" };

export default defineConfig({
	staged: {
		"*": "vp check --fix",
	},
	fmt,
	// Vite+ reads lint settings only from this file, so the repo's own settings
	// in .oxlintrc.json are passed in alongside the shared rules.
	lint: lintConfig([base, comments], oxlintrc),
});
