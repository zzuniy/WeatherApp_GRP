const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, net, screen, shell } = require("electron");
const path = require("path"), fs = require("fs");
const MAC = process.platform === "darwin";
const PAGE = path.join(__dirname, "index.html");
const HOSTS = new Set(["api.open-meteo.com", "geocoding-api.open-meteo.com", "gpsgadget.buienradar.nl"]);
const FLOAT = { frame: false, transparent: true, alwaysOnTop: true, dragHeight: 0, hasShadow: false, resizable: false, width: 250, height: 290 };

let win = null, applied = null, tray = null, menu = null, menuSpec = [], quitting = false;
const stateFile = () => path.join(app.getPath("userData"), "window.json");
let saved = {};
const loadState = () => { try { saved = JSON.parse(fs.readFileSync(stateFile(), "utf8")) || {}; } catch { saved = {}; } };
const saveState = () => { try { fs.writeFileSync(stateFile(), JSON.stringify(saved)); } catch {} };

const pick = o => { // only the options the widget uses, with safe values
  const r = {};
  for (const k of ["frame", "transparent", "alwaysOnTop", "hasShadow", "resizable"]) if (typeof o[k] === "boolean") r[k] = o[k];
  for (const k of ["width", "height", "dragHeight"]) if (Number.isFinite(o[k])) r[k] = Math.min(2000, Math.max(0, Math.round(o[k])));
  return r;
};
// keep the window's centre on a screen (a second monitor may have been unplugged)
function onScreen(b) {
  const c = { x: b.x + b.width / 2, y: b.y + b.height / 2 }, a = screen.getDisplayNearestPoint({ x: Math.round(c.x), y: Math.round(c.y) }).workArea;
  const cx = Math.min(a.x + a.width, Math.max(a.x, c.x)), cy = Math.min(a.y + a.height, Math.max(a.y, c.y));
  return { x: Math.round(cx - b.width / 2), y: Math.round(cy - b.height / 2), width: b.width, height: b.height };
}
function corner(size, anchor, margin = 0) {
  const a = screen.getPrimaryDisplay().workArea;
  return { x: anchor.includes("right") ? a.x + a.width - size.width - margin : a.x + margin,
           y: anchor.includes("bottom") ? a.y + a.height - size.height - margin : a.y + margin, ...size };
}

// frame and transparency are fixed when a window is made, so changing view = a new window, then the old one goes
function openWindow(opts) {
  const old = win, floating = opts.frame === false, size = { width: opts.width || 460, height: opts.height || 720 };
  const { dragHeight, ...o } = opts;
  let pos = {};
  if (opts.transparent) pos = saved.pos ? onScreen({ ...saved.pos, ...size }) : corner(size, "bottom_right", 24);
  else if (floating) pos = corner(size, "top_right", 16);
  else size.height = Math.min(size.height, screen.getPrimaryDisplay().workArea.height);
  const w = new BrowserWindow({
    ...o, ...size, ...pos, show: false, title: "Next Weather", fullscreenable: false, maximizable: !floating, minimizable: !floating,
    skipTaskbar: floating, autoHideMenuBar: true, backgroundColor: opts.transparent ? "#00000000" : "#5d6f82",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win = w; applied = opts; saved.opts = opts; saveState();
  if (!MAC) w.setMenu(null);
  w.once("ready-to-show", () => {
    if (w.isDestroyed()) return;
    floating ? w.showInactive() : w.show();
    if (old && !old.isDestroyed()) old.destroy();
  });
  w.webContents.on("context-menu", () => { if (menu) menu.popup({ window: w }); });
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  w.webContents.on("will-navigate", e => e.preventDefault());
  w.on("close", e => { // closing the big weather card brings the bunny back; Quit is in the menu
    if (quitting || w !== win) return;
    e.preventDefault();
    const bunny = menuSpec.find(m => m.label === "Bunny + weather");
    if (!floating && bunny) w.webContents.send("menu-click", bunny.id); else w.hide();
  });
  w.loadFile(PAGE);
}
function showWindow() { if (win && !win.isDestroyed()) win.isVisible() || applied.frame === false ? win.showInactive() : win.show(); }

const own = fn => (e, ...a) => { // answer only the current window's own page
  if (!win || win.isDestroyed() || e.sender !== win.webContents) return null;
  return fn(...a);
};
function handlers() {
  ipcMain.handle("get", async (_e, url) => {
    const u = new URL(url);
    if (u.protocol !== "https:" || !HOSTS.has(u.hostname)) throw new Error("address not allowed");
    const r = await net.fetch(u.href, { signal: AbortSignal.timeout(15000), cache: "no-store" });
    return r.text();
  });
  ipcMain.handle("getBounds", own(() => win.getBounds()));
  ipcMain.handle("setBounds", own(b => {
    const cur = win.getBounds(), size = applied.resizable === false ? { width: applied.width, height: applied.height } : { width: cur.width, height: cur.height };
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) return;
    const n = onScreen({ x: Math.round(b.x), y: Math.round(b.y), ...size });
    win.setBounds(n); // size is always given: Windows display scaling would otherwise grow it while dragging
    if (applied.transparent) { saved.pos = { x: n.x, y: n.y }; clearTimeout(saveState.t); saveState.t = setTimeout(saveState, 500); }
  }));
  ipcMain.handle("place", own(p => { const b = win.getBounds(); win.setBounds(corner({ width: b.width, height: b.height }, String(p.anchor), +p.margin || 0)); }));
  ipcMain.handle("getOptions", own(() => ({ applied })));
  ipcMain.handle("setOptions", own(o => { openWindow(pick(o)); return { reloading: true }; }));
  ipcMain.handle("ignoreMouse", own((on, o) => { on ? win.setIgnoreMouseEvents(true, { forward: !!(o && o.forward) }) : win.setIgnoreMouseEvents(false); }));
  ipcMain.handle("show", own(showWindow));
  ipcMain.handle("tray", own(o => {
    menuSpec = o.menu || [];
    menu = Menu.buildFromTemplate([
      ...menuSpec.map(m => m.type === "separator" ? { type: "separator" }
        : { label: String(m.label), type: m.type === "radio" ? "radio" : "normal", checked: !!m.checked, click: () => { if (win && !win.isDestroyed()) win.webContents.send("menu-click", m.id); } }),
      { type: "separator" }, { label: "Quit Next Weather", click: () => app.quit() },
    ]);
    if (!tray) {
      let img;
      if (MAC) { img = nativeImage.createFromBuffer(nativeImage.createFromDataURL(o.icon).toPNG(), { scaleFactor: 2 }); img.setTemplateImage(true); }
      else img = nativeImage.createFromPath(path.join(__dirname, "tray.png")); // a dark face would vanish on a dark taskbar
      tray = new Tray(img);
      if (!MAC) tray.on("click", () => { showWindow(); tray.popUpContextMenu(); });
    }
    if (MAC) tray.setTitle(o.title || "");
    tray.setToolTip(String(o.toolTip || "Next Weather")); tray.setContextMenu(menu);
  }));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", showWindow);
  app.on("activate", showWindow);
  app.on("before-quit", () => { quitting = true; saveState(); });
  app.on("window-all-closed", () => app.quit());
  app.whenReady().then(() => { loadState(); handlers(); openWindow(saved.opts ? pick(saved.opts) : FLOAT); });
}
