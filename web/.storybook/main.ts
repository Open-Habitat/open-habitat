import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.@(ts|tsx)"],
  addons: ["@storybook/addon-a11y"],
  framework: "@storybook/react-vite",
  // The shell worker precaches the app's own index.html; Storybook's bundle
  // is a different document and is never installed as the app.
  viteFinal: (vite) => ({
    ...vite,
    plugins: (vite.plugins ?? [])
      .flat(Infinity)
      .filter(
        (plugin) =>
          !(plugin && typeof plugin === "object" && "name" in plugin) ||
          plugin.name !== "shell-worker",
      ),
  }),
};
export default config;
