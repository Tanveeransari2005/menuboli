// Operator-only RPC calls (loaded only by the console chunk).
import { sb, must } from "./api.js";

// ---------- operator (each RPC re-checks the caller on the server) ----------
export const ops = {
  async isOperator() { try { return (await sb().rpc("is_platform_admin")).data === true; } catch { return false; } },
  async stats() { return must(await sb().rpc("ops_stats")); },
  async restaurants() { return must(await sb().rpc("ops_restaurants")); },
  async setStatus(id, status) { must(await sb().rpc("ops_set_status", { p_id: id, p_status: status })); },
  async menu(id) { return must(await sb().rpc("ops_menu", { p_id: id })); },
};
