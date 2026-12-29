import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Link2,
  House,
  UserRound,
  Heart,
  MessageCircle,
  Trash2,
  Pencil,
  LogOut,
  ArrowUpRight,
  ArrowLeft,
  RefreshCw,
  Send,
} from "lucide-react";
import { api, base, remember, active, logout } from "./client.js";
import { PasswordForm } from "./Accounts.jsx";
import { people, stories } from "./news.js";
import "./style.css";
const stamp = (x) =>
  new Date(x).toLocaleString("ru", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const score = (p) => p.likesCount + p.commentsCount;
function Avatar({ name }) {
  return (
    <i style={{ "--h": 190 + (name.charCodeAt(0) % 107) }}>
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((x) => x[0])
        .join("")
        .toUpperCase()}
    </i>
  );
}
function Form({
  focus = false,
  value = "",
  limit = 280,
  submit,
  label = "Опубликовать",
  cancel,
  placeholder = "Что нового?",
}) {
  const [text, set] = useState(value),
    [busy, B] = useState(false);
  const n = Array.from(text.trim()).length;
  return (
    <form
      className="compose"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!n || busy || n > limit) return;
        B(true);
        try {
          if (await submit(text.trim())) set("");
        } finally {
          B(false);
        }
      }}
    >
      <textarea
        autoFocus={focus}
        rows={limit === 280 ? 2 : 1}
        aria-label={placeholder}
        placeholder={placeholder}
        value={text}
        onChange={(e) => set(e.target.value)}
      />
      <section>
        {cancel && (
          <button type="button" onClick={cancel}>
            Отмена
          </button>
        )}
        <span />
        <small className={n > limit ? "red" : ""}>
          {n} / {limit}
        </small>
        <button className="primary" disabled={!n || n > limit || busy}>
          {label}
          <Send />
        </button>
      </section>
    </form>
  );
}
function Auth({ reg, onLogin, tell }) {
  const [busy, B] = useState(false);
  return (
    <article className="auth">
      <h2>{reg ? "Регистрация" : "Вход в Твабугу"}</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const { name, email, password, again } = Object.fromEntries(
            new FormData(e.target),
          );
          if (
            reg &&
            (password !== again ||
              new TextEncoder().encode(password).length > 72)
          )
            return tell(
              password !== again
                ? "Пароли не совпадают"
                : "Пароль длиннее 72 байт",
            );
          B(true);
          try {
            const d = await api(
              reg ? "/auth/register" : "/auth/login",
              "POST",
              reg ? { name, email, password } : { email, password },
            );
            remember(d);
            onLogin(d.user);
          } catch (e) {
            tell(e.message);
          } finally {
            B(false);
          }
        }}
      >
        {reg && (
          <label>
            Имя
            <input name="name" autoComplete="name" required maxLength={100} />
          </label>
        )}
        <label>
          {reg || base ? "Электронная почта" : "Почта или прежний логин"}
          <input
            name="email"
            type={reg || base ? "email" : "text"}
            autoCapitalize="none"
            autoComplete="username"
            required
          />
        </label>
        <label>
          Пароль
          <input
            name="password"
            type="password"
            autoComplete={reg ? "new-password" : "current-password"}
            minLength={6}
            placeholder={reg ? "Минимум 6 символов" : ""}
            required
          />
        </label>
        {reg && (
          <label>
            Повторите пароль
            <input
              name="again"
              type="password"
              autoComplete="new-password"
              required
            />
          </label>
        )}
        <button disabled={busy} className="primary">
          {reg ? "Создать аккаунт" : "Войти"}
        </button>
      </form>
      <a href={reg ? "#login" : "#register"}>
        {reg ? "Уже есть аккаунт? Войти" : "Зарегистрироваться"}
      </a>
    </article>
  );
}
function Card({
  item: p,
  me,
  reload,
  tell,
  comment = false,
  detail = false,
  back,
}) {
  const [editing, E] = useState(false),
    [comments, C] = useState(null),
    [busy, B] = useState(false);
  const path = (comment ? "/comments/" : "/posts/") + p.id;
  const isMine = me && p.authorId === me.id;
  const key = "heart:" + base + ":" + me?.id + ":" + p.id;
  const liked = p.liked ?? localStorage.getItem(key) === "1";
  async function change(method, content) {
    try {
      await api(path, method, content ? { content } : undefined);
      E(false);
      if (detail && method === "DELETE") {
        back();
        await reload(true);
        return true;
      }
      await reload();
      return true;
    } catch (e) {
      tell(e.message);
    }
  }
  async function load() {
    try {
      C(await api(path + "/comments"));
    } catch (e) {
      tell(e.message);
    }
  }
  async function sync() {
    await Promise.all([load(), reload()]);
  }
  useEffect(() => {
    C(null);
    E(false);
    if (detail) load();
  }, [me?.id, detail, p.id]);
  const Element = comment ? "div" : "article";
  return (
    <Element
      className={comment ? "comment" : detail ? "post detail" : "post summary"}
      onClick={(e) => {
        if (
          !detail &&
          !comment &&
          !editing &&
          !e.target.closest("button,a,form,.discussion") &&
          !window.getSelection()?.toString()
        )
          location.hash = "post/" + p.id;
      }}
      id={(comment ? "comment" : "post") + p.id}
    >
      <section>
        <Avatar name={p.author.name} />
        <div className="who">
          <b>{p.author.name}</b>
          <small>
            {detail
              ? new Date(p.createdAt).toLocaleString("ru", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : stamp(p.createdAt)}
            {detail && p.updatedAt && p.updatedAt !== p.createdAt
              ? " · изменено"
              : ""}
          </small>
        </div>
        <span />
        {isMine && (
          <>
            <button title="Редактировать" onClick={() => E(!editing)}>
              <Pencil />
            </button>
            <button
              title="Удалить"
              onClick={() => {
                if (
                  confirm(
                    comment
                      ? "Удалить комментарий?"
                      : "Удалить пост и комментарии?",
                  )
                )
                  change("DELETE");
              }}
            >
              <Trash2 />
            </button>
          </>
        )}
      </section>
      {editing ? (
        <Form
          value={p.content}
          limit={comment ? 1000 : 280}
          cancel={() => E(false)}
          label="Сохранить"
          submit={(x) => change("PUT", x)}
        />
      ) : (
        <p>{p.content}</p>
      )}
      {p.image && (
        <img className="media" alt="Вложение к посту" src={p.image} />
      )}
      {p.source && <Source url={p.source} />}
      {!comment && (
        <>
          <section className="actions">
            <button
              title={liked ? "Убрать лайк" : "Нравится"}
              disabled={busy}
              className={liked ? "red" : ""}
              onClick={async () => {
                if (!me) {
                  location.hash = "login";
                  return;
                }
                B(true);
                try {
                  await api(path + "/like", liked ? "DELETE" : "POST");
                  localStorage.setItem(key, liked ? "0" : "1");
                  await reload();
                } catch (e) {
                  tell(e.message);
                } finally {
                  B(false);
                }
              }}
            >
              <Heart fill={liked ? "currentColor" : "none"} />
              {p.likesCount}
            </button>
            <button
              title="Комментарии"
              aria-expanded={comments !== null}
              onClick={() => {
                if (!detail) return comments ? C(null) : load();
                if (!comments) return load();
                const node = document.querySelector(".discussion");
                node?.scrollIntoView({ behavior: "smooth", block: "center" });
                node?.querySelector("textarea")?.focus({ preventScroll: true });
              }}
            >
              <MessageCircle />
              {p.commentsCount}
            </button>
            <span />
            {!detail ? (
              <a className="more" href={"#post/" + p.id}>
                Подробнее <ArrowUpRight />
              </a>
            ) : (
              <button
                title="Скопировать ссылку"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(location.href);
                    tell("Ссылка скопирована");
                  } catch {
                    prompt("Ссылка на пост", location.href);
                  }
                }}
              >
                <Link2 />
                Поделиться
              </button>
            )}
          </section>
          {detail && !comments && (
            <button onClick={load}>Загрузить комментарии</button>
          )}
          {comments && (
            <div className="discussion">
              {detail && <h3>Комментарии · {comments.length}</h3>}
              {comments.map((c) => (
                <Card
                  key={c.id}
                  item={c}
                  me={me}
                  comment
                  tell={tell}
                  reload={sync}
                />
              ))}
              {!comments.length && <small>Пока нет комментариев</small>}
              {me ? (
                <Form
                  limit={1000}
                  placeholder="Ваш комментарий"
                  label="Отправить"
                  submit={async (content) => {
                    try {
                      await api(path + "/comments", "POST", { content });
                      await sync();
                      return true;
                    } catch (e) {
                      tell(e.message);
                    }
                  }}
                />
              ) : (
                <a href="#login">Войти, чтобы ответить</a>
              )}
            </div>
          )}
        </>
      )}
    </Element>
  );
}
function Source({ url }) {
  return (
    <a className="source" href={url} target="_blank" rel="noreferrer">
      Источник <ArrowUpRight />
    </a>
  );
}
function People() {
  const [all, A] = useState(false);
  return (
    <article className="people">
      <h3>Люди и гости Алабуги</h3>
      {people.slice(0, all ? people.length : 4).map(([name, job, url]) => (
        <a key={name} href={url} target="_blank" rel="noreferrer">
          <Avatar name={name} />
          <div>
            <b>{name}</b>
            <small>{job}</small>
          </div>
        </a>
      ))}
      <button onClick={() => A(!all)}>
        {all ? "Свернуть" : "Все " + people.length + " человек"}
      </button>
    </article>
  );
}
function PostPage({ route, me, reload, tell, back }) {
  const [item, setItem] = useState(null),
    [error, setError] = useState("");
  const [kind, id] = route.split("/");
  const story =
    kind === "story" && base && /^\d+$/.test(id) ? stories[Number(id)] : null;
  async function fetchItem() {
    if (story) return;
    if (kind !== "post" || !/^\w+$/.test(id)) return setError("Пост не найден");
    try {
      const row = await api("/posts/" + id);
      setItem(row);
      setError("");
    } catch (e) {
      setError(e.status === 404 ? "Запись удалена или недоступна" : e.message);
    }
  }
  useEffect(() => {
    fetchItem();
  }, [route]);
  return (
    <>
      <section className="title">
        <button title="Назад" onClick={back}>
          <ArrowLeft />
        </button>
        <h2>Публикация</h2>
      </section>
      {story ? (
        <article className="detail">
          <b>Редакция Твабуги</b>
          <p>{story[0]}</p>
          <Source url={story[1]} />
        </article>
      ) : error ? (
        <article>
          {error}
          <button onClick={fetchItem}>Повторить</button>
        </article>
      ) : item ? (
        <Card
          item={item}
          detail
          me={me}
          tell={tell}
          back={back}
          reload={async (deleted) => {
            await Promise.all([reload(), deleted ? null : fetchItem()]);
          }}
        />
      ) : (
        <center>Загрузка…</center>
      )}
    </>
  );
}
function App() {
  const [route, R] = useState(location.hash.slice(1) || "feed"),
    [posts, P] = useState([]),
    [me, M] = useState(null),
    [ready, D] = useState(false),
    [error, T] = useState(""),
    [writing, setWriting] = useState(false),
    [offline, O] = useState(false);
  const profile = route === "profile",
    auth = route === "login" || route === "register" || (!me && profile);
  function tell(x) {
    T(x);
    if (!active()) M(null);
  }
  async function reload() {
    try {
      P(await api("/posts"));
      O(false);
    } catch (e) {
      O(true);
      tell(e.message);
    }
  }
  useEffect(() => {
    const positions = new Map();
    function hash(event) {
      const previous = new URL(event.oldURL).hash.slice(1) || "feed";
      const next = location.hash.slice(1) || "feed";
      if (next.startsWith("post/") || next.startsWith("story/")) {
        positions.set(previous, window.scrollY);
        history.replaceState({ from: previous }, "", location.href);
      }
      R(location.hash.slice(1) || "feed");
      T("");

      setWriting(false);
      requestAnimationFrame(() =>
        scrollTo(
          0,
          previous.startsWith("post/") || previous.startsWith("story/")
            ? positions.get(next) || 0
            : 0,
        ),
      );
    }
    addEventListener("hashchange", hash);
    Promise.all([
      reload(),
      active()
        ? api("/auth/me")
            .then(M)
            .catch((e) => tell(e.message))
        : null,
    ]).finally(() => D(true));
    return () => removeEventListener("hashchange", hash);
  }, []);
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => T(""), 4200);
    return () => clearTimeout(t);
  }, [error]);
  async function changePassword(args) {
    try {
      await api("/auth/password", "POST", args);
      return true;
    } catch (e) {
      tell(e.message);
      return false;
    }
  }
  async function publish(content) {
    try {
      await api("/posts", "POST", { content });
      setWriting(false);
      tell("Пост опубликован");
      await reload();
      return true;
    } catch (e) {
      tell(e.message);
    }
  }
  const shown = profile ? posts.filter((x) => x.authorId === me?.id) : posts;
  const top = [...posts].sort((a, b) => score(b) - score(a)).slice(0, 5);
  const detail = route.startsWith("post/") || route.startsWith("story/");
  function back() {
    if (history.state?.from) history.back();
    else location.hash = "feed";
  }
  function jump(id) {
    location.hash = "post/" + id;
  }
  return (
    <>
      <header>
        <div className="bar">
          <a href="#feed" className="brand">
            <img src="/logo.svg" alt="" />
            Твабуга
          </a>
          <nav>
            <a href="#feed" className={route === "feed" ? "current" : ""}>
              <House />
              Лента
            </a>
            <a href="#profile" className={profile ? "current" : ""}>
              <UserRound />
              Профиль
            </a>
          </nav>
          <span />
          {me ? (
            <a href="#profile" title={me.name}>
              <Avatar name={me.name} />
            </a>
          ) : (
            <a className="enter" href="#login">
              Войти
            </a>
          )}
        </div>
      </header>
      {error && (
        <button className="toast" onClick={() => T("")}>
          {error}
        </button>
      )}
      {!ready ? (
        <center>Загрузка…</center>
      ) : auth ? (
        <Auth
          key={route}
          reg={route === "register"}
          tell={tell}
          onLogin={(u) => {
            M(u);
            location.hash = "feed";
            reload();
          }}
        />
      ) : (
        <div className="layout">
          <main>
            {detail ? (
              <PostPage key={route} {...{ route, me, reload, tell, back }} />
            ) : (
              <>
                {profile ? (
                  <article className="profile">
                    <section>
                      <Avatar name={me.name} />
                      <div className="who">
                        <b>{me.name}</b>
                        <small>{me.email || "@" + me.id}</small>
                      </div>
                      <span />
                      <button
                        onClick={async () => {
                          try {
                            await logout();
                          } catch {}
                          M(null);
                          P([]);
                          location.hash = "feed";
                          await reload();
                        }}
                      >
                        <LogOut />
                        Выйти
                      </button>
                    </section>
                    <div className="profileTools">
                      <button
                        className="primary create"
                        aria-expanded={writing}
                        aria-controls="new-post"
                        onClick={() => setWriting(!writing)}
                      >
                        Создать пост ✏️
                      </button>
                      {!base && (
                        <PasswordForm run={changePassword} tell={tell} />
                      )}
                    </div>
                    {writing && (
                      <div id="new-post">
                        <Form
                          submit={publish}
                          cancel={() => setWriting(false)}
                          focus
                        />
                      </div>
                    )}
                  </article>
                ) : me ? null : (
                  <article className="welcome">
                    <b>Твабуга</b>
                    <p>
                      Войдите, чтобы писать посты, комментировать и ставить
                      лайки.
                    </p>
                    <section>
                      <a className="primary" href="#login">
                        Войти
                      </a>
                      <a href="#register">Регистрация</a>
                    </section>
                  </article>
                )}
                <section className="title">
                  <h2>{profile ? "Мои публикации" : "Лента"}</h2>
                  <span />
                  <button onClick={reload} title="Обновить">
                    <RefreshCw />
                  </button>
                </section>
                {offline && (
                  <article>
                    Нет связи с сервером.{" "}
                    <button onClick={reload}>Повторить</button>
                  </article>
                )}
                {!shown.length && !offline && (
                  <article>Пока нет публикаций</article>
                )}
                {shown.map((p) => (
                  <div key={p.id}>
                    <Card item={p} me={me} reload={reload} tell={tell} />
                  </div>
                ))}
                {base && !profile && (
                  <>
                    <h2>Из открытых источников</h2>
                    {stories.map(([text, url], index) => (
                      <article key={url + text}>
                        <b>Редакция Твабуги</b>
                        <p>{text}</p>
                        <section>
                          <Source url={url} />
                          <span />
                          <a href={"#story/" + index}>Подробнее ↗</a>
                        </section>
                      </article>
                    ))}
                  </>
                )}
              </>
            )}
          </main>
          <aside>
            <article className="ranking">
              <h3>Самые популярные</h3>
              {top.map((p, i) => (
                <button key={p.id} onClick={() => jump(p.id)}>
                  <strong>{i + 1}</strong>
                  <div>
                    <b>{p.author.name}</b>
                    <div>{p.content || "Вложение"}</div>
                    <small>
                      Лайки · {p.likesCount}　Комментарии · {p.commentsCount}
                    </small>
                  </div>
                </button>
              ))}
              {!top.length && <small>Здесь появятся посты из ленты</small>}
            </article>
            <People />
          </aside>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
