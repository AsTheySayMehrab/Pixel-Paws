const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage } = require('electron');
const path = require('node:path');
const zlib = require('node:zlib');
const fs = require('node:fs');

let petWindow;
let worldWindow;
let panelWindow;
let tray;
let timer;
let walkTarget = null;
let worldReady = false;
let pendingAim = null;
let activeAim = null;
let flightOpen = false;
let followAfter = 0;
let lastWalkDirection = 'idle';
let nextRoamAt = Date.now() + 2400;
let nextAmbientAt = Date.now() + 10000;
let activity = 'Resting in a sunbeam';
let isQuitting = false;
let activityToken = 0;

const defaults = {
  roamEnabled: true,
  cursorPlay: false,
  speed: 330,
  roamInterval: 18,
  mischief: 48,
  roamArea: 'edges',
  idleAnimations: true,
  thoughtBubbles: true,
  alwaysOnTop: true,
  launchAtLogin: false
};
let settings = { ...defaults };

const petWidth = 184;
const petHeight = 178;
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const randomBetween = (min, max) => min + Math.random() * (max - min);

function setWalkDirection(direction) {
  if (direction === lastWalkDirection) return;
  lastWalkDirection = direction;
  petWindow?.webContents.send('pet:walk-direction', direction);
}

function setActivity(value, resetAfter = 0) {
  const changed = activity !== value;
  activity = value;
  const token = ++activityToken;
  if (changed) panelWindow?.webContents.send('panel:activity', activity);
  if (resetAfter) setTimeout(() => { if (activityToken === token) setActivity('Resting in a sunbeam'); }, resetAfter);
}

function loadSettings() {
  const file = path.join(app.getPath('userData'), 'settings.json');
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    settings = {
      ...defaults,
      ...saved,
      speed: clamp(Number(saved.speed) || defaults.speed, 120, 700),
      roamInterval: clamp(Number(saved.roamInterval) || defaults.roamInterval, 5, 60),
      mischief: clamp(Number(saved.mischief) || 0, 0, 100),
      roamArea: ['edges', 'icons', 'everywhere'].includes(saved.roamArea) ? saved.roamArea : defaults.roamArea
    };
  } catch { settings = { ...defaults }; }
  if (process.platform !== 'linux') app.setLoginItemSettings({ openAtLogin: Boolean(settings.launchAtLogin) });
}

function saveSettings() {
  const file = path.join(app.getPath('userData'), 'settings.json');
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(settings, null, 2)); } catch (error) { console.error('Could not save Pixel Paws settings:', error.message); }
  if (petWindow && !petWindow.isDestroyed()) {
    petWindow.setAlwaysOnTop(Boolean(settings.alwaysOnTop), 'screen-saver');
    petWindow.webContents.send('pet:settings', settings);
  }
  panelWindow?.webContents.send('panel:settings', settings);
  refreshMenu();
}

function displayForCursor(point) {
  return screen.getDisplayNearestPoint(point);
}

function setWalkTarget(x, y) {
  if (!petWindow || petWindow.isDestroyed()) return;
  const display = displayForCursor({ x, y });
  const { x: left, y: top, width, height } = display.workArea;
  walkTarget = {
    x: clamp(x, left, left + width - petWidth),
    y: clamp(y, top, top + height - petHeight)
  };
}

function roam() {
  if (!petWindow || petWindow.isDestroyed() || !settings.roamEnabled || settings.cursorPlay) return;
  const point = screen.getCursorScreenPoint();
  const display = displayForCursor(point);
  const area = display.workArea;
  // Miso likes to patrol the screen edges, including the desktop icon column.
  let spots;
  if (settings.roamArea === 'icons') {
    spots = Array.from({ length: 5 }, (_, i) => [area.x + 12, area.y + area.height * (0.16 + i * 0.17)]);
  } else if (settings.roamArea === 'everywhere') {
    spots = Array.from({ length: 8 }, () => [area.x + randomBetween(20, area.width - petWidth - 20), area.y + randomBetween(20, area.height - petHeight - 20)]);
  } else {
    spots = [
      [area.x + 12, area.y + area.height * 0.30],
      [area.x + 12, area.y + area.height * 0.66],
      [area.x + area.width * 0.28, area.y + area.height - petHeight],
      [area.x + area.width * 0.65, area.y + area.height - petHeight],
      [area.x + area.width - petWidth, area.y + area.height * 0.46],
      [point.x - petWidth - 12, point.y - petHeight - 8]
    ];
  }
  const [x, y] = spots[Math.floor(Math.random() * spots.length)];
  setWalkTarget(x, y);
  petWindow.webContents.send('pet:action', 'wander');
  setActivity('On a little patrol');
}

function tickMovement() {
  if (!petWindow || petWindow.isDestroyed()) return;
  const now = Date.now();
  if (settings.cursorPlay && now >= followAfter) {
    const point = screen.getCursorScreenPoint();
    setWalkTarget(point.x - petWidth - 8, point.y - 72);
    followAfter = now + 140;
  } else if (!settings.cursorPlay && settings.roamEnabled && !walkTarget && now >= nextRoamAt) {
    roam();
    nextRoamAt = now + settings.roamInterval * randomBetween(.65, 1.35) * 1000;
  }
  if (!walkTarget) {
    if (settings.idleAnimations && now >= nextAmbientAt && !flightOpen) {
      const antics = ['stretch', 'groom', 'sniff', 'watch', 'nap', 'tail-chase', 'chirp'];
      if (settings.mischief > 68) antics.push('tail-chase', 'chirp');
      const action = antics[Math.floor(Math.random() * antics.length)];
      petWindow.webContents.send('pet:action', action);
      const moods = { stretch: 'Having a big stretch', groom: 'Tidying the fur', sniff: 'Sniffing about', watch: 'Watching your cursor', nap: 'Taking a tiny catnap', 'tail-chase': 'Chasing the tail', chirp: 'Chirping at something' };
      setActivity(moods[action], action === 'nap' ? 3800 : 2400);
      const interval = 60 - settings.mischief * .42;
      nextAmbientAt = now + randomBetween(interval * .65, interval * 1.45) * 1000;
    }
    return;
  }

  const [x, y] = petWindow.getPosition();
  const dx = walkTarget.x - x;
  const dy = walkTarget.y - y;
  const distance = Math.hypot(dx, dy);
  if (distance < 3) {
    petWindow.setPosition(Math.round(walkTarget.x), Math.round(walkTarget.y));
    walkTarget = null;
    setWalkDirection('idle');
    setActivity('Resting in a sunbeam');
    if (settings.roamEnabled && !settings.cursorPlay) nextRoamAt = Date.now() + settings.roamInterval * 1000;
    return;
  }
  const step = Math.min(distance, settings.speed / 60);
  const direction = dx < -1 ? 'left' : dx > 1 ? 'right' : dy < 0 ? 'up' : 'down';
  setWalkDirection(direction);
  setActivity(settings.cursorPlay ? 'Keeping an eye on you' : 'On a little patrol');
  petWindow.setPosition(Math.round(x + dx / distance * step), Math.round(y + dy / distance * step));
}

function issueAim() {
  if (!worldReady || !pendingAim || !worldWindow || worldWindow.isDestroyed()) return;
  const bounds = worldWindow.getBounds();
  const [x, y] = petWindow.getPosition();
  activeAim = { ...pendingAim, start: { x: x - bounds.x + petWidth / 2, y: y - bounds.y + petHeight / 2 } };
  worldWindow.webContents.send('world:aim', activeAim);
  pendingAim = null;
  worldWindow.setIgnoreMouseEvents(false);
  worldWindow.show();
  worldWindow.focus();
}

function startAim(kind) {
  if (flightOpen) return;
  if (!worldWindow || worldWindow.isDestroyed()) createWorld();
  const [x, y] = petWindow.getPosition();
  const display = screen.getDisplayNearestPoint({ x: x + petWidth / 2, y: y + petHeight / 2 });
  worldWindow.setBounds(display.workArea);
  pendingAim = { kind, width: display.workArea.width, height: display.workArea.height };
  issueAim();
}

function refreshMenu() {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    { label: 'Pixel Paws · Miso is home', enabled: false },
    { label: 'Open control panel…', click: openPanel },
    { type: 'separator' },
    { label: 'Give Miso a treat', click: () => { petWindow?.webContents.send('pet:action', 'feed'); setActivity('Miso got a little treat', 2200); } },
    { label: 'Toss a toy…', click: () => startAim('toy') },
    { label: 'Toss a treat…', click: () => startAim('food') },
    { label: 'Give head scritches', click: () => petWindow?.webContents.send('pet:action', 'pet') },
    { type: 'separator' },
    { label: 'Let Miso roam the desktop', type: 'checkbox', checked: settings.roamEnabled, click: (item) => { settings.roamEnabled = item.checked; if (!settings.roamEnabled) { walkTarget = null; setWalkDirection('idle'); } else nextRoamAt = Date.now(); saveSettings(); } },
    { label: 'Play with the cursor', type: 'checkbox', checked: settings.cursorPlay, click: (item) => { settings.cursorPlay = item.checked; walkTarget = null; saveSettings(); } },
    { label: 'Pause Miso', click: () => { settings.roamEnabled = false; settings.cursorPlay = false; walkTarget = null; setWalkDirection('idle'); saveSettings(); } },
    { type: 'separator' },
    { label: 'Quit Pixel Paws', click: () => app.quit() }
  ]);
  tray.setContextMenu(menu);
}

function makeTrayPng() {
  const width = 16;
  const height = 16;
  const pixels = Buffer.alloc(width * height * 4);
  const colors = { fur: [232, 145, 81, 255], shade: [197, 101, 63, 255], ear: [242, 162, 143, 255], ink: [62, 52, 64, 255], cream: [255, 247, 222, 255] };
  const rect = (x, y, w, h, color) => {
    for (let py = y; py < y + h; py++) for (let px = x; px < x + w; px++) {
      const offset = (py * width + px) * 4;
      pixels.set(color, offset);
    }
  };
  rect(3, 2, 3, 5, colors.fur); rect(10, 2, 3, 5, colors.fur);
  rect(4, 4, 1, 2, colors.ear); rect(11, 4, 1, 2, colors.ear);
  rect(2, 6, 12, 8, colors.fur); rect(3, 6, 2, 2, colors.shade);
  rect(5, 9, 1, 2, colors.ink); rect(10, 9, 1, 2, colors.ink);
  rect(7, 12, 2, 1, colors.cream); rect(13, 11, 2, 2, colors.shade);
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    return c >>> 0;
  });
  const crc32 = (buffer) => {
    let c = 0xffffffff;
    for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (name, data) => {
    const type = Buffer.from(name);
    const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
    const checksum = Buffer.alloc(4); checksum.writeUInt32BE(crc32(Buffer.concat([type, data])));
    return Buffer.concat([length, type, data, checksum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4);
  header[8] = 8; header[9] = 6;
  const rows = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) pixels.copy(rows, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))
  ]);
}

function createTray() {
  tray = new Tray(nativeImage.createFromBuffer(makeTrayPng()));
  tray.setToolTip('Pixel Paws · Miso is hanging out');
  refreshMenu();
  tray.on('click', () => tray.popUpContextMenu());
}

function createPet() {
  const { workArea } = screen.getPrimaryDisplay();
  petWindow = new BrowserWindow({
    width: petWidth,
    height: petHeight,
    x: workArea.x + workArea.width - petWidth - 48,
    y: workArea.y + workArea.height - petHeight - 50,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    show: false,
    skipTaskbar: true,
    alwaysOnTop: Boolean(settings.alwaysOnTop),
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  petWindow.setAlwaysOnTop(Boolean(settings.alwaysOnTop), 'screen-saver');
  petWindow.loadFile(path.join(__dirname, 'index.html'));
  petWindow.webContents.on('did-finish-load', () => petWindow?.webContents.send('pet:settings', settings));
  petWindow.once('ready-to-show', () => petWindow.showInactive());
  petWindow.on('closed', () => { petWindow = null; });
}

function openPanel() {
  if (panelWindow && !panelWindow.isDestroyed()) {
    panelWindow.show();
    panelWindow.focus();
    panelWindow.webContents.send('panel:settings', settings);
    panelWindow.webContents.send('panel:activity', activity);
    return;
  }
  const { workArea } = screen.getPrimaryDisplay();
  panelWindow = new BrowserWindow({
    width: 430,
    height: 760,
    minWidth: 390,
    minHeight: 680,
    x: workArea.x + workArea.width - 462,
    y: workArea.y + 42,
    frame: false,
    transparent: true,
    resizable: true,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  panelWindow.loadFile(path.join(__dirname, 'panel.html'));
  panelWindow.once('ready-to-show', () => {
    panelWindow.show();
    panelWindow.webContents.send('panel:settings', settings);
    panelWindow.webContents.send('panel:activity', activity);
  });
  panelWindow.on('close', (event) => { if (!isQuitting) { event.preventDefault(); panelWindow.hide(); } });
  panelWindow.on('closed', () => { panelWindow = null; });
}

function createWorld() {
  worldWindow = new BrowserWindow({
    width: 1,
    height: 1,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  worldWindow.setAlwaysOnTop(true, 'screen-saver');
  worldWindow.setIgnoreMouseEvents(true);
  worldWindow.loadFile(path.join(__dirname, 'world.html'));
  worldWindow.on('closed', () => { worldWindow = null; worldReady = false; });
}

app.whenReady().then(() => {
  loadSettings();
  createTray();
  createPet();
  createWorld();
  timer = setInterval(tickMovement, 16);
});

app.on('before-quit', () => { isQuitting = true; clearInterval(timer); });
ipcMain.on('pet:roam', roam);
ipcMain.on('pet:action', (_event, action) => {
  petWindow?.webContents.send('pet:action', action);
  if (action === 'feed') setActivity('Miso got a little treat', 2200);
  else if (action === 'pet') setActivity('Enjoying the attention', 2200);
});
ipcMain.on('pet:interaction', () => {
  nextAmbientAt = Date.now() + 18000;
  setActivity('Enjoying the attention', 2200);
});
ipcMain.on('panel:open', openPanel);
ipcMain.on('panel:close', () => panelWindow?.hide());
ipcMain.on('panel:action', (_event, action) => {
  if (action === 'toy' || action === 'food') startAim(action);
  else {
    petWindow?.webContents.send('pet:action', action);
    setActivity(action === 'pet' ? 'Enjoying the attention' : 'Miso got a little treat', 2200);
  }
});
ipcMain.handle('settings:get', () => settings);
ipcMain.on('settings:update', (_event, update) => {
  const previousLaunchAtLogin = settings.launchAtLogin;
  const next = { ...settings, ...update };
  settings = {
    ...next,
    speed: clamp(Number(next.speed) || defaults.speed, 120, 700),
    roamInterval: clamp(Number(next.roamInterval) || defaults.roamInterval, 5, 60),
    mischief: clamp(Number(next.mischief) || 0, 0, 100),
    roamArea: ['edges', 'icons', 'everywhere'].includes(next.roamArea) ? next.roamArea : defaults.roamArea
  };
  if (!settings.roamEnabled && !settings.cursorPlay) { walkTarget = null; setWalkDirection('idle'); }
  if (settings.roamEnabled) nextRoamAt = Date.now() + settings.roamInterval * 1000;
  if (settings.cursorPlay) followAfter = 0;
  if (process.platform !== 'linux' && previousLaunchAtLogin !== settings.launchAtLogin) app.setLoginItemSettings({ openAtLogin: Boolean(settings.launchAtLogin) });
  saveSettings();
});
ipcMain.on('world:ready', () => { worldReady = true; issueAim(); });
ipcMain.on('world:throw-target', (_event, target) => {
  if (!worldWindow || !activeAim) return;
  const kind = activeAim.kind;
  activeAim = null;
  flightOpen = true;
  if (!settings.cursorPlay) {
    const bounds = worldWindow.getBounds();
    const destination = { x: bounds.x + target.x - petWidth / 2, y: bounds.y + target.y - petHeight / 2 };
    setWalkTarget(destination.x, destination.y);
    nextRoamAt = Date.now() + settings.roamInterval * 1000;
  }
  worldWindow.setIgnoreMouseEvents(true);
  worldWindow.webContents.send('world:fly', { ...target, kind });
  petWindow?.webContents.send('pet:action', kind === 'food' ? 'food-tossed' : 'play');
  setActivity(kind === 'food' ? 'Watching for her treat' : 'Pouncing after the toy');
});
ipcMain.on('world:cancel', () => {
  pendingAim = null;
  activeAim = null;
  if (worldWindow && !worldWindow.isDestroyed()) {
    worldWindow.setIgnoreMouseEvents(true);
    worldWindow.hide();
  }
});
ipcMain.on('world:landed', (_event, kind) => {
  if (kind === 'food') { petWindow?.webContents.send('pet:action', 'fed'); setActivity('Enjoying a well-earned snack', 3400); }
  if (kind === 'food' || kind === 'done') flightOpen = false;
  if (!flightOpen && worldWindow && !worldWindow.isDestroyed()) worldWindow.hide();
});
