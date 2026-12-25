// Is Counter-Strike: Source, which ksf is on, open on this computer? ksf's own list says I'm on a server for a minute or two after I closed it.
import { execFile } from "node:child_process";
import { join } from "node:path";

const CSS = 240; // its number on Steam
const EXES = /^"(?:cstrike(?:_win64)?|hl2)\.exe"/im; // what it's called among the programs: now, and in older versions

export const ask = (file, args) => new Promise((done, fail) => execFile(file, args, { windowsHide: true, timeout: 5000, maxBuffer: 1 << 22 }, (err, out) => (err ? fail(err) : done(String(out)))));
// → true, false, or null: can't tell (then ksf is believed). run(file, args): what a program says
export async function playing({ platform = process.platform, env = process.env, run = ask } = {}) {
  if (platform !== "win32") return null;
  const tool = (name) => join(env.SystemRoot || "C:\\Windows", "System32", name);
  // (Steam writes down there which of its games are running)
  const steam = await run(tool("reg.exe"), ["query", `HKCU\\Software\\Valve\\Steam\\Apps\\${CSS}`, "/v", "Running"]).catch(() => "");
  if (/\bRunning\s+REG_DWORD\s+0x0*1\b/i.test(steam)) return true;
  // (Steam says no, or nothing: the programs that are open have the last word)
  const open = await run(tool("tasklist.exe"), ["/FO", "CSV", "/NH"]).catch(() => "");
  return /^"[^"]+\.exe"/im.test(open) ? EXES.test(open) : null;
}
