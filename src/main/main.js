import { app, BrowserWindow, Tray, Menu, screen, ipcMain, globalShortcut, nativeImage, systemPreferences, shell, dialog } from 'electron';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { loadCats } from './cats.js';

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
const HOTKEY = 'CommandOrControl+Alt+G';
const VOLUME = { 0xe030: 1, 0xe02e: -1 }; // únicas teclas que se miran
const preload = path.join(ROOT, 'src/main/preload.cjs');

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => setEnabled(true));

// ---------- ajustes ----------
const settingsFile = () => path.join(app.getPath('userData'), 'ajustes.json');
const userCats = () => path.join(app.getPath('userData'), 'cats');
let settings = { enabled: true, cat: 'negro', scale: 0.5, hideArrow: false, yarn: false, tapSound: true, voiceSound: true };
let cats = [];
const readSettings = () => { try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; } catch { /* primera vez */ } };
const save = () => fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
const state = () => ({ ...settings, cats });

let overlay, dotWin, yarnWin, studio, tray, helper, ticker;
const send = (ch, ...a) => { for (const w of [overlay, studio, yarnWin]) if (w && !w.isDestroyed()) w.webContents.send(ch, ...a); };
const input = (type, v) => { if (overlay && !overlay.isDestroyed()) overlay.webContents.send('input', type, v); };
const changed = () => { save(); send('state', state()); buildTray(); };

// ---------- ventana del gato (se mueve con él; el gato persigue al puntero) ----------
const sizeFor = (s) => Math.round(2 * 240 * s);
function makeOverlay() {
  const s = sizeFor(settings.scale);
  overlay = new BrowserWindow({
    width: s, height: s, show: false, transparent: true, frame: false, resizable: false, movable: false, hasShadow: false,
    focusable: false, skipTaskbar: true, alwaysOnTop: true, fullscreenable: false, enableLargerThanScreen: true, backgroundColor: '#00000000',
    webPreferences: { preload, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' }, // la ventana nunca recibe clicks propios
  });
  overlay.setIgnoreMouseEvents(true); // los clicks siempre pasan a lo que hay debajo
  overlay.setAlwaysOnTop(true, 'screen-saver');
  if (MAC) overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlay.loadFile(path.join(ROOT, 'src/overlay/index.html'));
  overlay.once('ready-to-show', () => overlay?.showInactive());
  overlay.webContents.on('did-finish-load', () => { const p = screen.getCursorScreenPoint(); input('pointer', [p.x, p.y]); });
  if (WIN && settings.hideArrow) makeDot();
  let last = { x: NaN, y: NaN }, top = 0;
  ticker = setInterval(() => {
    const p = screen.getCursorScreenPoint();
    if (p.x !== last.x || p.y !== last.y) {
      input('pointer', [p.x, p.y]); toYarn('pointer', [p.x, p.y]);
      dotWin?.setBounds({ x: p.x - DOT / 2, y: p.y - DOT / 2, width: DOT, height: DOT });
      last = p;
    }
    if (++top % 125 === 0) overlay.moveTop(); // por si otra ventana "siempre visible" lo tapa
  }, 8);
}

ipcMain.on('place', (e, x, y) => {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  if (yarnWin && e.sender === yarnWin.webContents) {
    const s = yarnSize(), c = { x: Math.round(x + s / 2), y: Math.round(y + s / 2) }, a = screen.getDisplayNearestPoint(c).workArea, key = JSON.stringify(a);
    yarnWin.setBounds({ x: Math.round(x), y: Math.round(y), width: s, height: s });
    if (key !== yarnArea) { yarnArea = key; toYarn('area', a); }
    return;
  }
  if (!overlay || e.sender !== overlay.webContents) return;
  const size = sizeFor(settings.scale);
  toYarn('cat', [x + size / 2, y + size * 0.7]);
  overlay.setBounds({ x: Math.round(x), y: Math.round(y), width: size, height: size });
});

// Con la flecha oculta, un punto marca dónde vas a hacer click.
const DOT = 40; // Windows no admite ventanas mucho más pequeñas
function makeDot() {
  dotWin = new BrowserWindow({
    width: DOT, height: DOT, transparent: true, frame: false, resizable: false, hasShadow: false, focusable: false, skipTaskbar: true,
    alwaysOnTop: true, fullscreenable: false, thickFrame: false, backgroundColor: '#00000000', webPreferences: { backgroundThrottling: false },
  });
  dotWin.setIgnoreMouseEvents(true); dotWin.setAlwaysOnTop(true, 'screen-saver');
  dotWin.loadFile(path.join(ROOT, 'src/overlay/dot.html'));
}
function closeDot() { dotWin?.destroy(); dotWin = null; }

// ---------- clicks, rueda y teclas de volumen ----------
let hook;
function startHook() {
  if (MAC && !systemPreferences.isTrustedAccessibilityClient(true)) return; // macOS pide permiso de Accesibilidad
  try {
    const { uIOhook } = require('uiohook-napi');
    const B = { 1: 'left', 2: 'right', 3: 'middle' };
    uIOhook.on('mousedown', (e) => B[e.button] && input('down', B[e.button]));
    uIOhook.on('mouseup', (e) => B[e.button] && input('up', B[e.button]));
    uIOhook.on('wheel', (e) => input('wheel', e.rotation));
    uIOhook.on('keydown', (e) => VOLUME[e.keycode] && input('volume', VOLUME[e.keycode]));
    uIOhook.start(); hook = uIOhook;
  } catch (e) { console.warn('[gatito] sin detección de clicks:', e.message); }
}
function stopHook() { if (hook) { hook.removeAllListeners(); hook.stop(); hook = null; } }

function startHelper() {
  if (!WIN) return;
  const ps1 = path.join(ROOT, 'src/main/cursor-helper.ps1').replace('app.asar', 'app.asar.unpacked');
  const h = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ps1], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  h.stdin.on('error', () => {}); h.on('error', () => {});
  h.stdout.on('data', (d) => { for (const l of String(d).split(/\r?\n/)) if (l === 'busy' || l === 'free') input('busy', l === 'busy'); });
  helper = h;
  if (settings.hideArrow) h.stdin.write('hide\n');
}
const stopHelper = () => { helper?.stdin.end('quit\n'); helper = null; };

// ---------- ovillo ----------
let yarnArea = ''; // pantalla en la que está el ovillo
const yarnSize = () => Math.round(440 * settings.scale);
const toYarn = (type, v) => { if (yarnWin && !yarnWin.isDestroyed()) yarnWin.webContents.send('input', type, v); };
function makeYarn() {
  const s = yarnSize(), a = screen.getPrimaryDisplay().workArea;
  yarnWin = new BrowserWindow({
    width: s, height: s, x: Math.round(a.x + a.width * 0.7 - s / 2), y: Math.round(a.y + a.height * 0.6 - s / 2), transparent: true, frame: false, resizable: false,
    hasShadow: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, fullscreenable: false, enableLargerThanScreen: true, backgroundColor: '#00000000', webPreferences: { preload, backgroundThrottling: false },
  });
  yarnWin.setIgnoreMouseEvents(true);
  if (MAC) yarnWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  yarnWin.loadFile(path.join(ROOT, 'src/yarn/index.html'));
  yarnWin.webContents.on('did-finish-load', () => { const p = screen.getCursorScreenPoint(); toYarn('pointer', [p.x, p.y]); toYarn('area', a); });
}
function closeYarn() { yarnWin?.destroy(); yarnWin = null; yarnArea = ''; }
ipcMain.on('yarn', (_e, w) => { if (yarnWin && !yarnWin.isDestroyed()) yarnWin.setIgnoreMouseEvents(w !== 'over'); });

// ---------- encender / apagar ----------
function start() { if (overlay) return; makeOverlay(); startHook(); startHelper(); if (settings.yarn) makeYarn(); }
function stop() { clearInterval(ticker); stopHook(); stopHelper(); closeYarn(); closeDot(); overlay?.destroy(); overlay = null; }
function setEnabled(v) { settings.enabled = v; v ? start() : stop(); changed(); }

function openStudio() {
  if (studio && !studio.isDestroyed()) return studio.focus();
  studio = new BrowserWindow({ width: 1000, height: 820, title: 'Mouse Gatito', autoHideMenuBar: true, backgroundColor: '#e5e5e5', icon: path.join(ROOT, 'build/icon.png'), webPreferences: { preload } });
  studio.loadFile(path.join(ROOT, 'src/studio/index.html'));
}

function buildTray() {
  const set = (k, v) => { settings[k] = v; changed(); };
  const login = app.getLoginItemSettings().openAtLogin, label = { duck: 'Pato activado', dog: 'Perrito activado' }[cats.find((c) => c.id === settings.cat)?.model] ?? 'Gatito activado';
  tray.setToolTip(settings.enabled ? 'Mouse Gatito' : 'Mouse Gatito (desactivado)');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label, type: 'checkbox', checked: settings.enabled, accelerator: HOTKEY, registerAccelerator: false, click: () => setEnabled(!settings.enabled) },
    { type: 'separator' },
    { label: 'Mascota', submenu: [
      ...cats.map((c) => ({ label: c.name, type: 'radio', checked: c.id === settings.cat, click: () => set('cat', c.id) })),
      { type: 'separator' },
      { label: 'Agregar colores…', click: () => { fs.mkdirSync(userCats(), { recursive: true }); shell.openPath(userCats()); } },
      { label: 'Recargar colores', click: () => { cats = loadCats(path.join(ROOT, 'cats'), userCats()); changed(); } },
    ] },
    { label: 'Tamaño', submenu: [['Pequeño', 0.38], ['Mediano', 0.5], ['Grande', 0.75]].map(([label, v]) => ({ label, type: 'radio', checked: settings.scale === v, click: () => { settings.scale = v; if (overlay) { stop(); start(); } changed(); } })) },
    { label: 'Sonidos', submenu: [['Clicks', 'tapSound'], ['Voz al cambiar el volumen', 'voiceSound']].map(([label, k]) => ({ label, type: 'checkbox', checked: settings[k], click: () => set(k, !settings[k]) })) },
    { label: 'Ovillo de lana', type: 'checkbox', checked: settings.yarn, click: () => { settings.yarn = !settings.yarn; settings.yarn && settings.enabled ? makeYarn() : closeYarn(); changed(); } },
    ...(WIN ? [{ label: 'Ocultar la flecha del mouse', type: 'checkbox', checked: settings.hideArrow, click: () => { settings.hideArrow = !settings.hideArrow; helper?.stdin.write(settings.hideArrow ? 'hide\n' : 'show\n'); if (overlay) settings.hideArrow ? makeDot() : closeDot(); changed(); } }] : []),
    { label: 'Ver animaciones…', click: openStudio },
    { type: 'separator' },
    { label: 'Abrir al iniciar sesión', type: 'checkbox', checked: login, enabled: app.isPackaged, click: () => { app.setLoginItemSettings({ openAtLogin: !login }); buildTray(); } },
    { label: 'Salir', click: () => app.quit() },
  ]));
}

ipcMain.handle('state', state);
ipcMain.on('set-cat', (_e, id) => { if (cats.some((c) => c.id === id)) { settings.cat = id; changed(); } });

app.on('window-all-closed', () => {}); // vive en la bandeja
app.on('will-quit', () => { globalShortcut.unregisterAll(); stop(); });

app.whenReady().then(() => {
  if (MAC) app.dock?.hide();
  readSettings();
  cats = loadCats(path.join(ROOT, 'cats'), userCats());
  if (!cats.length) { dialog.showErrorBox('Mouse Gatito', 'No se encontró ningún gato en la carpeta cats.'); return app.quit(); }
  if (!cats.some((c) => c.id === settings.cat)) settings.cat = cats[0].id;
  const icon = nativeImage.createFromPath(path.join(ROOT, 'build/icon.png')).resize({ width: MAC ? 18 : 32, height: MAC ? 18 : 32 });
  tray = new Tray(icon);
  tray.on('double-click', () => setEnabled(!settings.enabled));
  globalShortcut.register(HOTKEY, () => setEnabled(!settings.enabled));
  buildTray();
  if (settings.enabled) start();
  if (process.argv.includes('--studio')) openStudio();
});
