'use strict';
// Engine: no DOM dependencies. Cell IDs 1..7 map to I,O,T,S,Z,J,L.
const SHAPES = [null, [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], [[2,2],[2,2]], [[0,3,0],[3,3,3],[0,0,0]], [[0,4,4],[4,4,0],[0,0,0]], [[5,5,0],[0,5,5],[0,0,0]], [[6,0,0],[6,6,6],[0,0,0]], [[0,0,7],[7,7,7],[0,0,0]]];
const COLORS = ['#101a14','#58d9df','#efd15c','#b38de3','#95d86c','#e67b76','#6b9fe9','#efa460'];
// Clockwise SRS kicks. Coordinates here use screen Y (positive downward).
const KICKS = [ [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]], [[0,0],[1,0],[1,1],[0,-2],[1,-2]], [[0,0],[1,0],[1,-1],[0,2],[1,2]], [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]] ];
const I_KICKS = [ [[0,0],[-2,0],[1,0],[-2,1],[1,-2]], [[0,0],[-1,0],[2,0],[-1,-2],[2,1]], [[0,0],[2,0],[-1,0],[2,-1],[-1,2]], [[0,0],[1,0],[-2,0],[1,2],[-2,-1]] ];
class TetrisEngine {
  constructor(sound = () => {}) { this.sound=sound; this.status='menu'; this.board=this.empty(); this.score=0;this.lines=0;this.level=1;this.active=null;this.next=0; }
  empty(){return Array.from({length:20},()=>Array(10).fill(0));}
  take(){if(!this.bag.length){this.bag=[1,2,3,4,5,6,7];for(let i=6;i>0;i--){const j=Math.floor(Math.random()*(i+1));[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]];}}return this.bag.pop();}
  start(){this.board=this.empty();this.score=0;this.lines=0;this.level=1;this.bag=[];this.next=this.take();this.status='playing';this.fall=0;this.lock=0;this.resets=0;this.spawn();this.sound('start');}
  spawn(){const id=this.next;this.next=this.take();this.active={id,m:SHAPES[id].map(r=>r.slice()),x:id===2?4:3,y:-1,r:0};this.lock=0;this.resets=0;this.fall=0;if(this.collides(this.active.m,this.active.x,this.active.y))this.end();}
  collides(m,x,y){return m.some((row,dy)=>row.some((v,dx)=>v&&(x+dx<0||x+dx>=10||y+dy>=20||(y+dy>=0&&this.board[y+dy][x+dx]))));}
  get grounded(){const a=this.active;return a&&this.collides(a.m,a.x,a.y+1);}
  resetLock(wasGrounded){if(wasGrounded&&this.resets<15){this.lock=0;this.resets++;}}
  move(dx){if(this.status!=='playing')return;const a=this.active,g=this.grounded;if(!this.collides(a.m,a.x+dx,a.y)){a.x+=dx;this.resetLock(g);this.sound('move');}}
  rotate(){if(this.status!=='playing'||this.active.id===2)return;const a=this.active,g=this.grounded,m=a.m[0].map((_,x)=>a.m.map(row=>row[x]).reverse());for(const [dx,dy] of (a.id===1?I_KICKS:KICKS)[a.r]){if(!this.collides(m,a.x+dx,a.y+dy)){a.m=m;a.x+=dx;a.y+=dy;a.r=(a.r+1)%4;this.resetLock(g);this.sound('rotate');return;}}}
  down(manual=false){if(this.status!=='playing')return false;const a=this.active;if(!this.collides(a.m,a.x,a.y+1)){a.y++;if(manual)this.score++;return true;}return false;}
  hardDrop(){if(this.status!=='playing')return;while(this.down())this.score+=2;this.fix();}
  fix(){const a=this.active;let above=false;a.m.forEach((row,dy)=>row.forEach((v,dx)=>{if(v){if(a.y+dy<0)above=true;else this.board[a.y+dy][a.x+dx]=v;}}));if(above){this.end();return;}const remaining=this.board.filter(row=>row.some(v=>!v)),count=20-remaining.length;this.board=[...Array.from({length:count},()=>Array(10).fill(0)),...remaining];this.score+=([0,100,300,500,800][count]||0)*this.level;this.lines+=count;this.level=1+Math.floor(this.lines/10);this.sound(count?'clear':'lock');this.spawn();}
  end(){this.status='over';this.sound('over');}
  pause(){if(this.status==='playing')this.status='paused';else if(this.status==='paused')this.status='playing';}
  tick(dt){if(this.status!=='playing')return;this.fall+=dt;const interval=Math.max(65,800*Math.pow(.8,this.level-1));while(this.fall>=interval){this.fall-=interval;if(!this.down()){this.fall=0;break;}}if(this.grounded){this.lock+=dt;if(this.lock>=500)this.fix();}else this.lock=0;}
}

class RetroAudio {
  constructor(){this.enabled=true;this.context=null;}
  unlock(){try{this.context ||= new (window.AudioContext||window.webkitAudioContext)();this.context.resume().catch(()=>{});}catch{}}
  play(event){if(!this.enabled||!this.context)return;const notes={move:[180],rotate:[300,450],lock:[110,80],clear:[440,554,659,880],over:[330,261,196,130],start:[330,440,659]}[event]||[];const ctx=this.context;notes.forEach((hz,i)=>{const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*.065;o.type='square';o.frequency.value=hz;g.gain.setValueAtTime(.035,t);g.gain.exponentialRampToValueAtTime(.001,t+.065);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.07);});}
}

class TFTRenderer {
  constructor(canvas){this.ctx=canvas.getContext('2d');this.ctx.imageSmoothingEnabled=false;}
  text(str,x,y,size=8,color='#a8b79b'){const c=this.ctx;c.fillStyle=color;c.font=`${size}px monospace`;c.textAlign='left';c.fillText(str,x,y);}
  block(x,y,id,s=12,ghost=false){const c=this.ctx;c.fillStyle=COLORS[id];if(ghost){c.strokeStyle=COLORS[id];c.globalAlpha=.3;c.strokeRect(x+1.5,y+1.5,s-3,s-3);c.globalAlpha=1;return;}c.fillRect(x+1,y+1,s-2,s-2);c.fillStyle='#ffffff40';c.fillRect(x+2,y+2,s-4,2);c.fillStyle='#0003';c.fillRect(x+2,y+s-4,s-4,2);}
  draw(g, remote=false) {
    const c = this.ctx, left = 8, top = 10, cell = 15, hud = 169;
    c.fillStyle = '#100b22';
    c.fillRect(0, 0, 240, 320);
    c.strokeStyle = '#6454ac';
    c.strokeRect(left - .5, top - .5, 151, 301);
    for (let y = 0; y < 20; y++) for (let x = 0; x < 10; x++) {
      const px = left + x * cell, py = top + y * cell;
      c.fillStyle = '#201737';
      c.fillRect(px, py, cell - 1, cell - 1);
      if (g.board[y][x]) this.block(px, py, g.board[y][x], cell);
    }

    const piece = g.active;
    if (piece) {
      let ghostY = piece.y;
      if (!remote) while (!g.collides(piece.m, piece.x, ghostY + 1)) ghostY++;
      piece.m.forEach((row, dy) => row.forEach((id, dx) => {
        if (!id) return;
        const x = left + (piece.x + dx) * cell;
        if (!remote && ghostY + dy >= 0) this.block(x, top + (ghostY + dy) * cell, id, cell, true);
        if (piece.y + dy >= 0) this.block(x, top + (piece.y + dy) * cell, id, cell);
      }));
    }

    for (const [label, value, y] of [
      ['PONTOS', g.score, 33], ['NÍVEL', g.level, 91], ['LINHAS', g.lines, 149]
    ]) {
      this.text(label, hud, y, 8, '#bcace4');
      const digits = String(value);
      this.text(digits, hud, y + 21, digits.length > 7 ? 12 : 15, '#fff2ff');
    }
    this.text('PRÓXIMA', hud, 207, 8, '#bcace4');
    SHAPES[g.next]?.forEach((row, y) => row.forEach((id, x) => {
      if (id) this.block(hud + x * 14, 219 + y * 14, id, 14);
    }));
    this.text(remote ? 'ESP32' : 'OFFLINE', hud, 302, 8, '#8cf8f2');
    if (g.status === 'paused') {
      c.fillStyle = '#100b22ee';
      c.fillRect(left, 128, 150, 65);
      this.text('PAUSADO', 29, 153, 18, '#8cf8f2');
      this.text('TOQUE EM CONTINUAR', 16, 170, 8, '#fff2ff');
    }
  }
}

function validState(state) {
  const bounded = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  if (!state || state.v !== 1 || !['playing','paused','over'].includes(state.status)) return false;
  if (state.screen !== state.status && !['menu','help'].includes(state.screen)) return false;
  if (!bounded(state.menuSelection, 0, 1) || !bounded(state.next, 1, 7)) return false;
  if (![state.score,state.lines,state.level].every(Number.isSafeInteger) ||
      state.score < 0 || state.lines < 0 || state.level < 1) return false;
  if (!Array.isArray(state.board) || state.board.length !== 20 ||
      !state.board.every(row => Array.isArray(row) && row.length === 10 &&
        row.every(id => bounded(id, 0, 7)))) return false;
  const piece = state.active;
  return piece && bounded(piece.id, 1, 7) && bounded(piece.x, -3, 9) && bounded(piece.y, -4, 19) &&
    Array.isArray(piece.m) && piece.m.length === 4 && piece.m.every(row =>
      Array.isArray(row) && row.length === 4 && row.every(id => id === 0 || id === piece.id)) &&
    piece.m.flat().filter(Boolean).length === 4;
}

// One HTTP request at a time. Read authoritative state after each write, even after a lost acknowledgement.
class EspHttp {
  constructor(onState, onError) {
    this.onState = onState;
    this.onError = onError;
    this.pending = [];
    this.ready = false;
    this.busy = false;
  }
  async request(path, method) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    try {
      const response = await fetch(path, {method, signal: controller.signal, cache: 'no-store', mode: 'same-origin'});
      if (!response.ok) throw Error('HTTP ' + response.status);
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }
  send(action) {
    if (!this.ready || this.pending.length >= 8) return;
    if (action === 'down' && this.pending.includes(action)) return;
    this.pending.push(action);
    this.poll();
  }
  async poll() {
    if (this.busy) return;
    clearTimeout(this.timer);
    if (document.hidden) { this.pending.length = 0; return; }
    this.busy = true;
    try {
      const action = this.pending.shift();
      if (action) {
        const reply = await this.request('/api/action?action=' + encodeURIComponent(action), 'POST');
        if (!reply.ok) throw Error('Comando recusado');
      }
      const state = await this.request('/api/state', 'GET');
      if (!validState(state)) throw Error('Estado inválido');
      this.ready = true;
      this.onState(state);
    } catch {
      this.ready = false;
      this.pending.length = 0;
      this.onError();
    } finally {
      this.busy = false;
      this.timer = setTimeout(() => this.poll(), this.ready ? (this.pending.length ? 0 : 100) : 1000);
    }
  }
}

if(typeof document!=='undefined'){
const $ = id => document.getElementById(id);
const audio = new RetroAudio(), renderer = new TFTRenderer($('display'));
const hostedByEsp = document.documentElement.dataset.host === 'esp32' && location.protocol === 'http:';
const game = hostedByEsp ? null : new TetrisEngine(event => audio.play(event));
let remote = null, last = 0, screen = 'menu', menuSelection = 0;
const overlay = $('overlay'), helpDialog = $('help-dialog');
const menuButtons = [$('start'), $('help')];

function selectMenu(index) {
  menuSelection = index;
  menuButtons.forEach((button, i) => button.classList.toggle('selected', i === index));
}

function showScreen(next) {
  if (screen !== next) clearInputs();
  screen = next;
  overlay.classList.toggle('hidden', !['menu', 'help'].includes(next));
  $('round-end').classList.toggle('hidden', next !== 'over');
  $('pause').disabled = next !== 'playing' && next !== 'paused';
  $('pause').textContent = next === 'paused' ? 'CONTINUAR' : 'PAUSAR';
  if (next === 'help' && !helpDialog.open) helpDialog.showModal();
  if (next !== 'help' && helpDialog.open) helpDialog.close();
}

const hardware = hostedByEsp ? new EspHttp(state => {
  remote = state;
  selectMenu(state.menuSelection);
  showScreen(state.screen);
  $('connection-status').textContent = 'Jogo executado no ESP32';
  $('menu-hint').textContent = 'Esquerda ↓ · Descer ↑ · Girar confirma';
  menuButtons.forEach(button => button.disabled = false);
  $('restart').disabled = false;
}, () => {
  clearInputs();
  const message = 'Aguardando o ESP32. Confira a conexão com TETRIS-ESP32.';
  $('connection-status').textContent = message;
  $('menu-hint').textContent = message;
  for (const button of [...menuButtons, $('restart'), $('pause')]) button.disabled = true;
}) : null;

function start() {
  clearInputs();
  if (hardware) return hardware.send(screen === 'over' ? 'restart' : 'start');
  audio.unlock();
  game.start();
  showScreen('playing');
}
function showHelp() {
  clearInputs();
  if (hardware) hardware.send('help');
  else showScreen('help');
}
function closeHelp() {
  if (hardware) hardware.send('back');
  else showScreen('menu');
}
function action(name) {
  if (hardware) {
    if (screen === 'help' && name === 'rotate') closeHelp();
    else hardware.send(name);
    return;
  }
  audio.unlock();
  if (screen === 'help') {
    if (name === 'rotate') closeHelp();
  } else if (screen === 'menu') {
    if (name === 'rotate') menuButtons[menuSelection].click();
    else if (name === 'left' || name === 'down') selectMenu(name === 'left' ? 1 : 0);
  } else if (name === 'pause') {
    game.pause(); showScreen(game.status); clearInputs();
  } else if (name === 'left') game.move(-1);
  else if (name === 'right') game.move(1);
  else if (name === 'rotate') game.rotate();
  else if (name === 'down') game.down(true);
  else if (name === 'drop') game.hardDrop();
}
const held = new Map();
function clearInputs() { held.clear(); }
function press(key, name) {
  action(name);
  if (screen === 'playing' && name === 'down') held.set(key, { name, wait: 45 });
}
function release(key) { held.delete(key); }
const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'rotate',ArrowDown:'down',Space:'drop',KeyP:'pause'};
window.addEventListener('keydown',e=>{if(helpDialog.open&&e.code!=='ArrowUp'||['INPUT','TEXTAREA','BUTTON'].includes(document.activeElement?.tagName)&&e.code==='Space')return;const name=keys[e.code];if(!name)return;e.preventDefault();if(!e.repeat)press(e.code,name);});window.addEventListener('keyup',e=>release(e.code));
$('start').onclick = start;
$('restart').onclick = start;
$('pause').onclick = () => action('pause');
$('help').onclick=showHelp;
$('close-help').onclick=closeHelp;
helpDialog.addEventListener('cancel', event => { event.preventDefault(); closeHelp(); });
selectMenu(0);
if (hardware) {
  $('connect').hidden = $('connect-menu').hidden = true;
  menuButtons.forEach(button => button.disabled = true);
  document.querySelector('.local').innerHTML = '<i></i> MODO ESP32';
  $('connection-title').textContent = 'ESP32 por Wi-Fi';
  $('connection-status').textContent = $('menu-hint').textContent = 'Lendo o estado do ESP32…';
  hardware.poll();
} else {
  // User-initiated top-level navigation from the hosted site. Only the embedded page accesses the API.
  $('connect').onclick = $('connect-menu').onclick = () => location.assign('http://192.168.4.1/');
}
function inactive() { clearInputs(); if (game?.status === 'playing') game.pause(); }
window.addEventListener('blur', inactive);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) inactive();
  hardware?.poll();
  last = 0;
});
function frame(t){const dt=last?Math.min(t-last,100):0;last=t;if(!document.hidden){for(const h of held.values()){h.wait-=dt;if(h.wait<=0){action(h.name);h.wait+=40;}}if (game) {
  game.tick(dt);
  if (screen !== 'help' && game.status !== screen) showScreen(game.status);
}
if (screen === 'playing' || screen === 'paused') renderer.draw(remote || game, Boolean(remote));}requestAnimationFrame(frame);}requestAnimationFrame(frame);
}
if(typeof module!=='undefined')module.exports={TetrisEngine,validState,SHAPES};
