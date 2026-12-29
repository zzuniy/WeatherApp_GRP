// Runs the real app, walks through its views and saves a screenshot of each (npm test).
const { app, BrowserWindow, net } = require("electron"), fs = require("fs"), path = require("path"), os = require("os");
const OUT = path.join(__dirname, "shots", process.env.SHOTS || "."); fs.mkdirSync(OUT, { recursive: true });
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "nextweather-")));
if (process.env.STUB) net.fetch = async u => { // canned forecast for machines without internet
  if (!u.includes("/v1/forecast")) throw new Error("offline");
  const t = [], b = new Date(); b.setUTCMinutes(0, 0, 0);
  for (let i = 0; i < 24; i++) t.push(new Date(+b + i * 36e5).toISOString().slice(0, 16));
  const f = fn => t.map((_, i) => fn(i));
  return new Response(JSON.stringify({ utc_offset_seconds: 0, current: { temperature_2m: 7, cloud_cover: 90, precipitation: 0, weather_code: 3, is_day: 1 },
    hourly: { time: t, temperature_2m: f(() => 7), cloud_cover: f(() => 90), precipitation: f(i => +(i > 2)), weather_code: f(i => i > 2 ? 61 : 3), is_day: f(() => 1), sunshine_duration: f(() => 0) },
    daily: { temperature_2m_max: [9], temperature_2m_min: [4] } }));
};
require("../src/main.js");
const win = () => BrowserWindow.getAllWindows()[0], js = s => win().webContents.executeJavaScript(s), sleep = ms => new Promise(r => setTimeout(r, ms));
const check = (ok, what) => { console.log(ok ? "ok  " : "FAIL", what); if (!ok) process.exitCode = 1; };
async function view(name, cls, size) {
  await sleep(4000);
  const w = win(), b = w.getBounds(), c = await js("document.body.className");
  check(BrowserWindow.getAllWindows().length === 1 && w.isVisible(), `${name}: one visible window`);
  check(c === cls && (!size || (b.width === size[0] && b.height === size[1])), `${name}: "${c}" ${b.width}x${b.height} at ${b.x},${b.y}`);
  fs.writeFileSync(path.join(OUT, name + ".png"), (await w.webContents.capturePage()).toPNG());
}
app.whenReady().then(async () => {
  try {
    await sleep(4000);
    await view("1-bunny", "char overlay", [250, 290]);
    const text = await js(`document.getElementById("bubEn").textContent+" / "+document.getElementById("temp").textContent`);
    check(!/Can't reach|Loading|--/.test(text), "weather: " + text);
    await js(`claude.use("desktop").then(d => d.window.setBounds({ x: 300, y: 200 }))`);
    await js(`document.getElementById("chr").click()`); await view("2-bunny-only", "char pure overlay", [250, 210]);
    const b = win().getBounds(); check(b.x === 300 && b.y === 200, "a moved bunny stays where it was put");
    await js(`document.getElementById("chr").click()`); await view("3-card", "");
    win().close(); await view("4-card-closed", "char overlay", [250, 290]);
    const no = await js(`claude.use("desktop").then(d => d.childProcess.exec('curl "https://example.com/"')).then(() => false, () => true)`);
    check(no, "other addresses are refused");
  } catch (e) { check(false, String(e && e.stack || e)); }
  app.exit(process.exitCode || 0);
});
