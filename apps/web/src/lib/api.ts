const API_URL = import.meta.env.VITE_API_URL ?? window.location.origin;

export function token() {
  return localStorage.getItem("dualvision_token") ?? "";
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}/api${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      authorization: token() ? `Bearer ${token()}` : "",
      ...init.headers
    }
  });
  if (!response.ok) throw new Error(await response.text());
  return response.json() as Promise<T>;
}

export { API_URL };
