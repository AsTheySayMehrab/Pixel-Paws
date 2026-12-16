const stage = document.querySelector('.pet-stage');
const speech = document.getElementById('speech');
const sparkles = document.getElementById('sparkles');
let resetTimer;
let preferences = { idleAnimations: true, thoughtBubbles: true };

const lines = {
  feed: ['mrrp! tiny snack!!', 'the good crunchy ones ♡', 'I will treasure this forever'],
  'food-tossed': ['incoming snack?!', 'is that for me?', 'I am watching it very carefully'],
  fed: ['snack acquired! ♡', 'perfect landing, delicious', '10/10, would catch again'],
  play: ['THE TOY! THE TOY!', 'watch this pounce', 'no thoughts, just zoomies'],
  pet: ['excellent scritch technique', 'purrrr. you may continue', 'head empty, heart full ♡'],
  wander: ['just checking this corner', 'anything interesting over here?', 'boop! desktop patrol'],
  stretch: ['front paws out... back paws out...', 'a very important stretch', '*becomes 4 pixels longer*'],
  groom: ['wash wash wash', 'one tiny paw at a time', 'self care is important'],
  sniff: ['what is that smell?', 'investigating this pixel', 'hmm. suspicious.'],
  watch: ['your cursor is doing a dance', 'I am supervising', 'where are you going?'],
  nap: ['just a micro-nap...', 'zzz... still listening', 'five more minutes'],
  'tail-chase': ['gotcha! ...wait', 'is that thing following me?', 'round and round!'],
  chirp: ['mrrrow?', 'brrp!', 'pspspspsps?']
};
const actionClasses = ['playing', 'pet', 'wander', 'stretch', 'groom', 'sniff', 'watch', 'nap', 'tail-chase', 'chirp'];

function showAction(action) {
  const idleAction = ['stretch', 'groom', 'sniff', 'watch', 'nap', 'tail-chase', 'chirp'].includes(action);
  if (idleAction && !preferences.idleAnimations) return;
  const choices = lines[action] || lines.pet;
  speech.textContent = choices[Math.floor(Math.random() * choices.length)];
  speech.classList.toggle('show', preferences.thoughtBubbles);
  stage.classList.remove(...actionClasses);
  if (action === 'play' || action === 'food-tossed') stage.classList.add('playing');
  else if (action === 'pet' || action === 'feed' || action === 'fed') {
    stage.classList.add('pet');
    sparkles.classList.remove('show');
    void sparkles.offsetWidth;
    sparkles.classList.add('show');
  } else if (action === 'wander' || idleAction) stage.classList.add(action);
  clearTimeout(resetTimer);
  resetTimer = setTimeout(() => {
    speech.classList.remove('show');
    stage.classList.remove(...actionClasses);
    sparkles.classList.remove('show');
  }, action === 'nap' ? 3600 : 2100);
}

document.getElementById('cat').addEventListener('click', () => {
  window.desktop.interact();
  showAction('pet');
});
document.getElementById('cat').addEventListener('contextmenu', (event) => {
  event.preventDefault();
  window.desktop.roam();
});
window.desktop.onAction(showAction);
window.desktop.onSettings((settings) => { preferences = settings; });
window.desktop.onWalkDirection((direction) => {
  stage.classList.toggle('walking', direction !== 'idle');
  document.getElementById('cat').classList.toggle('walk-left', direction === 'left');
});

function blink() {
  if (preferences.idleAnimations && !stage.classList.contains('nap')) {
    stage.classList.add('blink');
    setTimeout(() => stage.classList.remove('blink'), 140);
  }
  setTimeout(blink, 2200 + Math.random() * 4400);
}
setTimeout(blink, 1300);
setTimeout(() => showAction('wander'), 900);
