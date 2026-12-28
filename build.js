import { build } from "esbuild";
await build({
  entryPoints: ["src/App.jsx"],
  bundle: true,
  minify: true,
  outfile: "dist/app.js",
  legalComments: "eof",
});
