// A time as text: 83.456 → "1:23.456". Rounded first: Momentum's times come as 119.9999973, which is 2:00.000 and not 1:60.000
export function clock(secs) {
  const ms = Math.round(secs * 1000), m = Math.floor(ms / 60000), rest = ((ms - m * 60000) / 1000).toFixed(3);
  return m ? `${m}:${rest.padStart(6, "0")}` : rest;
}
