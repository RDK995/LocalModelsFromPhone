import { join } from "node:path";

const BASE = "/etc/app";

export function configPath(name: string): string {
  return join(BASE, name + ".json");
}

export function logPath(name: string): string {
  return BASE + "/logs/" + name + ".log";
}
