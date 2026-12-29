import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const files = {
  "/": "text/html; charset=utf-8",
  "/app.css": "text/css",
  "/app.js": "text/javascript",
  "/logo.svg": "image/svg+xml",
  "/poster.svg": "image/svg+xml",
};
const base = new URL(process.env.API_URL || "http://localhost:3000");
if (!["http:", "https:"].includes(base.protocol))
  throw Error("Проверьте API_URL");
createServer((req, res) => {
  if (!Object.hasOwn(files, req.url)) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader("Content-Type", files[req.url]);
  res.setHeader("Cache-Control", "no-store");
  const body = readFileSync(
    "dist" + (req.url === "/" ? "/index.html" : req.url),
    "utf8",
  );
  res.end(
    req.url === "/"
      ? body.replace(
          "<head>",
          '<head><meta name="api" content="' + base.origin + '">',
        )
      : body,
  );
}).listen(5173, "127.0.0.1", () =>
  console.log("Твабуга • http://127.0.0.1:5173 • API " + base.origin),
);
