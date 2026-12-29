import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
export async function contract(url) {
  let token;
  async function run(path, method = "GET", body, status = 200) {
    const r = await fetch(url + "/api" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const d = await r.json();
    assert.equal(r.status, status, path + " " + d.error);
    return d;
  }
  const email = randomUUID() + "@example.com",
    password = randomUUID();
  const a = await run(
    "/auth/register",
    "POST",
    { email, password, name: "Тест" },
    201,
  );
  token = a.accessToken;
  assert.equal((await run("/auth/me")).email, email);
  const pair = await run("/auth/refresh", "POST", {
    refreshToken: a.refreshToken,
  });
  token = pair.accessToken;
  const p = await run("/posts", "POST", { content: "test" }, 201);
  const path = "/posts/" + p.id;
  await run(path, "PUT", { content: "edit" });
  assert.equal((await run(path)).content, "edit");
  for (const method of ["POST", "POST", "DELETE"])
    assert.equal(
      (await run(path + "/like", method)).likesCount,
      method === "POST" ? 1 : 0,
    );
  const c = await run(path + "/comments", "POST", { content: "reply" }, 201);
  const cp = "/comments/" + c.id;
  await run(cp, "PUT", { content: "edited" });
  assert.equal((await run(cp)).content, "edited");
  assert.equal((await run(path + "/comments")).length, 1);
  assert.equal(
    (await run("/posts")).find((x) => x.id === p.id).commentsCount,
    1,
  );
  await run(cp, "DELETE");
  await run(path, "DELETE");
  await run(path, "GET", null, 404);
  assert.equal(
    (await run("/auth/login", "POST", { email, password })).user.id,
    a.user.id,
  );
  console.log("REST OK", url);
}
