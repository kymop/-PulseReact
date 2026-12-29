export const base = document.querySelector("meta[name=api]")?.content || "";
const key = "tvabuga:" + base;
let tokens = JSON.parse(sessionStorage.getItem(key) || "null"),
  refreshing;
export function remember(pair) {
  tokens = pair
    ? { accessToken: pair.accessToken, refreshToken: pair.refreshToken }
    : null;
  if (tokens) sessionStorage.setItem(key, JSON.stringify(tokens));
  else sessionStorage.removeItem(key);
}
export const active = () => !!tokens;
async function request(path, method, payload, token) {
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (payload) headers["Content-Type"] = "application/json";
  const response = await fetch(base + "/api" + path, {
    method,
    headers,
    body: payload ? JSON.stringify(payload) : undefined,
  }).catch(() => {
    throw Error("Сервер недоступен. Проверьте запуск API.");
  });
  const result = response.status === 204 ? {} : await response.json();
  if (!response.ok)
    throw Object.assign(
      Error(
        {
          401: "Проверьте почту и пароль или войдите заново",
          403: "Недостаточно прав",
          409: "Эта почта уже зарегистрирована",
          404: "Запись не найдена",
        }[response.status] ||
          result.error ||
          "Ошибка сервера",
      ),
      { status: response.status },
    );
  return result;
}
export async function api(path, method = "GET", payload) {
  const auth = path === "/auth/login" || path === "/auth/register";
  const old = tokens;
  try {
    return await request(path, method, payload, auth ? null : old?.accessToken);
  } catch (e) {
    if (auth || e.status !== 401 || !old) throw e;
    if (old === tokens) {
      refreshing ??= request("/auth/refresh", "POST", {
        refreshToken: old.refreshToken,
      })
        .then((pair) => {
          if (tokens === old) remember(pair);
        })
        .catch((e) => {
          if (e.status === 401 && old === tokens) remember(null);
          throw e;
        })
        .finally(() => {
          refreshing = null;
        });
      await refreshing;
    }
    if (!tokens) throw e;
    return request(path, method, payload, tokens.accessToken);
  }
}
export async function logout() {
  try {
    if (!base && tokens)
      await api("/auth/logout", "POST", { refreshToken: tokens.refreshToken });
  } finally {
    remember(null);
  }
}
