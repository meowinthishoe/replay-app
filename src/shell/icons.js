// The pages' icons, for the sidebar when it's folded: 16 × 16, drawn as lines. ksf's pages have the ones of momentum's.
const ICONS = {
  since: "M8 4.5V8l2.5 1.5M2.6 6A5.8 5.8 0 1 1 2.3 9M2.2 3v3h3",
  following: "M6 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM1.5 13.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4M11 2.8a2.5 2.5 0 0 1 0 4.4M12.2 9.8c1.4.6 2.3 1.9 2.3 3.7",
  rivals: "m2.5 2.5 8.5 8.5M13.5 2.5 5 11M9 13l4-4M12 12l1.8 1.8M7 13 3 9M4 12l-1.8 1.8",
  tonight: "M13.5 9.5A6 6 0 1 1 6.5 2.5a4.8 4.8 0 0 0 7 7Z",
  day: "M8 5.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6ZM8 1.5v1.4M8 13.1v1.4M1.5 8h1.4M13.1 8h1.4M3.4 3.4l1 1M11.6 11.6l1 1M12.6 3.4l-1 1M4.4 11.6l-1 1",
  tiers: "M2 13.5h12M3.5 10.5h9M5 7.5h6M6.5 4.5h3",
  played: "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12ZM8 4.8V8l2.3 1.6",
  before: "M2 2.5h12v3.5H2zM3 6v7.5h10V6M6.2 8.8h3.6",
  milestones: "M4 14.5V2h8.5l-2 3 2 3H4",
  hunter: "M8 13.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM8 1v4M8 11v4M1 8h4M11 8h4",
  challenge: "M4.5 2h7v4.5a3.5 3.5 0 0 1-7 0zM4.5 3.5H2V5a2.5 2.5 0 0 0 2.6 2.5M11.5 3.5H14V5a2.5 2.5 0 0 1-2.6 2.5M8 10v3.5M5 13.5h6",
  notices: "M4 11V7a4 4 0 0 1 8 0v4l1.2 1.5H2.8zM6.7 14h2.6",
  lists: "M6 4h8M6 8h8M6 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01",
  points: "M2 12.5 6 8l3 2.5 5-6.5M10.5 4H14v3.5",
  risk: "M8 2 14.5 13.5h-13zM8 6.5v3.2M8 11.6h.01",
  level: "M2 13.5h3V10H2zM6.5 13.5h3v-7h-3zM11 13.5h3v-11h-3z",
  replays: "M2 3h12v10H2zM6.7 5.8v4.4L10.3 8z",
  faster: "M9 1.5 3.5 9H8l-1 5.5L12.5 7H8z",
  diary: "M4 2h9v12H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 2ZM5.5 2v12M8 5.5h2.5M8 8h2.5",
  week: "M2 3.5h12v10H2zM2 6.5h12M5 2v3M11 2v3M4.5 10.2h7",
  year: "M2 3.5h12v10H2zM2 6.5h12M5 2v3M11 2v3M5 9.8h.01M8 9.8h.01M11 9.8h.01",
  stats: "M2.5 13.5v-4M6.2 13.5v-8M9.8 13.5V8M13.5 13.5v-11",
  maps: "M1.5 4 6 2.2l4 1.8 4.5-1.8V12L10 13.8 6 12l-4.5 1.8zM6 2.2V12M10 4v9.8",
  player: "M6.5 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM1.5 13.5c0-2.3 1.7-4 4-4M11 13a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6ZM12.7 12.4l1.8 1.8",
  compare: "M2 5.5h11M10 2.5l3 3-3 3M14 10.5H3M6 7.8l-3 2.7 3 3",
  recommend: "m8 1.8 1.9 4 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2.1.7-4.3-3.1-3 4.3-.6z",
  completion: "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12ZM5.4 8.2l1.8 1.8 3.4-3.8",
  "in-depth": "M2 3h12v10H2zM2 6.3h12M2 9.7h12M6 3v10",
  mine: "M8 14.2s4.8-4.3 4.8-7.8a4.8 4.8 0 0 0-9.6 0c0 3.5 4.8 7.8 4.8 7.8ZM8 8a1.6 1.6 0 1 0 0-3.2A1.6 1.6 0 0 0 8 8Z",
  finder: "M2 3.5h12M2 7.5h4.5M2 11.5h4M10.3 12.3a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6ZM12.4 11.6l1.9 1.9",
  analyzer: "M1.5 8.5H4l2-5 3.5 9.5 2-4.5h3",
  servers: "M2 2.5h12v4.5H2zM2 9h12v4.5H2zM4.7 4.75h.01M4.7 11.25h.01",
  parses: "M2 13.5c1.5-7 3.5-10.5 5-10.5s1.5 6.5 3 6.5 2.5-2 4-5",
  port: "M8 2v7.5M5 6.8l3 3 3-3M2.5 10.5v3h11v-3",
};
const NS = "http://www.w3.org/2000/svg";
export function icon(id) {
  const svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", iconOf(id));
  svg.append(path);
  return svg;
}
export const iconOf = (id) => ICONS[id] || ICONS[id.replace(/^ksf-/, "")];
