// The server's own tests create projects from a fixture copy of the greeting-sample kits (FR114).
import { join } from "path";

if (!process.env.KEN_CODE_KITS_DIR) {
  process.env.KEN_CODE_KITS_DIR = join(import.meta.dir, "fixtures", "greeting-kits");
}
