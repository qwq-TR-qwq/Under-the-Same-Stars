// 导航下拉「鼠标移开自动收起」回归测试
// 前提：外部静态服务器已在 8643 端口提供 index.html
const http = require('http');
const CDP_PORT = 9226;
const APP = 'http://127.0.0.1:8643/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
function httpGetJSON(url) {
  return new Promise((res, rej) => {
    http.get(url, r => { let d=''; r.on('data',c=>d+=c); r.on('end',()=>{ try{res(JSON.parse(d));}catch(e){rej(e);} }); }).on('error', rej);
  });
}
(async () => {
  const { spawn } = require('child_process');
  const edge = spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    ['--headless=new', '--disable-gpu', '--remote-debugging-port=' + CDP_PORT, '--window-size=1300,900', '--user-data-dir=' + process.env.TEMP + '\\edge_cdp_hover_' + Date.now(), 'about:blank'], { stdio: 'ignore' });
  let targets = null;
  for (let i = 0; i < 40; i++) { await sleep(250); try { targets = await httpGetJSON(`http://127.0.0.1:${CDP_PORT}/json`); if (targets && targets.length) break; } catch (e) {} }
  if (!targets) { console.log('CDP 连接失败'); edge.kill(); process.exit(1); }
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pending = {};
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; } };
  function send(method, params) { return new Promise(res => { const i = ++id; pending[i] = res; ws.send(JSON.stringify({ id: i, method, params: params || {} })); }); }
  async function evalJS(expr) {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (r.result && r.result.exceptionDetails) { console.log('EVAL异常: ' + JSON.stringify(r.result.exceptionDetails.text)); }
    return r.result && r.result.result ? r.result.result.value : undefined;
  }

  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: APP });
  await sleep(2500);

  const fine = await evalJS(`window.matchMedia('(hover:hover) and (pointer:fine)').matches`);
  console.log('finePointer=' + fine);
  const groupOpen = `document.querySelector('.nav-group').classList.contains('open')`;
  const btnReady = await evalJS(`!!document.querySelector('.nav-drop-btn')`);
  console.log('按钮存在=' + btnReady);
  const btn = JSON.parse(await evalJS(`(function(){var b=document.querySelector('.nav-drop-btn');if(!b)return '{"x":0,"y":0}';var r=b.getBoundingClientRect();return JSON.stringify({x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)});})()`));
  console.log('按钮坐标=' + JSON.stringify(btn));

  async function moveTo(x, y){ await send('Input.dispatchMouseEvent', { type:'mouseMoved', x, y }); }
  async function clickAt(x, y){
    await send('Input.dispatchMouseEvent', { type:'mousePressed', x, y, button:'left', clickCount:1 });
    await send('Input.dispatchMouseEvent', { type:'mouseReleased', x, y, button:'left', clickCount:1 });
  }

  // T1 鼠标进入按钮 → 点击展开 → open=true
  await moveTo(btn.x, btn.y); await sleep(120);
  await clickAt(btn.x, btn.y); await sleep(200);
  const t1 = await evalJS(groupOpen);
  console.log('T1 悬停+点击后 open=' + t1);

  // T2 鼠标移出到页面空白 → 延迟后 open 自动移除
  await moveTo(600, 720); await sleep(400);
  const t2 = await evalJS(groupOpen);
  console.log('T2 鼠标移开后 open=' + t2);
  const autoClose = (t1 === true && t2 === false);

  // T3 再次展开，鼠标移到下拉项（仍在 group 内）→ 不应误收起
  await moveTo(btn.x, btn.y); await sleep(120);
  await clickAt(btn.x, btn.y); await sleep(280);
  const item = JSON.parse(await evalJS(`(function(){var a=document.querySelector('.nav-group.open .nav-drop a');if(!a)return 'null';var r=a.getBoundingClientRect();return JSON.stringify({x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)});})()`));
  if (item && item.x != null) { await moveTo(item.x, item.y); await sleep(400); }
  const t3 = await evalJS(groupOpen);
  console.log('T3 鼠标移到下拉项后 open=' + t3 + (item && item.x != null ? '' : '（未找到下拉项，跳过）'));
  const stayOnItem = (t3 === true);

  // T4 再从下拉项移出到空白 → 应收起
  await moveTo(600, 720); await sleep(400);
  const t4 = await evalJS(groupOpen);
  console.log('T4 从下拉项移开后 open=' + t4);
  const closeFromItem = (t4 === false);

  const pass = fine && autoClose && stayOnItem && closeFromItem;
  console.log('RESULT ' + (pass ? 'PASS' : 'FAIL') + ` (fine:${fine} 移开自动收起:${autoClose} 悬停下拉项保持:${stayOnItem} 项上移开收起:${closeFromItem})`);
  ws.close(); edge.kill();
  process.exit(pass ? 0 : 2);
})().catch(e => { console.error('驱动异常:', e.message); process.exit(1); });
