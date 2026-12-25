// Rows as text a spreadsheet opens. (A cell that starts like a formula would be worked out by it: it gets a ' in front)
const cell = (v) => {
  const t = v == null ? "" : typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
  return /[",\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
};
export const csv = (head, rows) => `${[head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
// "2026-12-24 21:05:09", as it was here
export function stamp(date) {
  if (!date) return "";
  const d = new Date(date), two = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}
