import { isArenaMode } from "../home/config/arenaModes";
import type { ArenaMode } from "../home/types";

export type TabName = "home" | "positions" | "stats" | "me";

export type Route =
  | { name: TabName }
  | { name: "arena"; mode: ArenaMode }
  | { name: "settings" };

export const HOME_ROUTE: Route = { name: "home" };

const TABS: readonly TabName[] = ["home", "positions", "stats", "me"];

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const [head, arg] = parts;
  if (!head) return HOME_ROUTE;
  if (head === "arena" && arg && isArenaMode(arg)) return { name: "arena", mode: arg };
  if (head === "settings") return { name: "settings" };
  if ((TABS as readonly string[]).includes(head)) return { name: head as TabName };
  return HOME_ROUTE;
}

export function routeToHash(route: Route): string {
  if (route.name === "home") return "#/";
  if (route.name === "arena") return `#/arena/${route.mode}`;
  return `#/${route.name}`;
}

/** Arena and Settings are secondary pages: no global tab bar. */
export function isTabRoute(route: Route): route is { name: TabName } {
  return (TABS as readonly string[]).includes(route.name);
}
