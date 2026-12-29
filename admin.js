import { createInterface } from "node:readline/promises";
import { spawnSync } from "node:child_process";
const input = createInterface({ input: process.stdin, output: process.stdout });
const id = (await input.question("Логин администратора без @ > "))
  .trim()
  .toLowerCase();
input.close();
if (!/^[a-z][a-z0-9_]{2,19}$/.test(id)) {
  console.error("Некорректный логин");
  process.exitCode = 1;
} else {
  const result = spawnSync(process.execPath, ["server.js", "admin", id], {
    stdio: "inherit",
  });
  process.exitCode = result.status ?? 1;
}
