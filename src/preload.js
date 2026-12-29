// Gives the widget page the same small "desktop" API it used inside Claude, backed by Electron.
// The page itself (index.html) is the original widget, unchanged.
const { contextBridge, ipcRenderer } = require("electron");
const call = (ch, ...a) => ipcRenderer.invoke(ch, ...a);
let clicks = {};
ipcRenderer.on("menu-click", (_e, id) => { if (clicks[id]) clicks[id](); });
const granted = { "full-access": "granted", overlay: "granted", "menu-bar": "granted" };

const desk = {
  fs: {}, // the page checks this to know it runs as an installed app
  app: { dock: { setIcon: async () => {} } }, // the icon is built into the app
  permissions: { state: async () => granted, request: async () => granted, manage: async () => {} },
  childProcess: { // the page asks for `curl … "<url>"`; no shell here, only the address is used
    exec: async cmd => { const m = /"(https:[^"]+)"/.exec(cmd); if (!m) throw new Error("no address"); return { stdout: await call("get", m[1]) }; } },
  tray: { set: o => {
    clicks = {};
    const menu = (o.menu || []).map((it, i) => { const { click, ...rest } = it; if (click) clicks[i] = click; return { ...rest, id: String(i) }; });
    return call("tray", { icon: o.icon, title: o.title, toolTip: o.toolTip, menu });
  } },
  window: {
    getBounds: () => call("getBounds"), setBounds: b => {
      try { localStorage.setItem("nwc-charpos", JSON.stringify({ x: b.x, y: b.y })); } catch {} // remember a drag at once, so a click right after it doesn't jump back
      return call("setBounds", b);
    }, place: p => call("place", p),
    getOptions: () => call("getOptions"), setOptions: o => call("setOptions", o),
    setIgnoreMouseEvents: (on, o) => call("ignoreMouse", on, o), show: () => call("show"),
  },
};
contextBridge.exposeInMainWorld("claude", { use: async name => (name === "desktop" ? desk : null) });
