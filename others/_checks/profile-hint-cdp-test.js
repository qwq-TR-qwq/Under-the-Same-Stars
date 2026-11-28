// 孩子画像保存/清空交互回归测试
// 场景：① 内容为空→提示"画像内容为空" ② 未修改→提示"未修改" ③ 有变更→正常保存 ④ 清空→confirm 确认
// 前提：外部静态服务器已在 8643 端口提供 index.html
const http = require('http');
const CDP_PORT = 9228;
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
    ['--headless=new', '--disable-gpu', '--remote-debugging-port=' + CDP_PORT, '--window-size=1300,900', '--user-data-dir=' + process.env.TEMP + '\\edge_cdp_pf_' + Date.now(), 'about:blank'], { stdio: 'ignore' });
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
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) console.log('EVAL异常: ' + (r.result.exceptionDetails.text || ''));
    return r.result && r.result.result ? r.result.result.value : undefined;
  }

  await send('Page.enable'); await send('Runtime.enable');
  // 清空干净状态
  await send('Page.navigate', { url: APP });
  await sleep(2200);
  await evalJS(`localStorage.removeItem('xyn_child_profile_v1');localStorage.removeItem('xyn_memory_timeline_v1');'ok'`);
  await send('Page.reload'); await sleep(2200);

  const hint = `document.getElementById('pfHint') ? document.getElementById('pfHint').textContent : ''`;
  const clickSave = `document.querySelector('[data-pf-act=save]').click(); 'saved'`;
  const clickClear = `document.querySelector('[data-pf-act=clear]').click(); 'cleared'`;
  const tlCount = `window.__profile.timeline().length`;
  const results = {};

  // S1 内容全空点保存 → 提示"画像内容为空"，且时间线不增加
  await evalJS(`document.querySelectorAll('[data-pf]').forEach(function(i){i.value='';});'cleared-inputs'`);
  const tlBefore1 = await evalJS(tlCount);
  await evalJS(clickSave); await sleep(150);
  const h1 = await evalJS(hint);
  const tlAfter1 = await evalJS(tlCount);
  results.S1 = h1.indexOf('为空') >= 0 && tlAfter1 === tlBefore1;
  console.log('S1 空内容保存 → 提示「' + h1 + '」时间线' + tlBefore1 + '→' + tlAfter1 + ' : ' + (results.S1?'PASS':'FAIL'));

  // S2 填入内容点保存 → 正常保存，时间线+1
  await evalJS(`document.querySelector('[data-pf=name]').value='小宇';document.querySelector('[data-pf=age]').value='5岁';'filled'`);
  await evalJS(clickSave); await sleep(150);
  const h2 = await evalJS(hint);
  const savedName = await evalJS(`window.__profile.get().name`);
  const tlAfter2 = await evalJS(tlCount);
  results.S2 = h2.indexOf('已保存') >= 0 && savedName === '小宇' && tlAfter2 === tlAfter1 + 1;
  console.log('S2 有内容保存 → 提示「' + h2 + '」name=' + savedName + ' 时间线' + tlAfter2 + ' : ' + (results.S2?'PASS':'FAIL'));

  // S3 不改内容再次点保存 → 提示"未修改"，时间线不增加
  await evalJS(`document.querySelector('[data-pf=name]').value='小宇';document.querySelector('[data-pf=age]').value='5岁';'same'`);
  const tlBefore3 = await evalJS(tlCount);
  await evalJS(clickSave); await sleep(150);
  const h3 = await evalJS(hint);
  const tlAfter3 = await evalJS(tlCount);
  results.S3 = h3.indexOf('未修改') >= 0 && tlAfter3 === tlBefore3;
  console.log('S3 未修改保存 → 提示「' + h3 + '」时间线' + tlBefore3 + '→' + tlAfter3 + ' : ' + (results.S3?'PASS':'FAIL'));

  // S4 点清空 → confirm 弹窗（拒绝则不清除，接受则清除）
  // 4a 拒绝
  await send('Page.enable');
  await send('Runtime.evaluate', { expression: `window.__confirmResult=false; window.confirm=function(){return window.__confirmResult;}; 'mocked'`, returnByValue: true });
  const nameBefore4a = await evalJS(`window.__profile.get().name`);
  await evalJS(clickClear); await sleep(150);
  const nameAfter4a = await evalJS(`window.__profile.get().name`);
  results.S4a = nameBefore4a === '小宇' && nameAfter4a === '小宇';
  console.log('S4a 清空-取消 → name 保持 ' + nameAfter4a + ' : ' + (results.S4a?'PASS':'FAIL'));

  // 4b 接受
  await evalJS(`window.__confirmResult=true; 'accept'`);
  await evalJS(clickClear); await sleep(150);
  const nameAfter4b = await evalJS(`window.__profile.get().name`);
  const h4b = await evalJS(hint);
  results.S4b = !nameAfter4b && h4b.indexOf('已清空') >= 0;
  console.log('S4b 清空-确认 → name=' + nameAfter4b + ' 提示「' + h4b + '」 : ' + (results.S4b?'PASS':'FAIL'));

  const pass = Object.values(results).every(Boolean);
  console.log('RESULT ' + (pass ? 'PASS' : 'FAIL') + ' ' + JSON.stringify(results));
  ws.close(); edge.kill();
  process.exit(pass ? 0 : 2);
})().catch(e => { console.error('驱动异常:', e.message); process.exit(1); });
