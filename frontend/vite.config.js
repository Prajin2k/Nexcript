import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import purgecss from "@fullhuman/postcss-purgecss";

export default defineConfig(({ command }) => ({
  plugins: [react()],
  css:
    command === "build"
      ? {
          postcss: {
            plugins: [
              purgecss({
                content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
                defaultExtractor: (content) =>
                  content.match(/[\w-/:]+(?<!:)/g) || [],
                safelist: {
                  standard: [
                    "html",
                    "body",
                    "show",
                    "active",
                    "disabled",
                    "fade",
                    "collapse",
                    "collapsing",
                  ],
                  deep: [
                    /^nx-/,
                    /^sidebar-/,
                    /^auth-/,
                    /^Toastify/,
                    /^btn-/,
                    /^text-/,
                    /^bg-/,
                    /^border-/,
                    /^spinner-/,
                    /^alert-/,
                    /^col-/,
                    /^row$/,
                    /^container/,
                    /^navbar/,
                    /^nav-/,
                    /^card/,
                    /^form-/,
                    /^badge/,
                    /^rounded/,
                    /^shadow/,
                    /^d-/,
                    /^flex-/,
                    /^justify-/,
                    /^align-/,
                    /^gap-/,
                    /^p-/,
                    /^px-/,
                    /^py-/,
                    /^pt-/,
                    /^pb-/,
                    /^ps-/,
                    /^pe-/,
                    /^m-/,
                    /^mt-/,
                    /^mb-/,
                    /^ms-/,
                    /^me-/,
                    /^w-/,
                    /^h-/,
                  ],
                  greedy: [/data-theme/],
                },
              }),
            ],
          },
        }
      : undefined,
}));
