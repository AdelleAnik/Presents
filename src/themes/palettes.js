// Background endpoints, primary and accent for each appearance.
export const palettes = {
  Princess: {
    Light: ["#ffafbd", "#bce6eb", "#762580", "#f06292"],
    Dark: ["#331831", "#152935", "#e9afff", "#ff97bd"],
  },
  Sage: {
    Light: ["#d1e4cf", "#fff5df", "#265843", "#885336"],
    Dark: ["#122c25", "#25261b", "#9adbb4", "#ffc397"],
  },
  Ocean: {
    Light: ["#c1ddff", "#c6f7f3", "#124e93", "#006d79"],
    Dark: ["#091a39", "#09363e", "#92caff", "#59e2dc"],
  },
  Mocha: {
    Light: ["#e3c6af", "#fff4e3", "#603b2e", "#95552a"],
    Dark: ["#261812", "#372821", "#ffd5b7", "#eeb07a"],
  },
  Midnight: {
    Light: ["#d2d6e7", "#eee7ff", "#403475", "#6740b4"],
    Dark: ["#0d0e15", "#211936", "#c7b8ff", "#af95ff"],
  },
  Peach: {
    Light: ["#ffdab1", "#ffdae7", "#873737", "#af421d"],
    Dark: ["#381e18", "#341a2a", "#ffb1ad", "#ffb083"],
  },
};

export function colorsFor(name, dark) {
  const [start, end, primary, accent] = palettes[name][dark ? "Dark" : "Light"];
  const surface = dark ? start : "#ffffff";
  const text = dark ? "#faf8ff" : "#282332";
  return { start, end, primary, accent, surface, text };
}
