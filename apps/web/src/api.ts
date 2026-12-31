const baseUrl = import.meta.env.VITE_API_URL ?? "/api";

export function api(path: string, options?: RequestInit) {
  return fetch(`${baseUrl}${path}`, options);
}

// The free Render web service API host sleeps when idle, so keep trying while it wakes up.
export async function getWhenReady(path: string) {
  for (let attempt = 1; attempt <= 20; attempt++) {
    try {
      const res = await api(path);
      if (res.status < 500) return res;
    } catch {
      // Not reachable yet, so try again
    }

    await new Promise((resolve) => setTimeout(resolve, 4000));
  }

  throw new Error("The API did not wake up");
}