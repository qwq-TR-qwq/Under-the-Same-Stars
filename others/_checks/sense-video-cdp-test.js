// 共情体验「进入星星的视角」改为播放科普第二个视频（75 秒感官短片）专项验证
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const CDP_PORT = 9236, HTTP_PORT = 8653;
const ROOT = path.resolve(__dirname, '../..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

(async () => {
  const srv = http.createServer((req, rep) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    fs.readFile(f, (e, b) => {
      if (e) { rep.writeHead(404); rep.end('404'); return; }
      rep.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
      rep.end(b);
    });
  });
  await new Promise(r => srv.listen(HTTP_PORT, '127.0.0.1', r));
  const edge = spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    ['--headless=new', '--disable-gpu', '--remote-debugging-port=' + CDP_PORT, '--window-size=1300,900',
      '--user-data-dir=' + process.env.TEMP + '\\edge_cdp_sv_' + Date.now(), 'about:blank'], { stdio: 'ignore' });
  let targets = null;
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    try { targets = await new Promise((res, rej) => http.get('http://127.0.0.1:' + CDP_PORT + '/json', r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d))); }).on('error', rej)); if (targets.length) break; } catch (e) {}
  }
  if (!targets) { console.log('CDP 连接失败'); edge.kill(); srv.close(); process.exit(1); }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pending = {}; const consoleErrors = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; }
    if (m.method === 'Runtime.exceptionThrown') consoleErrors.push(JSON.stringify(m.params.exceptionDetails.text || m.params.exceptionDetails.exception));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push('console.error: ' + m.params.args.map(a => a.value || a.description).join(' '));
  };
  const send = (method, params) => new Promise(res => { const i = ++id; pending[i] = res; ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  async function evalJS(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) return '__ERR__:' + (r.result.exceptionDetails.text || ''); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: `http://127.0.0.1:${HTTP_PORT}/index.html?view=empathy` });
  await sleep(2600);

  let pass = 0, fail = 0;
  function check(name, cond, detail) { if (cond) { pass++; console.log('  PASS ' + name); } else { fail++; console.log('  FAIL ' + name + (detail !== undefined ? ' → ' + detail : '')); } }

  console.log('=== 1. 入口与提示语 ===');
  const init = await evalJS(`(function(){
    var b=document.querySelector('.emp-intro [data-act="open-sense"]');
    var tip=document.querySelector('.emp-intro .sense-caution');
    return { btn:!!b, text:b?b.textContent.trim():'', tip:tip?tip.textContent:'' };
  })()`);
  check('按钮文案为「进入星星的视角」', init.btn && init.text === '进入星星的视角', JSON.stringify(init));
  check('提示语说明为 75 秒感官短片', init.tip.indexOf('75 秒') >= 0, init.tip);

  console.log('=== 2. 点击播放科普第二个视频 ===');
  await evalJS(`document.querySelector('.emp-intro [data-act="open-sense"]').click();'ok'`);
  await sleep(500);
  const opened = await evalJS(`(function(){
    var o=document.getElementById('senseOverlay'), v=document.getElementById('senseVideo'), sim=document.getElementById('senseSim');
    return { on:o.classList.contains('on'), display:getComputedStyle(o).display,
      vShow:!!v && v.getBoundingClientRect().width>0, src:v?v.getAttribute('src'):'', poster:v?v.getAttribute('poster'):'',
      simHidden:sim?sim.hidden:null, overflow:document.body.style.overflow };
  })()`);
  check('浮层打开且可见', opened.on && opened.display === 'flex', JSON.stringify(opened));
  check('加载科普第二个视频 asset_02.mp4', opened.vShow && opened.src === 'others/videos/asset_02.mp4', JSON.stringify(opened));
  check('视频带封面图', opened.poster === 'images/asset_19.jpg', opened.poster);
  check('闪烁模拟默认收起，不遮挡视频', opened.simHidden === true, 'simHidden=' + opened.simHidden);
  check('打开时锁定页面滚动', opened.overflow === 'hidden', opened.overflow);

  console.log('=== 3. 可选闪烁与噪声模拟 ===');
  await evalJS(`document.getElementById('senseMore').click();'ok'`);
  await sleep(200);
  const simOn = await evalJS(`(function(){
    var sim=document.getElementById('senseSim'), v=document.getElementById('senseVideo'), more=document.getElementById('senseMore');
    return { shown:!sim.hidden, stage:!!sim.querySelector('.sense-stage'), sound:!!document.getElementById('senseSound'),
      videoPaused:v.paused, moreText:more.textContent.trim() };
  })()`);
  check('点击后展开闪烁与噪声模拟区', simOn.shown && simOn.stage && simOn.sound, JSON.stringify(simOn));
  check('展开模拟时暂停视频避免声音叠加', simOn.videoPaused === true, 'paused=' + simOn.videoPaused);
  check('按钮文案切换为收起', simOn.moreText === '收起闪烁与噪声模拟', simOn.moreText);
  await evalJS(`document.getElementById('senseMore').click();'ok'`);
  await sleep(150);
  check('再次点击可收起模拟区', (await evalJS(`document.getElementById('senseSim').hidden`)) === true);

  console.log('=== 4. 退出体验 ===');
  await evalJS(`document.getElementById('senseClose').click();'ok'`);
  await sleep(200);
  const closed = await evalJS(`(function(){
    var o=document.getElementById('senseOverlay'), v=document.getElementById('senseVideo');
    return { on:o.classList.contains('on'), paused:v.paused, overflow:document.body.style.overflow, simHidden:document.getElementById('senseSim').hidden };
  })()`);
  check('退出后浮层关闭、视频暂停、滚动恢复', !closed.on && closed.paused === true && closed.overflow === '' && closed.simHidden === true, JSON.stringify(closed));

  console.log('=== 5. 零 JS 异常 ===');
  check('无 console.error / exception', consoleErrors.length === 0, consoleErrors.join(' | '));

  console.log(`\n结果: PASS ${pass} / FAIL ${fail}`);
  ws.close(); edge.kill(); srv.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
