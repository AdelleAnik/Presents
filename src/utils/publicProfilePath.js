const staticRoutes = new Set(["dashboard", "sign-in", "sign-up"]);

export function publicProfilePath(username) {
  // Keep these handles reachable without taking over an application route.
  const prefix = staticRoutes.has(username.toLowerCase()) ? "/u/" : "/";
  return prefix + encodeURIComponent(username);
}
