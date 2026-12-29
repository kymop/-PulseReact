import { rest } from "./rest.js";
import { stories } from "./src/news.js";
import { createServer } from "node:http";
import { load, save } from "./database.js";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
const uid = () => randomBytes(18).toString("hex");
const user = (id, name, bio = "") => ({
  id,
  name,
  bio,
  role: "user",
  disabled: false,
  following: [],
  blocked: [],
  muted: [],
  saved: [],
  lists: [],
  notifications: [],
  read: 0,
});
const post = (by, text, minutes = 0, extras = {}) => ({
  id: uid(),
  by,
  text,
  time: Date.now() - 60000 * minutes,
  likes: [],
  shares: [],
  ...extras,
});
function seed() {
  const users = [
    user("polytech", "Алабуга Политех", "Новости кампуса и проекты студентов"),
    user("alina", "Алина Сафина", "Продуктовый дизайн • 2 курс"),
    user("tim", "Тимур Каримов", "Код, спорт и кофе"),
    user("itclub", "IT Клуб", "Сообщество разработчиков"),
  ];
  const posts = [
    post(
      "polytech",
      "Собираем команды на зимний хакатон! За сутки нужно придумать и собрать сервис для кампуса. Кто с нами? 🚀\n#хакатон",
      12,
      {
        image: "/poster.svg",
        likes: ["tim", "alina", "itclub"],
        shares: ["itclub"],
      },
    ),
    post(
      "alina",
      "Ищем фронтендера в команду. Дизайн уже есть, с нас кофе и пицца 🍕\n#ищукоманду #хакатон",
      28,
      { likes: ["tim"] },
    ),
    post("itclub", "На чём пишем фронт для хакатона? #разработка", 45, {
      poll: ["React", "Vue", "Svelte"],
      votes: { tim: 0, alina: 1 },
    }),
    post(
      "tim",
      "Кто сегодня на волейбол в 19:00? Не хватает двух человек 🏐 #спорт",
      60,
    ),
  ];
  posts.push(
    post("tim", "Я в деле! Могу взять на себя бэкенд.", 7, {
      reply: posts[0].id,
    }),
  );
  return { users, posts, messages: [], sessions: {}, auth: {} };
}
let state = load(seed);
if (!state.users.some((u) => u.editorial)) {
  const next = structuredClone(state);
  const editor = user("ed" + uid().slice(0, 8), "Редакция Твабуги");
  editor.editorial = true;
  next.users.push(editor);
  const extras = stories.map(([text, source], i) =>
    post(editor.id, text, 95 + i * 420, { source }),
  );
  next.posts = [...next.posts, ...extras].sort((a, b) => b.time - a.time);
  save(next, state);
  state = next;
}
state.posts.sort((a, b) => b.time - a.time);
if (process.argv[2] === "admin") {
  const login = process.argv[3]?.toLowerCase();
  const id = state.users.find((x) => x.email && x.email === login)?.id || login;
  const u = state.users.find(
    (u) => u.id === id && Object.hasOwn(state.auth, id),
  );
  if (!u) throw Error("Укажите ник зарегистрированного пользователя");
  const next = structuredClone(state);
  Object.assign(
    next.users.find((x) => x.id === id),
    { role: "admin", disabled: false },
  );
  next.audit.push({
    time: Date.now(),
    by: "local",
    text: "Назначен администратор",
    target: id,
  });
  save(next, state);
  console.log("Администратор @" + id);
  process.exit(0);
}
function permit(condition, message = "Недостаточно прав") {
  if (!condition) throw Object.assign(Error(message), { status: 403 });
}
function check(ok, msg = "Действие недоступно") {
  if (!ok) throw Error(msg);
}
function str(v, max) {
  check(typeof v === "string" && v.length <= max, "Проверьте длину текста");
  return v.trim();
}
function toggle(a, id) {
  if (a.includes(id)) a.splice(a.indexOf(id), 1);
  else a.push(id);
  return a.includes(id);
}
const hash = (pass, salt) => scryptSync(pass, salt, 64).toString("hex");
function api(s, b, token, res, local, modern = false) {
  const a = b.action,
    find = (id) => s.users.find((u) => u.id === id);
  let me =
    Object.hasOwn(s.sessions, token) && s.sessions[token].until > Date.now()
      ? find(s.sessions[token].id)
      : null;
  const first = Object.keys(s.auth).length === 0;
  if (a === "register" || a === "login") {
    const id = str(b.id, 20).toLowerCase();
    check(
      /^[a-z][a-z0-9_]{2,19}$/.test(id) && !Object.hasOwn(Object.prototype, id),
      "Ник от 3 до 20 символов, начните с латинской буквы",
    );
    if (a === "login") {
      const rec = s.auth[id];
      check(
        rec &&
          typeof b.password === "string" &&
          b.password.length <= 128 &&
          timingSafeEqual(
            Buffer.from(rec.hash),
            Buffer.from(hash(b.password, rec.salt)),
          ),
        "Неверный логин или пароль",
      );
      me = find(id);
      permit(!me.disabled, "Доступ к аккаунту приостановлен");
    } else {
      check(!find(id), "Ник уже занят");
      permit(
        !first || local,
        "Создайте администратора на компьютере с сервером",
      );
      me = user(id, str(b.name, modern ? 100 : 40) || id);
      if (first) me.role = "admin";
      {
        check(
          typeof b.password === "string" &&
            b.password.length >= (modern ? 6 : 8) &&
            b.password.length <= 128,
          "Пароль от 8 до 128 символов",
        );
        const salt = uid();
        s.auth[id] = { salt, hash: hash(b.password, salt) };
      }
      me.following = ["polytech", "itclub"];
      s.users.push(me);
    }
    delete s.sessions[token];
    token = uid();
    s.sessions[token] = { id, until: Date.now() + 2592000000 };
    res.setHeader(
      "Set-Cookie",
      "pulse=" + token + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000",
    );
  }
  if (a === "logout") {
    delete s.sessions[token];
    me = null;
    res.setHeader("Set-Cookie", "pulse=; Path=/; Max-Age=0");
  }
  if (!me || me.disabled) {
    if (!["state", "logout"].includes(a))
      throw Object.assign(Error("Войдите в аккаунт"), { status: 401 });
    return { guest: true, first, local };
  }
  const admin = me.role === "admin",
    staff = admin || me.role === "manager";
  const allowed = (u) => staff && u && u !== me && (admin || u.role === "user");
  function revoke(target) {
    for (const [k, v] of Object.entries(s.sessions))
      if (v.id === target && k !== token) delete s.sessions[k];
  }
  function log(text, target) {
    s.audit.push({ time: Date.now(), by: me.id, text, target });
  }

  const id = me.id,
    ok = (u) => u && !u.blocked.includes(id) && !me.blocked.includes(u.id);
  const other = find(b.target),
    get = (k) => s.posts.find((x) => x.id === k && ok(find(x.by))),
    p = get(b.post);

  if (a === "role") {
    permit(admin && other && other !== me && Object.hasOwn(s.auth, other.id));
    check(["admin", "manager", "user"].includes(b.role));
    other.role = b.role;
    log(
      "Роль → " +
        { admin: "админ", manager: "менеджер", user: "пользователь" }[b.role],
      other.id,
    );
  }
  if (a === "suspend") {
    permit(
      allowed(other) &&
        Object.hasOwn(s.auth, other.id) &&
        other.role !== "admin",
    );
    check(typeof b.disabled === "boolean");
    other.disabled = b.disabled;
    if (other.disabled) revoke(other.id);
    log(other.disabled ? "Доступ закрыт" : "Доступ восстановлен", other.id);
  }
  if (a === "password") {
    const rec = s.auth[id];
    check(
      rec &&
        typeof b.current === "string" &&
        b.current.length <= 128 &&
        timingSafeEqual(
          Buffer.from(rec.hash),
          Buffer.from(hash(b.current, rec.salt)),
        ),
      "Неверный текущий пароль",
    );
    check(
      typeof b.password === "string" &&
        b.password.length >= 8 &&
        b.password.length <= 128,
      "Пароль от 8 до 128 символов",
    );
    const salt = uid();
    s.auth[id] = { salt, hash: hash(b.password, salt) };
    revoke(id);
  }
  if (a === "moderate") {
    const item = s.posts.find((x) => x.id === b.post);
    permit(item && allowed(find(item.by)));
    s.posts = s.posts.filter((x) => x !== item && x.reply !== item.id);
    log("Удалена запись", item.by);
  }
  function notify(u, text, link) {
    if (u && u !== me && ok(u) && !u.muted.includes(id))
      u.notifications.unshift({ by: id, text, link, time: Date.now() });
  }
  if (a === "profile") {
    me.name = str(b.name, modern ? 100 : 40) || id;
    me.bio = str(b.bio, 180);
    if (b.avatar) {
      check(
        /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(b.avatar) &&
          b.avatar.length < 150000,
      );
      me.avatar = b.avatar;
    }
  }
  if (a === "follow") {
    check(ok(other) && other !== me);
    if (toggle(me.following, other.id)) notify(other, "подписался на вас");
  }
  if (a === "mute" || a === "block") {
    check(other && other !== me);
    toggle(a === "mute" ? me.muted : me.blocked, other.id);
    if (a === "block") {
      for (const [x, y] of [
        [me, other],
        [other, me],
      ])
        x.following = x.following.filter((k) => k !== y.id);
    }
  }
  if (a === "list") {
    let name = str(b.name, 35);
    check(name);
    let l = me.lists.find((l) => l.name === name);
    if (!l) {
      l = { name, ids: [] };
      me.lists.push(l);
    }
    if (other) toggle(l.ids, other.id);
  }
  if (a === "removeList") me.lists = me.lists.filter((l) => l.name !== b.name);
  if (a === "publish" || a === "edit") {
    const text = str(b.text, 280);
    if (a === "edit") {
      check(p?.by === id && text);
      p.text = text;
      p.edited = true;
    } else {
      const n = post(id, text);
      if (b.image) {
        check(
          /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(b.image) &&
            b.image.length < 1800000,
          "Слишком большое фото",
        );
        n.image = b.image;
      }
      if (b.poll) {
        check(
          Array.isArray(b.poll) && b.poll.length >= 2 && b.poll.length <= 4,
        );
        n.poll = b.poll.map((x) => str(x, 50));
        check(n.poll.every(Boolean));
        n.votes = {};
      }
      check(text || n.image || n.poll, "Введите текст");
      for (const k of ["reply", "quote"])
        if (b[k]) {
          const parent = get(b[k]);
          check(parent);
          n[k] = parent.id;
          notify(
            find(parent.by),
            k === "reply" ? "ответил вам" : "цитирует вас",
            n.id,
          );
        }
      for (const tag of new Set(text.match(/@[a-z0-9_]+/gi)))
        notify(find(tag.slice(1).toLowerCase()), "упоминает вас", n.id);
      s.posts.unshift(n);
    }
  }
  if (["like", "share", "bookmark", "delete", "vote", "pin"].includes(a)) {
    check(p, "Публикация недоступна");
    if (a === "like" || a === "share") {
      if (toggle(a === "like" ? p.likes : p.shares, id))
        notify(
          find(p.by),
          a === "like" ? "оценил запись" : "сделал репост",
          p.id,
        );
    }
    if (a === "bookmark") toggle(me.saved, p.id);
    if (a === "vote") {
      check(
        p.poll &&
          Number.isInteger(b.index) &&
          p.poll[b.index] &&
          !Object.hasOwn(p.votes, id),
      );
      p.votes[id] = b.index;
    }
    if (a === "pin" || a === "delete") {
      check(p.by === id);
      if (a === "pin") me.pin = me.pin === p.id ? null : p.id;
      else s.posts = s.posts.filter((x) => x !== p);
    }
  }
  if (a === "message") {
    check(ok(other) && other !== me);
    let text = str(b.text, 1000);
    check(text);
    s.messages.push({ by: id, to: other.id, text, time: Date.now() });
  }
  if (a === "read") me.read = Date.now();
  if (a === "seen")
    for (const m of s.messages)
      if (m.to === id && m.by === b.target) m.seen = true;
  return {
    me,
    ...(staff
      ? {
          panel: {
            accounts: s.users
              .filter((u) => Object.hasOwn(s.auth, u.id))
              .map(({ id, role, disabled }) => ({ id, role, disabled })),
            audit: s.audit.slice(-50).reverse(),
            posts: s.posts
              .filter((x) => allowed(find(x.by)))
              .map(({ id, by, text, image, time }) => ({
                id,
                by,
                text,
                image,
                time,
              })),
          },
        }
      : {}),
    users: s.users.map(({ id, name, bio, avatar, following, pin }) => ({
      id,
      name,
      bio,
      avatar,
      following,
      pin,
    })),
    posts: s.posts
      .filter((x) => ok(find(x.by)))
      .map(({ votes, ...x }) =>
        votes
          ? {
              ...x,
              choice: votes[id],
              counts: x.poll.map(
                (_, i) => Object.values(votes).filter((v) => v === i).length,
              ),
            }
          : x,
      ),
    messages: s.messages.filter(
      (m) => (m.by === id || m.to === id) && ok(find(m.by)) && ok(find(m.to)),
    ),
  };
}
const assets = {
  "/": "text/html; charset=utf-8",
  "/app.js": "text/javascript",
  "/app.css": "text/css",
  "/poster.svg": "image/svg+xml",
  "/logo.svg": "image/svg+xml",
};
createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  if (Object.hasOwn(assets, req.url)) {
    res.setHeader("Content-Type", assets[req.url]);
    return res.end(
      readFileSync("dist" + (req.url === "/" ? "/index.html" : req.url)),
    );
  }
  if (req.url.startsWith("/api/") || req.url === "/health") {
    res.setHeader("Content-Type", "application/json");
    try {
      if (
        req.headers.origin &&
        new URL(req.headers.origin).host !== req.headers.host
      )
        throw Object.assign(Error("Другой источник"), { status: 403 });
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        raw += chunk;
        check(raw.length < 20000);
      }
      const b = raw ? JSON.parse(raw) : {};
      const local =
        ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
          req.socket.remoteAddress,
        ) &&
        ["localhost", "127.0.0.1", "[::1]"].includes(
          new URL("http://" + req.headers.host).hostname,
        );
      const s = req.method === "GET" ? state : structuredClone(state);
      const result = rest(
        s,
        req.url,
        req.method,
        b,
        req.headers.authorization,
        local,
        api,
        post,
      );
      if (s !== state) {
        save(s, state);
        state = s;
      }
      res.writeHead(result.status);
      return res.end(JSON.stringify(result.body));
    } catch (e) {
      res.writeHead(e.status || 400);
      return res.end(JSON.stringify({ error: e.message }));
    }
  }
  if (req.url !== "/api" || req.method !== "POST") {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader("Content-Type", "application/json");
  try {
    check(
      req.headers["content-type"] === "application/json" &&
        (!req.headers.origin ||
          new URL(req.headers.origin).host === req.headers.host),
    );
    let raw = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      raw += chunk;
      check(raw.length < 2000000);
    }
    const b = JSON.parse(raw),
      s = b.action === "state" ? state : structuredClone(state);
    const data = api(
      s,
      b,
      req.headers.cookie?.match(/(?:^|; *)pulse=([a-f0-9]+)/)?.[1],
      res,
      ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
        req.socket.remoteAddress,
      ) &&
        ["localhost", "127.0.0.1", "[::1]"].includes(
          new URL("http://" + req.headers.host).hostname,
        ),
    );
    if (s !== state) {
      save(s, state);
      state = s;
    }
    res.end(JSON.stringify(data));
  } catch (e) {
    res.writeHead(e.status || 400);
    res.end(JSON.stringify({ error: e.message }));
  }
}).listen(
  Number(process.env.PORT || 3000),
  process.env.HOST || "127.0.0.1",
  () =>
    console.log(
      "Твабуга запущена • http://localhost:" + (process.env.PORT || 3000),
    ),
);
