import { contract } from "./contract.js";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { once } from "node:events";
const server = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, HOST: "127.0.0.1", PORT: "31825", DB: ":memory:" },
});
function client() {
  let cookie = "";
  return async (action, fields = {}, expected = 200) => {
    const r = await fetch("http://127.0.0.1:31825/api", {
      method: "POST",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...fields }),
    });
    cookie = r.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    const d = await r.json();
    assert.equal(r.status, expected, action + " " + d.error);
    return d;
  };
}
try {
  await once(server.stdout, "data");
  const a = client(),
    b = client(),
    other = client();
  const account = { name: "Anna", id: "anna", password: "only-test-123" };
  assert.equal((await a("register", account)).me.role, "admin");
  await b("register", { ...account, name: "Boris", id: "boris" });
  const third = { ...account, id: "carol", role: "admin" };
  assert.equal((await other("register", third)).me.role, "user");
  await other("role", { target: "boris", role: "admin" }, 403);
  await a("role", { target: "anna", role: "user" }, 403);
  await a("role", { target: "boris", role: "manager" });
  assert.equal((await b("state")).me.role, "manager");
  await b("role", { target: "carol", role: "admin" }, 403);
  await b("suspend", { target: "anna", disabled: true }, 403);
  const temp = (await other("publish", { text: "test" })).posts[0].id;
  await b("moderate", { post: temp });
  await b("suspend", { target: "carol", disabled: true });
  assert.equal((await other("state")).guest, true);
  await other("publish", { text: "blocked" }, 401);
  await other("login", third, 403);
  await b("suspend", { target: "carol", disabled: false });
  await other("login", third);
  const duplicate = client();
  await duplicate("login", third);
  await other("password", {
    current: third.password,
    password: "changed-1234",
  });
  assert.equal((await duplicate("state")).guest, true);
  await duplicate("login", third, 400);
  await duplicate("login", { ...third, password: "changed-1234" });
  assert.equal((await other("state")).panel, undefined);

  await b("follow", { target: "anna" });
  const p = (await a("publish", { text: "Привет #тест", poll: ["Да", "Нет"] }))
    .posts[0];
  const post = p.id;
  await b("moderate", { post }, 403);
  await b("like", { post });
  await b("bookmark", { post });
  await b("share", { post });
  await b("publish", { reply: post, text: "Привет!" });
  await b("vote", { post, index: 1 });
  await b("vote", { post, index: 1 }, 400);
  await b("delete", { post }, 400);
  await b("message", { target: "anna", text: "Личное сообщение" });
  const d = await a("state");
  assert.equal(d.me.notifications.length, 4);
  assert.equal(d.messages[0].text, "Личное сообщение");
  assert.equal(d.posts[0].reply, post);
  assert.deepEqual(d.posts[1].counts, [0, 1]);
  assert.equal(d.posts[1].choice, undefined);
  assert.equal((await other("state")).messages.length, 0);
  await a("block", { target: "boris" });
  await b("message", { target: "anna", text: "test" }, 400);
  await a("role", { target: "boris", role: "user" });
  await b("suspend", { target: "carol", disabled: true }, 403);
  await a("logout");
  assert.equal((await a("state")).guest, true);
  await a("login", account);
  await a("delete", { post });
  await contract("http://127.0.0.1:31825");
  console.log(
    "OK: accounts, follows, posts, votes, replies, alerts, chats, access control",
  );
} finally {
  server.kill();
}
