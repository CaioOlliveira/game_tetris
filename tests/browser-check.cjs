// Optional Windows integration check using the installed Edge and native Node WebSocket.
const {spawn}=require('node:child_process');
const {mkdtempSync,writeFileSync,readFileSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join,resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const port=19348,profile=mkdtempSync(join(tmpdir(),'tetris-edge-'));
  const edge=spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',['--headless=new','--disable-gpu','--no-first-run',`--remote-debugging-port=${port}`,`--user-data-dir=${profile}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
  let ws, server;
  try{
    let targets;
    for(let i=0;i<80;i++){try{targets=await(await fetch(`http://127.0.0.1:${port}/json`)).json();if(targets.length)break;}catch{}await new Promise(r=>setTimeout(r,150));}
    assert(targets?.length,'Edge debugging unavailable');
    ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
    await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no;});
    let id=0;const pending=new Map(),errors=[];
    ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);};
    const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
    const evaluate=async expression=>(await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value;
    await call('Runtime.enable');await call('Page.enable');
    await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    await call('Page.navigate',{url:pathToFileURL(resolve('dist/index.html')).href});
    for(let i=0;i<60;i++){if(await evaluate('document.readyState === "complete" && !!document.getElementById("start")'))break;await new Promise(r=>setTimeout(r,150));}
    assert(await evaluate('!!document.getElementById("display").getContext("2d")'));
    assert.equal(await evaluate('document.getElementById("display").width'),240);
    await call('Page.captureScreenshot',{format:'png'}).then(r=>writeFileSync(join(tmpdir(),'tetris-desktop.png'),Buffer.from(r.data,'base64')));
    await evaluate('document.getElementById("start").click()');
    assert(await evaluate('document.getElementById("overlay").classList.contains("hidden")'));
    await call('Input.dispatchKeyEvent',{type:'keyDown',code:'Space',key:' '});await call('Input.dispatchKeyEvent',{type:'keyUp',code:'Space',key:' '});
    await evaluate('document.getElementById("pause").click()');
    await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    assert.equal(await evaluate('document.querySelectorAll(".controls button").length'), 1);
    assert.equal(await evaluate('document.getElementById("pause").textContent'), 'CONTINUAR');
    await evaluate('document.getElementById("pause").click()');
    const sizes=await evaluate('({body:document.body.scrollWidth,viewport:innerWidth,ratio:document.getElementById("display").getBoundingClientRect().width/document.getElementById("display").getBoundingClientRect().height})');
    assert(sizes.body<=sizes.viewport);assert(Math.abs(sizes.ratio-.75)<.01);
    await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true}).then(r=>writeFileSync(join(tmpdir(),'tetris-mobile.png'),Buffer.from(r.data,'base64')));
    const header = readFileSync('firmware/TetrisESP32_WiFi/site.h', 'utf8');
    const html = header.split('R"SITE(')[1].split(')SITE"')[0];
    const state = {v:1, board:Array.from({length:20},()=>Array(10).fill(0)),
      active:{id:1,m:[[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],x:3,y:-1},
      next:2,score:0,lines:0,level:1,status:'paused',screen:'menu',menuSelection:0};
    const commands = [];
    let available = true;
    server = require('node:http').createServer((req,res) => {
      const url = new URL(req.url,'http://localhost');
      if (url.pathname === '/') { res.setHeader('Content-Type','text/html; charset=utf-8'); res.end(html); return; }
      if (!available) { res.writeHead(503); res.end(); return; }
      res.setHeader('Content-Type','application/json');
      if (req.method === 'GET' && url.pathname === '/api/state') { res.end(JSON.stringify(state)); return; }
      if (req.method === 'POST' && url.pathname === '/api/action') {
        commands.push(url.searchParams.get('action'));
        res.end('{"ok":true}'); return;
      }
      res.writeHead(404); res.end();
    });
    await new Promise(ok => server.listen(0,'127.0.0.1',ok));
    await call('Page.navigate',{url:'http://127.0.0.1:'+server.address().port});
    const until = async expr => {
      for(let i=0;i<80;i++){
        if(await evaluate(expr)) return;
        await new Promise(ok=>setTimeout(ok,50));
      }
      assert.fail(expr);
    };
    await until('document.querySelector("#connection-status")?.textContent === "Jogo executado no ESP32"');
    await evaluate('document.getElementById("start").click()');
    await new Promise(ok=>setTimeout(ok,250));
    assert.deepEqual(commands,['start']);
    assert(await evaluate('!document.getElementById("overlay").classList.contains("hidden")'));
    state.screen = state.status = 'playing';
    await until('document.getElementById("overlay").classList.contains("hidden")');
    await evaluate('document.getElementById("pause").click()');
    state.screen = state.status = 'paused';
    await until('document.getElementById("pause").textContent === "CONTINUAR"');
    state.screen = 'help';
    await until('document.getElementById("help-dialog").open');
    await evaluate('document.getElementById("close-help").click()');
    state.screen = 'menu';
    await until('!document.getElementById("help-dialog").open');
    assert.deepEqual(commands,['start','pause','back']);
    available = false;
    await until('document.getElementById("start").disabled');
    available = true;
    await until('!document.getElementById("start").disabled');
    assert.deepEqual(errors,[]);
    console.log('Passed: offline, embedded HTTP site, authoritative state, actions, help, reconnect and mobile layout.');
    await call('Browser.close');
  }finally{ws?.close();edge.kill();server?.close();server?.closeAllConnections();}
})().catch(e=>{console.error(e);process.exitCode=1;});
