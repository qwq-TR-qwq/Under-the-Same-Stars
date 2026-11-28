// 全站打印/保存按钮落实审计：hook window.print / window.open / Blob 下载，逐个触发验证真实调用
// 前提：外部静态服务器已在 8643 端口提供 index.html
const http = require('http');
const CDP_PORT = 9230;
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
    ['--headless=new', '--disable-gpu', '--remote-debugging-port=' + CDP_PORT, '--window-size=1300,900', '--user-data-dir=' + process.env.TEMP + '\\edge_cdp_print_' + Date.now(), 'about:blank'], { stdio: 'ignore' });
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
    if (r.result && r.result.exceptionDetails) console.log('EVAL异常: ' + (r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description || r.result.exceptionDetails.text));
    return r.result && r.result.result ? r.result.result.value : undefined;
  }
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: APP });
  await sleep(2600);

  // 注入钩子：print / open / a.click(下载)
  await evalJS(`
    window.__printCalls = 0;
    window.print = function(){ window.__printCalls++; };
    window.__openCalls = 0;
    window.open = function(){ window.__openCalls++; return { document:{ write:function(){}, close:function(){} }, print:function(){ window.__printCalls++; }, focus:function(){} }; };
    window.__dlCalls = 0;
    var _click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function(){ if(this.download){ window.__dlCalls++; return; } return _click.apply(this, arguments); };
    'hooks-ready';
  `);

  const R = {};
  // 1) 画像-查看 弹层存在 + 打印/保存
  await evalJS(`window.__profile.set({name:'小宇',age:'5岁'}); window.__profile.recordSnapshot({name:'小宇',age:'5岁'},'首次填写'); window.__profile.set({name:'小宇',age:'6岁'}); window.__profile.recordSnapshot({name:'小宇',age:'6岁'},'更新'); 'seeded'`);
  await evalJS(`window.__profile.openView('view')`); await sleep(150);
  R['画像查看-弹层渲染'] = await evalJS(`!!document.querySelector('#pfvLayer .pfv-paper') && document.querySelectorAll('#pfvLayer .pfv-item').length>=2`);
  await evalJS(`document.querySelector('#pfvLayer [data-pfv=print]').click()`); await sleep(500);
  R['画像查看-打印调用'] = await evalJS(`window.__printCalls>0`);
  await evalJS(`window.__printCalls=0`);
  await evalJS(`document.querySelector('#pfvLayer [data-pfv=save]').click()`); await sleep(80);
  R['画像查看-保存下载'] = await evalJS(`window.__dlCalls>0`);
  await evalJS(`window.__dlCalls=0`);
  // 单版本查看
  await evalJS(`var b=document.querySelector('#pfvLayer [data-pfv=sel][data-i="0"]'); if(b)b.click();`); await sleep(80);
  R['画像-单版本切换'] = await evalJS(`document.querySelector('#pfvLayer .pfv-lead').textContent.indexOf('第 1 次')>=0`);
  await evalJS(`window.__profile.closeView()`);
  // 2) 成长轨迹 + 打印/保存
  await evalJS(`window.__profile.openView('track')`); await sleep(120);
  R['成长轨迹-渲染'] = await evalJS(`document.querySelectorAll('#pfvLayer .pfv-ver').length>=2 && document.querySelector('#pfvLayer').textContent.indexOf('有更新')>=0`);
  await evalJS(`window.__printCalls=0; document.querySelector('#pfvLayer [data-pfv=print]').click()`); await sleep(500);
  R['成长轨迹-打印调用'] = await evalJS(`window.__printCalls>0`);
  await evalJS(`window.__profile.closeView()`);

  // 3) 就医单打印：生成后点 cpGo
  await evalJS(`var b=document.getElementById('clinicOpen'); if(b)b.click(); 'open'`); await sleep(150);
  await evalJS(`var b=document.getElementById('clMake'); if(b)b.click(); 'make'`); await sleep(150);
  await evalJS(`window.__printCalls=0; var b=document.getElementById('cpGo'); if(b)b.click(); 'goprint'`); await sleep(80);
  R['就医单-打印调用'] = await evalJS(`window.__printCalls>0`);
  // 关闭就医层
  await evalJS(`var b=document.querySelector('#clinicPrint .cp-ops [data-act=close], #clinicPrint .cp-close, #clinicPrint [data-cp=close]'); if(b)b.click(); 'closed'`); await sleep(80);

  // 4) 工具箱 社交故事打印：seed 故事 → reload → 点打印按钮 → 打印层 → tkGo
  await evalJS(`localStorage.setItem('xyn_story_v1', JSON.stringify({scene:'看医生',data:{title:'看医生的小故事',steps:['第一句','第二句','第三句','第四句'],tip:'深呼吸'}})); 'seeded-story'`);
  await send('Page.reload'); await sleep(2400);
  // 重新注入钩子（reload 后丢失）
  await evalJS(`
    window.__printCalls=0;
    window.print=function(){window.__printCalls++;};
    window.__openCalls=0;
    window.open=function(){window.__openCalls++;return {document:{write:function(){},close:function(){}},print:function(){window.__printCalls++;},focus:function(){}};};
    window.__dlCalls=0;
    var _ck=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){if(this.download){window.__dlCalls++;return;}return _ck.apply(this,arguments);};
    'rehooked';
  `);
  R['工具箱-打印按钮渲染'] = await evalJS(`!!document.querySelector('[data-act=print-story]')`);
  await evalJS(`var b=document.querySelector('[data-act=print-story]'); if(b)b.click(); 'ps'`); await sleep(150);
  R['工具箱-打印层生成'] = await evalJS(`!!document.getElementById('tkGo') && document.getElementById('toolkitPrint').classList.contains('show')`);
  await evalJS(`window.__printCalls=0; var b=document.getElementById('tkGo'); if(b)b.click(); 'tkprint'`); await sleep(120);
  R['工具箱-打印调用'] = await evalJS(`window.__printCalls>0`);
  await evalJS(`var b=document.getElementById('tkClose'); if(b)b.click(); 'tkclose'`); await sleep(80);

  // 5) 给我自己 沟通卡打印（新窗口）
  await evalJS(`window.__printCalls=0; window.__openCalls=0; window.__myself.printCards(); 'pcards'`); await sleep(450);
  R['沟通卡-新窗口打印'] = await evalJS(`window.__openCalls>0 && window.__printCalls>0`);

  // 6) 成长档案包导出
  await evalJS(`window.__dlCalls=0; window.__extras.exportOne('bundle'); 'exp'`); await sleep(80);
  R['成长档案包-下载'] = await evalJS(`window.__dlCalls>0`);

  console.log('RESULT ' + JSON.stringify(R, null, 2));
  const pass = Object.values(R).every(Boolean);
  console.log('SUMMARY ' + (pass?'PASS':'FAIL'));
  ws.close(); edge.kill();
  process.exit(pass ? 0 : 2);
})().catch(e => { console.error('驱动异常:', e.message); process.exit(1); });
