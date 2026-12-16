const $ = (id) => document.getElementById(id);
let saveTimer;
const controls = {
  speed: $('speed'), roamInterval: $('frequency'), mischief: $('mischief'), roamArea: $('roam-area'),
  roamEnabled: $('roam-enabled'), cursorPlay: $('cursor-play'), idleAnimations: $('idle-animations'),
  thoughtBubbles: $('thought-bubbles'), alwaysOnTop: $('always-on-top'), launchAtLogin: $('launch-at-login')
};

function renderSettings(settings) {
  for (const [key, element] of Object.entries(controls)) {
    if (document.activeElement !== element) element.value = settings[key];
  }
  $('speed-value').textContent = `${controls.speed.value} px/s`;
  $('frequency-value').textContent = `every ${controls.roamInterval.value} sec`;
  $('mischief-value').textContent = `${controls.mischief.value}%`;
}

function currentSettings() {
  return {
    speed: Number(controls.speed.value), roamInterval: Number(controls.roamInterval.value),
    mischief: Number(controls.mischief.value), roamArea: controls.roamArea.value,
    roamEnabled: controls.roamEnabled.checked, cursorPlay: controls.cursorPlay.checked,
    idleAnimations: controls.idleAnimations.checked, thoughtBubbles: controls.thoughtBubbles.checked,
    alwaysOnTop: controls.alwaysOnTop.checked, launchAtLogin: controls.launchAtLogin.checked
  };
}

function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => window.desktop.updateSettings(currentSettings()), 180);
}

for (const key of ['speed', 'roamInterval', 'mischief']) {
  controls[key].addEventListener('input', () => {
    $('speed-value').textContent = `${controls.speed.value} px/s`;
    $('frequency-value').textContent = `every ${controls.roamInterval.value} sec`;
    $('mischief-value').textContent = `${controls.mischief.value}%`;
    saveSoon();
  });
}
for (const key of ['roamArea', 'roamEnabled', 'cursorPlay', 'idleAnimations', 'thoughtBubbles', 'alwaysOnTop', 'launchAtLogin']) {
  controls[key].addEventListener('change', saveSoon);
}

document.querySelectorAll('[data-action]').forEach((button) => {
  button.addEventListener('click', () => window.desktop.panelAction(button.dataset.action));
});
$('close').addEventListener('click', () => window.desktop.closePanel());
$('reset').addEventListener('click', () => window.desktop.updateSettings({
  roamEnabled: true, cursorPlay: false, speed: 330, roamInterval: 18, mischief: 48,
  roamArea: 'edges', idleAnimations: true, thoughtBubbles: true, alwaysOnTop: true, launchAtLogin: false
}));
window.desktop.onPanelSettings(renderSettings);
window.desktop.onPanelActivity((activity) => { $('activity').textContent = activity; });
window.desktop.getSettings().then(renderSettings);
addEventListener('keydown', (event) => { if (event.key === 'Escape') window.desktop.closePanel(); });
