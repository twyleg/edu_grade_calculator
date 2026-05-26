import { defineConfig } from "vite";

function getBasePath(): string {
  if (process.env.GITHUB_ACTIONS !== "true") {
    return "/";
  }

  const repository = process.env.GITHUB_REPOSITORY;
  const repoName = repository?.split("/")[1];

  return repoName ? `/${repoName}/` : "/";
}

export default defineConfig({
  root: "src",
  base: getBasePath(),
  build: {
    outDir: "../dist",
    emptyOutDir: true,
  },
});
