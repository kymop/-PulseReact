import { randomBytes } from "node:crypto";
function requireThat(ok, status, message) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
const token = () => randomBytes(32).toString("hex");
export function rest(s, path, method, b, authorization, local, api, post) {
  const is = (verb) => method === verb;
  const get = is("GET");
  const done = (body, status = 200) => ({ body, status });
  const find = (id) => s.users.find((u) => u.id === id);
  const safe = ({ id, name, email, role }) => ({ id, name, email, role });
  const session = (k) =>
    Object.hasOwn(s.sessions, k) && s.sessions[k].until > Date.now()
      ? find(s.sessions[k].id)
      : null;
  const access = "a:" + String(authorization || "").replace(/^Bearer /, "");
  const me = authorization?.startsWith("Bearer ") ? session(access) : null;
  function issue(u) {
    const accessToken = token(),
      refreshToken = token();
    s.sessions["a:" + accessToken] = { id: u.id, until: Date.now() + 3600000 };
    s.sessions["r:" + refreshToken] = {
      id: u.id,
      until: Date.now() + 604800000,
    };
    return { accessToken, refreshToken };
  }
  if (path === "/health" && get) return done({ status: "OK" });
  if (path === "/api/auth/refresh" && is("POST")) {
    requireThat(typeof b.refreshToken === "string", 400, "Нет refreshToken");
    const k = "r:" + b.refreshToken,
      u = session(k);
    requireThat(u && !u.disabled, 401, "Войдите снова");
    delete s.sessions[k];
    return done(issue(u));
  }
  if (is("POST") && ["/api/auth/login", "/api/auth/register"].includes(path)) {
    const reg = path.endsWith("register");
    const email =
      typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
    const existing = s.users.find(
      (u) => u.email === email || (!u.email && u.id === email),
    );
    let id = existing?.id;
    if (reg) {
      requireThat(
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
          email.length <= 254 &&
          typeof b.name === "string" &&
          b.name.trim() &&
          b.name.trim().length <= 100,
        400,
        "Проверьте имя и почту",
      );
      requireThat(!existing, 409, "Почта уже занята");
      requireThat(
        typeof b.password === "string" &&
          b.password.length >= 6 &&
          Buffer.byteLength(b.password) <= 72,
        400,
        "Пароль от 6 символов до 72 байт",
      );
      id = "u" + token().slice(0, 10);
    } else requireThat(existing, 401, "Неверная почта или пароль");
    let tmp;
    try {
      api(
        s,
        {
          action: reg ? "register" : "login",
          id,
          name: b.name,
          password: b.password,
        },
        undefined,
        {
          setHeader: (_, v) => {
            tmp = v.split(";")[0].slice(6);
          },
        },
        local,
        true,
      );
    } catch (e) {
      if (!reg && !e.status)
        requireThat(false, 401, "Неверная почта или пароль");
      throw e;
    }
    delete s.sessions[tmp];
    const u = find(id);
    if (reg) u.email = email;
    return done({ user: safe(u), ...issue(u) }, reg ? 201 : 200);
  }
  if (!get || path.startsWith("/api/auth/") || path === "/api/manage")
    requireThat(me && !me.disabled, 401, "Войдите в аккаунт");
  if (path === "/api/auth/me" && get) return done(safe(me));
  if (path === "/api/auth/logout" && is("POST")) {
    delete s.sessions[access];
    const k = "r:" + b.refreshToken;
    if (session(k) === me) delete s.sessions[k];
    return done({ ok: true });
  }
  if (path === "/api/manage") {
    const action = get ? "state" : b.action;
    requireThat(
      ["state", "moderate", "role", "suspend", "password"].includes(action),
      400,
      "Недоступно",
    );
    const { panel, users } = api(s, { ...b, action }, access, null, local);
    return done({ panel, users: users.map(({ id, name }) => ({ id, name })) });
  }
  const match = path.match(
    /^\/api\/(posts|comments)(?:\/([a-z0-9]+))?(?:\/(comments|like))?$/,
  );
  requireThat(match, 404, "Не найдено");
  const [, kind, id, sub] = match;
  const comment = kind === "comments";
  const p = id && s.posts.find((x) => x.id === id && !!x.reply === comment);
  requireThat(
    (!id || p) && (!comment || (id && !sub)),
    404,
    "Запись не найдена",
  );
  const comments = (k) => s.posts.filter((x) => x.reply === k);
  function dto(x) {
    const u = find(x.by);
    return {
      id: x.id,
      authorId: x.by,
      author: { id: u.id, name: u.name },
      content: x.text,
      createdAt: new Date(x.time),
      updatedAt: new Date(x.updated || x.time),
      ...(x.reply
        ? { postId: x.reply }
        : {
            likesCount: x.likes.length,
            commentsCount: comments(x.id).length,
            liked: x.likes.includes(me?.id),
            image: x.image,
            source: x.source,
          }),
    };
  }
  const body = (limit) => {
    const t = typeof b.content === "string" ? b.content.trim() : "";
    requireThat(
      t && Array.from(t).length <= limit,
      400,
      "Проверьте длину текста",
    );
    return t;
  };
  if (sub === "like") {
    requireThat(is("POST") || is("DELETE"), 405, "Недоступно");
    p.likes = p.likes.filter((k) => k !== me.id);
    if (is("POST")) p.likes.push(me.id);
    return done({ likesCount: p.likes.length });
  }
  if (!id || sub === "comments") {
    if (get)
      return done(
        (id ? comments(id).reverse() : s.posts.filter((x) => !x.reply)).map(
          dto,
        ),
      );
    requireThat(is("POST"), 405, "Недоступно");
    const item = post(me.id, body(id ? 1000 : 280), 0, id ? { reply: id } : {});
    s.posts.unshift(item);
    return done(dto(item), 201);
  }
  if (get) return done(dto(p));
  requireThat(p.by === me.id, 403, "Можно менять только свои записи");
  if (is("PUT")) {
    p.text = body(comment ? 1000 : 280);
    p.updated = Date.now();
    return done(dto(p));
  }
  requireThat(is("DELETE"), 405, "Недоступно");
  s.posts = s.posts.filter((x) => x.id !== id && x.reply !== id);
  return done({ message: "Удалено" });
}
