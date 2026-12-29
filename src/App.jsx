import { Login, Panel, PasswordForm, roles } from "./Accounts.jsx";
import { ShieldCheck } from "lucide-react";
import React, { useState as state, useEffect as effect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Search,
  Bell,
  Mail,
  Bookmark,
  UserRound,
  List,
  Settings,
  Heart,
  Repeat2,
  MessageCircle,
  Upload,
  ImagePlus,
  ChartColumn,
  Send,
  X,
  ArrowLeft,
  Plus,
  Ellipsis,
  Feather,
  SquarePen,
  Check,
  Quote,
  Sun,
  Moon,
  BadgeCheck,
} from "lucide-react";
import "./style.css";
const tabs = [
  "Лента",
  "Поиск",
  "Уведомления",
  "Сообщения",
  "Закладки",
  "Профиль",
  "Списки",
  "Настройки",
];
const icons = [House, Search, Bell, Mail, Bookmark, UserRound, List, Settings];
const date = (t) =>
  new Date(t).toLocaleString("ru", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const tags = /([#@][\p{L}\d_]+)/gu;
function Photo({ set, small = false }) {
  return (
    <label title="Выбрать фото">
      <ImagePlus />
      <input
        type="file"
        hidden
        accept="image/*"
        onChange={async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          try {
            let im = await createImageBitmap(f),
              c = document.createElement("canvas"),
              s = Math.min(
                1,
                (small ? 200 : 1280) / Math.max(im.width, im.height),
              );
            c.width = im.width * s;
            c.height = im.height * s;
            c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
            set(c.toDataURL("image/jpeg", 0.78));
          } catch {
            alert("Не удалось открыть изображение");
          }
          e.target.value = "";
        }}
      />
    </label>
  );
}
function App() {
  const [data, D] = state(null),
    [route, R] = state(location.hash.slice(1) || "0"),
    [sub, S] = state(0),
    [q, Q] = state(""),
    [modal, M] = state(null),
    [toast, T] = state(""),
    [light, L] = state(localStorage.theme === "light");
  const serial = useRef(0),
    timer = useRef();
  function tell(s) {
    T(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => T(""), 2600);
  }
  async function run(action, body = {}) {
    const n = ++serial.current;
    try {
      const r = await fetch("/api", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ...body }),
        }),
        d = await r.json();
      if (r.status === 401) {
        D({ guest: true });
        M(null);
        go("login");
      }
      if (d.error) throw Error(d.error);
      if (n === serial.current) D(d);
      if (["login", "register", "logout", "demo"].includes(action)) {
        M(null);
        go(action === "logout" ? "login" : 0);
      }
      return true;
    } catch (e) {
      tell(e.message);
      return false;
    }
  }
  function go(k, id = "") {
    M(null);
    S(0);
    location.hash = k + (id ? "/" + encodeURIComponent(id) : "");
    if (k === 1) Q(id);
    window.scrollTo(0, 0);
  }
  effect(() => {
    let on = () => {
      R(location.hash.slice(1) || "0");
      S(0);
      M(null);
      scrollTo(0, 0);
    };
    addEventListener("hashchange", on);
    run("state");
    let t = setInterval(() => {
      if (!document.hidden) run("state");
    }, 4000);
    return () => {
      clearInterval(t);
      removeEventListener("hashchange", on);
    };
  }, []);
  effect(() => {
    document.body.classList.toggle("light", light);
    localStorage.theme = light ? "light" : "dark";
  }, [light]);
  const page = Number(route.split("/")[0]);
  let key = "";
  try {
    key = decodeURIComponent(route.split("/")[1] || "");
  } catch {}
  const { me, users, posts, messages } = data || {};
  const unread = messages?.filter((x) => x.to === me.id && !x.seen).length;
  effect(() => {
    if (page === 2 && me?.notifications.some((x) => x.time > me.read))
      run("read");
    if (
      page === 3 &&
      key &&
      messages?.some((x) => x.by === key && x.to === me.id && !x.seen)
    )
      run("seen", { target: key });
  }, [route, unread, me?.notifications.length]);
  effect(() => {
    if (page === 3 && key) document.querySelector(".chat")?.scrollTo(0, 1e7);
  }, [route, messages?.length]);
  const notice = toast && <div className="toast">{toast}</div>;
  if (!me)
    return (
      <>
        {data ? (
          <Login {...{ run, data, route, tell }} />
        ) : (
          <center>Загрузка…</center>
        )}
        {notice}
      </>
    );
  const self = me.id,
    who = (id) => users.find((u) => u.id === id),
    get = (id) => posts.find((p) => p.id === id);
  const person = who(key || self),
    thread = get(key),
    list = me.lists.find((l) => l.name === key);
  const muted = (id) => me.muted.includes(id),
    visible = posts.filter((p) => !muted(p.by));
  const trends = [
    ...new Set(
      visible
        .flatMap((p) => p.text.match(tags) || [])
        .filter((t) => t.startsWith("#")),
    ),
  ].sort((a, b) => count(b) - count(a));
  function count(t) {
    return visible.filter((p) => p.text.includes(t)).length;
  }
  function ava(u) {
    return (
      <button
        className={"ava c" + (u.id.charCodeAt(0) % 4)}
        onClick={() => go(5, u.id)}
      >
        {u.avatar ? (
          <img src={u.avatar} />
        ) : (
          u.name
            .split(" ")
            .map((x) => x[0])
            .join("")
            .slice(0, 2)
            .toUpperCase()
        )}
      </button>
    );
  }
  function author(u) {
    return (
      <button className="name" onClick={() => go(5, u.id)}>
        <b>
          {u.name}
          {u.id === "polytech" && <BadgeCheck size={16} />}
        </b>
        <small>@{u.id}</small>
      </button>
    );
  }
  function follow(u) {
    return (
      u.id !== self &&
      !me.blocked.includes(u.id) && (
        <button
          className="pill"
          onClick={() => run("follow", { target: u.id })}
        >
          {me.following.includes(u.id) ? "Читаю" : "+ Читать"}
        </button>
      )
    );
  }
  function row(u, chat = false) {
    const m = messages.findLast((m) => [m.by, m.to].includes(u.id));
    return (
      <section key={u.id}>
        {ava(u)}
        {chat ? (
          <button className="name" onClick={() => go(3, u.id)}>
            <b>
              {u.name}
              {m?.to === self && !m.seen ? " •" : ""}
            </b>
            <small>{m?.text || "Написать сообщение"}</small>
          </button>
        ) : (
          author(u)
        )}
        {chat ? (
          <button onClick={() => go(3, u.id)}>
            <Mail />
          </button>
        ) : (
          follow(u)
        )}
      </section>
    );
  }
  function rich(text) {
    return text.split(tags).map((w, i) =>
      i % 2 ? (
        <a
          key={i}
          href={
            w.startsWith("@")
              ? "#5/" + w.slice(1).toLowerCase()
              : "#1/" + encodeURIComponent(w)
          }
          onClick={(e) => {
            e.preventDefault();
            go(
              w.startsWith("@") ? 5 : 1,
              w.startsWith("@") ? w.slice(1).toLowerCase() : w,
            );
          }}
        >
          {w}
        </a>
      ) : (
        w
      ),
    );
  }
  function quote(p) {
    return p ? (
      <div className="quote" onClick={() => go(8, p.id)}>
        <b>{who(p.by).name}</b>
        <p>{p.text}</p>
        {p.image && <img className="photo" src={p.image} />}
      </div>
    ) : (
      <small>Публикация недоступна</small>
    );
  }
  function card(p) {
    const u = who(p.by),
      act = (a, more) => run(a, { post: p.id, ...more }),
      liked = p.likes.includes(self),
      shared = p.shares.includes(self),
      saved = me.saved.includes(p.id),
      replies = posts.filter((x) => x.reply === p.id),
      total = p.counts?.reduce((a, b) => a + b, 0);
    return (
      <article key={p.id}>
        {page === 5 && person?.pin === p.id && <small>Закреплено</small>}
        {page === 5 && p.by !== person?.id && <small>Репост</small>}
        <section>
          {ava(u)}
          {author(u)}
          <button className="time" onClick={() => go(8, p.id)}>
            {date(p.time)}
            {p.edited ? " • изм." : ""}
          </button>
          <button aria-label="Меню записи" onClick={() => M({ menu: p })}>
            <Ellipsis />
          </button>
        </section>
        {p.reply && (
          <button onClick={() => go(8, p.reply)}>В ответ на запись ↗</button>
        )}
        <p
          onClick={(e) => {
            if (e.target.tagName === "P") go(8, p.id);
          }}
        >
          {rich(p.text)}
        </p>
        {p.image && (
          <img
            className="photo"
            src={p.image}
            onClick={() => M({ photo: p.image })}
          />
        )}
        {p.quote && quote(get(p.quote))}
        {p.poll && (
          <>
            <div>
              {p.poll.map((x, i) => {
                const pct = Math.round((p.counts[i] * 100) / (total || 1));
                return (
                  <button
                    className="choice"
                    key={i}
                    disabled={p.choice != null}
                    style={{ "--w": (p.choice == null ? 0 : pct) + "%" }}
                    onClick={() => act("vote", { index: i })}
                  >
                    {x} {p.choice === i && "✓"}
                    <span />
                    {p.choice != null && pct + "%"}
                  </button>
                );
              })}
            </div>
            <small>Голосов: {total}</small>
          </>
        )}
        <div className="actions">
          <button title="Ответить" onClick={() => M({ reply: p.id })}>
            <MessageCircle />
            {replies.length}
          </button>
          <button
            title="Репост"
            className={shared ? "green" : ""}
            onClick={() => act("share")}
          >
            <Repeat2 />
            {p.shares.length}
          </button>
          <button
            title="Нравится"
            className={liked ? "red" : ""}
            onClick={() => act("like")}
          >
            <Heart fill={liked ? "currentColor" : "none"} />
            {p.likes.length}
          </button>
          <button title="Цитировать" onClick={() => M({ quote: p.id })}>
            <Quote />
          </button>
          <button
            title="Закладка"
            className={saved ? "on" : ""}
            onClick={() => act("bookmark")}
          >
            <Bookmark fill={saved ? "currentColor" : "none"} />
          </button>
          <button
            title="Ссылка"
            onClick={() => {
              const url = location.href.split("#")[0] + "#8/" + p.id;
              navigator.clipboard
                ?.writeText(url)
                .then(() => tell("Ссылка скопирована"))
                .catch(() => prompt("Ссылка", url)) || prompt("Ссылка", url);
            }}
          >
            <Upload />
          </button>
        </div>
      </article>
    );
  }
  function feed(arr) {
    return arr.length ? arr.map(card) : <center>Здесь пока нет записей</center>;
  }
  function switches(...labels) {
    return (
      <div className="switch">
        {labels.map((x, i) => (
          <button
            key={x}
            className={i === sub ? "primary" : ""}
            onClick={() => S(i)}
          >
            {x}
          </button>
        ))}
      </div>
    );
  }
  const topics = (
    <article>
      <h3>Сейчас обсуждают</h3>
      {trends.slice(0, 6).map((t) => (
        <button className="topic" key={t} onClick={() => go(1, t)}>
          {t}
          <small>{count(t)}</small>
        </button>
      ))}
    </article>
  );
  const suggestions = (
    <article>
      <h3>Кого читать</h3>
      {users
        .filter(
          (u) =>
            u.id !== self &&
            !me.following.includes(u.id) &&
            !me.blocked.includes(u.id),
        )
        .slice(0, 3)
        .map((u) => row(u))}
    </article>
  );
  const query = q.toLowerCase().trim(),
    match = (s) => s.toLowerCase().includes(query);
  const nav = icons.map((Icon, i) => {
    const n =
      i === 2
        ? me.notifications.filter((x) => x.time > me.read).length
        : i === 3
          ? unread
          : 0;
    return (
      <button key={i} className={page === i ? "on" : ""} onClick={() => go(i)}>
        <Icon />
        <span>{tabs[i]}</span>
        {!!n && <sup>{n}</sup>}
      </button>
    );
  });
  function profile(u) {
    if (!u) return <center>Профиль не найден</center>;
    let arr = posts.filter(
      (p) =>
        [
          !p.reply && (p.by === u.id || p.shares.includes(u.id)),
          p.reply && p.by === u.id,
          p.by === u.id && p.image,
          p.likes.includes(u.id),
        ][sub],
    );
    if (!sub)
      arr.sort((a, b) => Number(b.id === u.pin) - Number(a.id === u.pin));
    return (
      <>
        <article>
          <div className="cover" />
          <section>
            {ava(u)}
            {author(u)}
            {u.id === self ? (
              <button onClick={() => M({ profile: true })}>
                <SquarePen />
              </button>
            ) : (
              <>
                {follow(u)}
                <button onClick={() => go(3, u.id)}>
                  <Mail />
                </button>
                <button onClick={() => M({ user: u })}>
                  <Ellipsis />
                </button>
              </>
            )}
          </section>
          <p>{u.bio}</p>
          <button
            onClick={() =>
              M({ people: users.filter((x) => x.following.includes(u.id)) })
            }
          >
            {users.filter((x) => x.following.includes(u.id)).length} подписчиков
          </button>
          <button
            onClick={() =>
              M({ people: users.filter((x) => u.following.includes(x.id)) })
            }
          >
            {u.following.length} подписок
          </button>
        </article>
        {switches("Посты", "Ответы", "Медиа", "Лайки")}
        {feed(arr)}
      </>
    );
  }
  function dialog() {
    const p = modal.menu,
      u = modal.user || who(p?.by),
      target = u?.id;
    function action(a, more) {
      M(null);
      run(a, { post: p?.id, target, ...more });
    }
    return (
      <div
        className="shade"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) M(null);
        }}
      >
        <article className="modal">
          <button className="close" onClick={() => M(null)}>
            <X />
          </button>
          {modal.photo ? (
            <img className="photo" src={modal.photo} />
          ) : modal.people ? (
            <>
              <h3>Пользователи</h3>
              {modal.people.length
                ? modal.people.map((x) => row(x))
                : "Список пуст"}
            </>
          ) : u ? (
            <>
              <h3>{u.name}</h3>
              {p && (
                <button onClick={() => go(8, p.id)}>Открыть обсуждение</button>
              )}
              {target === self ? (
                <>
                  <button onClick={() => M({ edit: p })}>Редактировать</button>
                  <button onClick={() => action("pin")}>
                    {me.pin === p.id ? "Открепить" : "Закрепить в профиле"}
                  </button>
                  <button
                    className="red"
                    onClick={() => {
                      if (confirm("Удалить запись?")) action("delete");
                    }}
                  >
                    Удалить
                  </button>
                </>
              ) : (
                <>
                  {follow(u)}
                  {p && data.panel?.posts.some((x) => x.id === p.id) && (
                    <button
                      className="red"
                      onClick={() => {
                        if (confirm("Удалить публикацию?")) action("moderate");
                      }}
                    >
                      Удалить как модератор
                    </button>
                  )}
                  <button onClick={() => action("mute")}>
                    {muted(target) ? "Показывать записи" : "Скрыть из ленты"}
                  </button>
                  <button onClick={() => action("block")}>
                    {me.blocked.includes(target)
                      ? "Разблокировать"
                      : "Заблокировать"}
                  </button>
                  <button
                    onClick={() => {
                      const name = prompt("Название списка");
                      if (name) action("list", { name });
                    }}
                  >
                    В новый список
                  </button>
                  {me.lists.map((l) => (
                    <button
                      key={l.name}
                      onClick={() => action("list", { name: l.name })}
                    >
                      {l.ids.includes(target) ? "Убрать из" : "Добавить в"} «
                      {l.name}»
                    </button>
                  ))}
                </>
              )}
            </>
          ) : (
            <Editor {...{ modal, me, run, M, go, quote, get, tell }} />
          )}
        </article>
      </div>
    );
  }
  return (
    <>
      <header>
        <section>
          <button className="brand" onClick={() => go(0)}>
            <img src="/logo.svg" alt="" />
            Твабуга
          </button>
          <span />
          <button onClick={() => M({ people: users })}>
            <UserRound />
          </button>
          {data.panel && (
            <button title="Управление" onClick={() => go(9)}>
              <ShieldCheck />
            </button>
          )}
          {ava(me)}
        </section>
      </header>
      <div className="layout">
        <nav>
          {nav}
          <button className="primary" onClick={() => M({})}>
            <Feather />
            Написать
          </button>
        </nav>
        <main>
          {page !== 0 && (
            <section>
              <button onClick={() => go(page === 3 && key ? 3 : 0)}>
                <ArrowLeft />
              </button>
              <h2>{page === 9 ? "Управление" : tabs[page] || "Обсуждение"}</h2>
              <span />
              {page === 5 && (
                <button onClick={() => go(7)}>
                  <Settings />
                </button>
              )}
            </section>
          )}
          {page === 0 && (
            <>
              {switches("Для вас", "Подписки")}
              <article className="composer">
                <section>
                  {ava(me)}
                  <button className="placeholder" onClick={() => M({})}>
                    Что нового?
                  </button>
                  <button className="primary" onClick={() => M({})}>
                    <Plus />
                  </button>
                </section>
              </article>
              {feed(
                visible.filter(
                  (p) =>
                    !p.reply &&
                    (!sub ||
                      me.following.includes(p.by) ||
                      p.by === self ||
                      p.shares.some((id) => me.following.includes(id))),
                ),
              )}
            </>
          )}
          {page === 1 && (
            <>
              <input
                placeholder="Поиск по записям, людям и тегам"
                value={q}
                onChange={(e) => Q(e.target.value)}
              />
              {query ? (
                <>
                  {users
                    .filter((u) => match(u.name + " @" + u.id))
                    .map((u) => row(u))}
                  {feed(visible.filter((p) => match(p.text + " @" + p.by)))}
                </>
              ) : (
                <>
                  {topics}
                  {users.map((u) => row(u))}
                </>
              )}
            </>
          )}
          {page === 2 &&
            (me.notifications.length ? (
              me.notifications.map((n, i) => (
                <article key={i}>
                  <section>
                    {ava(who(n.by))}
                    <button
                      onClick={() => (n.link ? go(8, n.link) : go(5, n.by))}
                    >
                      {who(n.by).name} {n.text}
                    </button>
                    <small>{date(n.time)}</small>
                  </section>
                </article>
              ))
            ) : (
              <center>Новых уведомлений нет</center>
            ))}
          {page === 3 &&
            (key && person && key !== self ? (
              <article>
                <section>
                  <button onClick={() => go(3)}>
                    <ArrowLeft />
                  </button>
                  {ava(person)}
                  {author(person)}
                </section>
                <div className="chat">
                  {messages
                    .filter((m) => m.by === key || m.to === key)
                    .map((m, i) => (
                      <div className={m.by === self ? "mine" : ""} key={i}>
                        {m.text}
                        <small>
                          {date(m.time)} {m.seen ? "✓✓" : "✓"}
                        </small>
                      </div>
                    ))}
                </div>
                <form
                  className="line"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const el = e.target.elements.msg;
                    if (await run("message", { target: key, text: el.value }))
                      el.value = "";
                  }}
                >
                  <input
                    name="msg"
                    placeholder="Сообщение"
                    maxLength="1000"
                    required
                  />
                  <button>
                    <Send />
                  </button>
                </form>
              </article>
            ) : (
              <article>
                {users
                  .filter((u) => u.id !== self && !me.blocked.includes(u.id))
                  .sort(
                    (a, b) =>
                      messages.findLastIndex((m) =>
                        [m.by, m.to].includes(b.id),
                      ) -
                      messages.findLastIndex((m) =>
                        [m.by, m.to].includes(a.id),
                      ),
                  )
                  .map((u) => row(u, true))}
              </article>
            ))}
          {page === 4 &&
            feed(me.saved.slice().reverse().map(get).filter(Boolean))}
          {page === 5 && profile(person)}
          {page === 6 && (
            <>
              <article>
                <button
                  onClick={() => {
                    let name = prompt("Название списка");
                    if (name) run("list", { name });
                  }}
                >
                  <Plus />
                  Создать список
                </button>
                {me.lists.map((l) => (
                  <section key={l.name}>
                    <button onClick={() => go(6, l.name)}>
                      {l.name} · {l.ids.length}
                    </button>
                    <span />
                    <button onClick={() => run("removeList", { name: l.name })}>
                      <X />
                    </button>
                  </section>
                ))}
              </article>
              {list && (
                <>
                  <h3>{list.name}</h3>
                  {users
                    .filter((u) => u.id !== self)
                    .map((u) => (
                      <section key={u.id}>
                        {author(u)}
                        <button
                          onClick={() =>
                            run("list", { name: key, target: u.id })
                          }
                        >
                          {list.ids.includes(u.id) ? <Check /> : <Plus />}
                        </button>
                      </section>
                    ))}
                  {feed(visible.filter((p) => list.ids.includes(p.by)))}
                </>
              )}
            </>
          )}
          {page === 9 && <Panel {...{ data, run, go, tell }} />}
          {page === 7 && (
            <article className="settings">
              <h3>
                @{me.id} · {roles[me.role]}
              </h3>
              {data.panel && (
                <button onClick={() => go(9)}>
                  <ShieldCheck />
                  Управление
                </button>
              )}
              {!me.demo && <PasswordForm {...{ run, tell }} />}
              <button onClick={() => M({ profile: true })}>
                Изменить профиль
              </button>
              <button onClick={() => L(!light)}>
                {light ? <Moon /> : <Sun />}
                {light ? "Тёмная" : "Светлая"} тема
              </button>
              <button onClick={() => go(6)}>Мои списки</button>
              {me.muted.map((target) => (
                <button
                  key={"m" + target}
                  onClick={() => run("mute", { target })}
                >
                  Снова показывать @{target}
                </button>
              ))}
              {me.blocked.map((target) => (
                <button key={target} onClick={() => run("block", { target })}>
                  Разблокировать @{target}
                </button>
              ))}
              {me.demo && (
                <p>
                  Гостевой вход. После выхода вернуться в этот профиль нельзя.
                </p>
              )}
              <button
                className="red"
                onClick={() => {
                  if (!me.demo || confirm("Завершить гостевой сеанс?"))
                    run("logout");
                }}
              >
                Выйти
              </button>
            </article>
          )}
          {page === 8 &&
            (thread ? (
              <>
                {thread.reply && quote(get(thread.reply))}
                {card(thread)}
                <h3>Ответы</h3>
                {feed(visible.filter((p) => p.reply === key))}
              </>
            ) : (
              <center>Запись недоступна</center>
            ))}
        </main>
        <aside>
          {topics}
          {suggestions}
        </aside>
      </div>
      <footer>{nav}</footer>
      {modal && dialog()}
      {notice}
    </>
  );
}
function Editor({ modal, me, M, run, go, get, quote, tell }) {
  const { profile, edit, reply, quote: ref } = modal,
    draft = "draft_" + me.id;
  const [text, A] = state(
      edit?.text ||
        (!profile && !reply && !ref ? localStorage[draft] || "" : ""),
    ),
    [image, B] = state(""),
    [poll, C] = state(null),
    [busy, F] = state(false);
  async function submit(e) {
    e.preventDefault();
    F(true);
    const success = await run(
      profile ? "profile" : edit ? "edit" : "publish",
      profile
        ? { ...Object.fromEntries(new FormData(e.target)), avatar: image }
        : { text, image, poll, reply, quote: ref, post: edit?.id },
    );
    F(false);
    if (success) {
      M(null);
      if (!profile && !edit) {
        if (!reply && !ref) localStorage.removeItem(draft);
        reply ? go(8, reply) : go(0);
        tell("Опубликовано");
      }
    }
  }
  return (
    <form onSubmit={submit}>
      <h3>
        {profile
          ? "Мой профиль"
          : edit
            ? "Редактировать"
            : reply
              ? "Ваш ответ"
              : ref
                ? "Цитата"
                : "Новая запись"}
      </h3>
      {profile ? (
        <>
          <input name="name" defaultValue={me.name} maxLength="40" required />
          <textarea
            name="bio"
            defaultValue={me.bio}
            maxLength="180"
            placeholder="О себе"
          />
          <Photo small set={B} />
        </>
      ) : (
        <>
          {(reply || ref) && quote(get(reply || ref))}
          <textarea
            autoFocus
            maxLength="280"
            placeholder="Что нового?"
            value={text}
            onChange={(e) => {
              A(e.target.value);
              if (!edit && !reply && !ref) localStorage[draft] = e.target.value;
            }}
          />
          {poll && (
            <>
              {poll.map((s, i) => (
                <input
                  key={i}
                  required
                  placeholder={"Вариант " + (i + 1)}
                  value={s}
                  maxLength="50"
                  onChange={(e) =>
                    C(poll.map((x, j) => (i === j ? e.target.value : x)))
                  }
                />
              ))}
              {poll.length < 4 && (
                <button type="button" onClick={() => C([...poll, ""])}>
                  + Вариант
                </button>
              )}
            </>
          )}
          <section>
            {!edit && (
              <>
                <Photo set={B} />
                <button
                  type="button"
                  title="Опрос"
                  onClick={() => C(poll ? null : ["", ""])}
                >
                  <ChartColumn />
                </button>
              </>
            )}
            <span />
            <small>{text.length} / 280</small>
          </section>
        </>
      )}
      {image && (
        <>
          <img src={image} className="photo" />
          <button type="button" onClick={() => B("")}>
            Убрать фото
          </button>
        </>
      )}
      <button disabled={busy} className="primary">
        {profile || edit ? "Сохранить" : "Опубликовать"}
      </button>
    </form>
  );
}
createRoot(document.getElementById("root")).render(<App />);
