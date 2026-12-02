const {test}=require('node:test');
const assert=require('node:assert/strict');
const {TetrisEngine,validState}=require('../dist/script.js');
function game(){const g=new TetrisEngine();g.start();return g;}
test('each 7-bag contains all seven pieces',()=>{const g=game();g.bag=[];for(let n=0;n<100;n++)assert.deepEqual(Array.from({length:7},()=>g.take()).sort(),[1,2,3,4,5,6,7]);});
test('walls, floor and placed cells block movement',()=>{const g=game();g.active={id:2,m:[[2,2],[2,2]],x:0,y:18,r:0};g.move(-1);assert.equal(g.active.x,0);assert.equal(g.down(),false);g.active.x=8;g.move(1);assert.equal(g.active.x,8);g.board[17][8]=1;assert.equal(g.collides(g.active.m,8,17),true);});
test('clears four lines, scores and advances level',()=>{const g=game();for(let y=16;y<20;y++)g.board[y]=Array(10).fill(2).map((v,x)=>x===4?0:v);g.lines=6;g.active={id:1,m:[[0,1,0,0],[0,1,0,0],[0,1,0,0],[0,1,0,0]],x:3,y:16,r:1};g.fix();assert.equal(g.lines,10);assert.equal(g.level,2);assert.equal(g.score,800);assert(g.board.every(r=>r.every(v=>v===0)));});
test('gravity, soft/hard drop, pause, lock and restart',()=>{const g=game();const y=g.active.y;g.tick(799);assert.equal(g.active.y,y);g.tick(1);assert.equal(g.active.y,y+1);g.pause();g.tick(1000);g.move(1);assert.equal(g.active.y,y+1);g.pause();const score=g.score;g.down(true);assert.equal(g.score,score+1);g.hardDrop();assert(g.board.flat().some(Boolean));assert(g.score>score+1);g.start();assert.equal(g.score,0);assert.equal(g.status,'playing');assert(g.board.flat().every(v=>!v));});
test('four rotations restore the same matrix',()=>{const g=game();for(let id=1;id<=7;id++){g.next=id;g.spawn();g.active.y=5;const before=JSON.stringify(g.active.m);for(let i=0;i<4;i++)g.rotate();assert.equal(JSON.stringify(g.active.m),before);}});
test('I piece kicks away from left wall',()=>{const g=game();g.active={id:1,m:[[0,0,1,0],[0,0,1,0],[0,0,1,0],[0,0,1,0]],x:-2,y:5,r:1};g.rotate();assert.equal(g.active.r,2);assert.equal(g.active.x,0);assert(!g.collides(g.active.m,g.active.x,g.active.y));});
test('blocked spawn and fixation above ceiling cause game over',()=>{const g=game();g.board[0].fill(1);g.next=2;g.spawn();assert.equal(g.status,'over');g.start();g.active={id:2,m:[[2,2],[2,2]],x:4,y:-1,r:0};g.fix();assert.equal(g.status,'over');});
test('lock delay fixes at 500 ms',()=>{const g=game();g.active={id:2,m:[[2,2],[2,2]],x:4,y:18,r:0};g.tick(499);assert.equal(g.board[19][4],0);g.tick(1);assert.equal(g.board[19][4],2);});
test('accepts the Wi-Fi firmware state including its 4x4 active piece and menu', () => {
  const g = game();
  const active = {id: 1, x: 3, y: -1, m: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]]};
  const state = {v: 1, board: g.board, active, next: 2, score: 0, lines: 0, level: 1,
    status: 'paused', screen: 'menu', menuSelection: 0};
  assert(validState(state));
  assert(validState({...state, status: 'playing', screen: 'playing'}));
  for (const invalid of [{board: []}, {active: null}, {level: 0}, {screen: 'unknown'}, {menuSelection: 9}]) {
    assert(!validState({...state, ...invalid}));
  }
});
test('random gameplay preserves board size, IDs and collision invariants',()=>{const g=game();for(let i=0;i<15000;i++){if(g.status==='over')g.start();const n=Math.random();if(n<.25)g.move(-1);else if(n<.5)g.move(1);else if(n<.7)g.rotate();else if(n<.8)g.hardDrop();else g.tick(100);assert.equal(g.board.length,20);assert(g.board.every(r=>r.length===10&&r.every(v=>v>=0&&v<=7)));if(g.status==='playing')assert(!g.collides(g.active.m,g.active.x,g.active.y));}});
