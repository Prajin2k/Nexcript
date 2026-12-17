import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import React from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const indexPath = path.join(distDir, "index.html");
const appPath = path.join(distDir, "app.html");

// Provide minimal browser globals for SSR of LandingPage
if (typeof globalThis.localStorage === "undefined") {
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  };
}

const rawHtml = fs.readFileSync(indexPath, "utf8");

// Save clean noindex SPA shell as dist/app.html for auth & private routes
fs.writeFileSync(appPath, rawHtml, "utf8");

const vite = await createServer({
  root: rootDir,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
});

try {
  const { default: LandingPage } = await vite.ssrLoadModule("/src/pages/LandingPage.jsx");
  const appHtml = renderToString(
    React.createElement(
      MemoryRouter,
      { initialEntries: ["/"] },
      React.createElement(LandingPage)
    )
  );

  const prerenderedHtml = rawHtml
    .replace(
      '<meta name="robots" content="noindex, nofollow" />',
      '<meta name="robots" content="index, follow" />'
    )
    .replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);

  fs.writeFileSync(indexPath, prerenderedHtml, "utf8");
  console.log("Prerendered public landing page to dist/index.html and saved dist/app.html.");
} finally {
  await vite.close();
}
