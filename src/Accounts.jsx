import React, { useState } from "react";
import {
  ShieldCheck,
  ArrowRight,
  LockKeyhole,
  Eye,
  EyeOff,
  UserRound,
  Trash2,
} from "lucide-react";
export const roles = {
  admin: "Администратор",
  manager: "Менеджер",
  user: "Пользователь",
};
function Password({ name = "password", label = "Пароль", fresh = false }) {
  const [show, set] = useState(false);
  return (
    <div className="field">
      {label}
      <div className="pass">
        <input
          aria-label={label}
          name={name}
          type={show ? "text" : "password"}
          autoComplete={fresh ? "new-password" : "current-password"}
          required
          minLength={name === "current" ? 6 : 8}
          maxLength={128}
          placeholder={fresh ? "Минимум 8 символов" : "Введите пароль"}
        />
        <button
          type="button"
          aria-label={show ? "Скрыть пароль" : "Показать пароль"}
          onClick={() => set(!show)}
        >
          {show ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}
export function PasswordForm({ run, tell }) {
  const [open, set] = useState(false);
  return (
    <>
      <button onClick={() => set(!open)}>
        <LockKeyhole />
        Сменить пароль
      </button>
      {open && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const { current, password, again } = Object.fromEntries(
              new FormData(e.target),
            );
            if (password !== again) return tell("Пароли не совпадают");
            if (await run("password", { current, password })) {
              set(false);
              tell("Пароль изменён. Другие сеансы завершены");
            }
          }}
        >
          <Password name="current" label="Текущий пароль" />
          <Password fresh label="Новый пароль" />
          <Password name="again" label="Повторите пароль" fresh />
          <button className="primary">Сохранить</button>
        </form>
      )}
    </>
  );
}
export function Panel({ data, run, go, tell }) {
  const [view, V] = useState(0),
    [filter, Q] = useState("");
  const { panel, me, users } = data;
  if (!panel) return <article>У вас нет доступа к панели.</article>;
  const admin = me.role === "admin";
  const match = (text) =>
    text.toLowerCase().includes(filter.trim().toLowerCase());
  const entries = [panel.accounts, panel.posts, panel.audit][view].filter((x) =>
    match(
      [
        x.id,
        x.by,
        x.target,
        x.text,
        users.find((u) => u.id === x.id)?.name,
      ].join(" "),
    ),
  );
  async function change(action, args, question) {
    if (confirm(question) && (await run(action, args)))
      tell("Изменения сохранены");
  }
  return (
    <div className="panel">
      <article>
        <section>
          <ShieldCheck />
          <b>{roles[me.role]}</b>
        </section>
        <div className="switch">
          {["Участники", "Записи", "Журнал"].map((x, i) => (
            <button
              key={i}
              className={i === view ? "primary" : ""}
              onClick={() => {
                V(i);
                Q("");
              }}
            >
              {x}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={filter}
          onChange={(e) => Q(e.target.value)}
          placeholder={view ? "Поиск по тексту или логину" : "Имя или логин"}
        />
        <small>Найдено · {entries.length}</small>
      </article>
      {!entries.length && <center>Здесь пока пусто</center>}
      {entries.map((x, i) => {
        if (view === 2)
          return (
            <article key={i}>
              <small>
                {new Date(x.time).toLocaleString("ru")} · @{x.by}
              </small>
              <div>
                {x.text} · @{x.target}
              </div>
            </article>
          );
        if (view === 1)
          return (
            <article key={x.id}>
              <section>
                <b>{users.find((u) => u.id === x.by)?.name}</b>
                <span />
                <button
                  className="red"
                  onClick={() =>
                    change(
                      "moderate",
                      { post: x.id },
                      "Удалить запись @" + x.by + "?",
                    )
                  }
                >
                  <Trash2 />
                  Удалить
                </button>
              </section>
              <p>{x.text}</p>
              {x.image && <img className="photo" src={x.image} />}
            </article>
          );
        const u = users.find((u) => u.id === x.id),
          own = x.id === me.id;
        return (
          <article key={x.id}>
            <section>
              <UserRound />
              <b>{u.name}</b>
              <span />
              <small>@{x.id}</small>
            </section>
            <div className="roleRow">
              {admin && !own ? (
                <select
                  value={x.role}
                  aria-label={"Роль " + x.id}
                  onChange={(e) =>
                    change(
                      "role",
                      { target: x.id, role: e.target.value },
                      "Назначить @" +
                        x.id +
                        " роль «" +
                        roles[e.target.value] +
                        "»?",
                    )
                  }
                >
                  {Object.entries(roles).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              ) : (
                <b>
                  {roles[x.role]}
                  {own ? " · Вы" : ""}
                </b>
              )}
              {!own && x.role !== "admin" && (admin || x.role === "user") && (
                <button
                  className={x.disabled ? "green" : "red"}
                  onClick={() =>
                    change(
                      "suspend",
                      { target: x.id, disabled: !x.disabled },
                      (x.disabled ? "Вернуть доступ @" : "Закрыть доступ @") +
                        x.id +
                        "?",
                    )
                  }
                >
                  {x.disabled ? "Разблокировать" : "Заблокировать"}
                </button>
              )}
            </div>
            {x.disabled && <small className="red">Вход заблокирован</small>}
          </article>
        );
      })}
    </div>
  );
}
