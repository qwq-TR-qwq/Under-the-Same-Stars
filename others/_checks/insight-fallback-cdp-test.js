// 成长档案「让 AI 写一句回顾」本地兜底专项验证
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const CDP_PORT = 9242, HTTP_PORT = 8655;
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
      '--user-data-dir=' + process.env.TEMP + '\\edge_cdp_insight_' + Date.now(), 'about:blank'], { stdio: 'ignore' });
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
  await send('Page.navigate', { url: `http://127.0.0.1:${HTTP_PORT}/index.html?view=growth#archive` });
  await sleep(2600);
  // 复现用户截图状态：4 次累计打卡、1 版计划、0 微行动、0 记忆事件
  await evalJS(`localStorage.setItem('xyn_plan_v1',JSON.stringify({checks:{d1:true,d2:true,d3:true,d4:true}}));
    localStorage.setItem('xyn_plan_hist_v1',JSON.stringify([{}]));
    localStorage.setItem('xyn_microacts_v1',JSON.stringify({}));
    window.__extras.renderArchive();'ok'`);
  await sleep(200);

  let pass = 0, fail = 0;
  function check(name, cond, detail) { if (cond) { pass++; console.log('  PASS ' + name); } else { fail++; console.log('  FAIL ' + name + (detail !== undefined ? ' → ' + detail : '')); } }

  console.log('=== 1. 本地回顾函数（纯统计，离线可用） ===');
  const empty = await evalJS(`window.__extras.localInsight({checks:0,planHistory:[],microDone:0,timeline:[]})`);
  const withData = await evalJS(`window.__extras.localInsight({checks:4,planHistory:[{}],microDone:0,timeline:[]})`);
  const rich = await evalJS(`window.__extras.localInsight({checks:9,planHistory:[{},{}],microDone:3,timeline:[{text:'a'},{text:'b'}]})`);
  check('空数据不编造事实并给温和起步建议', empty.indexOf('记录刚刚开始') === 0 && empty.indexOf('打卡') >= 0, empty);
  check('有数据如实引用打卡与计划版本', withData.indexOf('累计打卡 4 次') >= 0 && withData.indexOf('陪伴计划迭代了 1 版') >= 0, withData);
  check('多版本时建议保持稳定节奏', rich.indexOf('保持稳定节奏') >= 0 && rich.indexOf('完成 3 件微行动') >= 0, rich);
  check('回顾均不超过 80 字', [empty, withData, rich].every(x => x.length <= 80), [empty.length, withData.length, rich.length].join(','));
  check('不含疗效承诺或夸大措辞', [empty, withData, rich].every(x => !/治愈|疗效|包治|一定/.test(x)));

  console.log('=== 2. AI 未接入时走本地兜底 ===');
  await evalJS(`window.__aiReady=function(){return false;}; window.__extras.aiInsight(); 'ok'`);
  await sleep(150);
  const offlineNote = await evalJS(`document.getElementById('exAiNote').textContent`);
  check('显示本地回顾而非空泛失败文案', offlineNote.indexOf('累计打卡') >= 0 && offlineNote.indexOf('暂时没能生成回顾') < 0, offlineNote);
  check('明确提示当前未接入 AI', offlineNote.indexOf('当前未接入 AI') >= 0, offlineNote);

  console.log('=== 3. AI 接口限流/失败时走本地兜底 ===');
  await evalJS(`window.__aiReady=function(){return true;}; window.__aiJSON=function(m,cb){cb(null,'没有这个模型的调用权限（免费额度已过期，或未开通按量付费）');}; window.__extras.aiInsight(); 'ok'`);
  await sleep(150);
  const failNote = await evalJS(`document.getElementById('exAiNote').textContent`);
  check('接口失败仍生成本地回顾', failNote.indexOf('累计打卡 4 次') >= 0 && failNote.indexOf('暂时没能生成回顾') < 0, failNote);
  check('明确提示 AI 暂不可用原因', failNote.indexOf('AI 暂不可用') >= 0 && failNote.indexOf('免费额度') >= 0, failNote);

  console.log('=== 4. AI 正常返回时优先使用 AI 回顾 ===');
  await evalJS(`window.__aiJSON=function(m,cb){cb({note:'这四周你坚持得很稳，下周继续每天五分钟就好。'});}; window.__extras.aiInsight(); 'ok'`);
  await sleep(150);
  const aiNote = await evalJS(`document.getElementById('exAiNote').textContent`);
  check('优先展示 AI 回顾', aiNote.indexOf('这四周你坚持得很稳') >= 0, aiNote);
  check('AI 成功时不显示本地兜底提示', aiNote.indexOf('本地统计回顾') < 0, aiNote);

  console.log('=== 5. 客观统计与稳定性 ===');
  const metrics = await evalJS(`Array.prototype.slice.call(document.querySelectorAll('.ex-metrics b')).map(function(b){return b.textContent;}).join(',')`);
  check('客观统计数字保持不变', metrics === '4,1,0,0', metrics);
  check('零 JS 异常与 console.error', consoleErrors.length === 0, consoleErrors.join(' | '));

  console.log(`\nRESULT ${fail === 0 ? 'PASS' : 'FAIL'} ${pass}/${pass + fail}`);
  ws.close(); edge.kill(); srv.close();
  process.exit(fail === 0 ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
