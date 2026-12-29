import React, { useState } from "react";
import { LockKeyhole, Eye, EyeOff } from "lucide-react";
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
            if (await run({ current, password })) {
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
