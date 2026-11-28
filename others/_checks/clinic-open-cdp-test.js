/* 回归：就医准备单浮层从「AI 工具箱」外部打开时必须真实可见
 * 背景：clinicMask 原本嵌在 display:none 的 section.chat-page 内，
 *       从工具箱点「打开就医准备单」时只加 open 类会因祖先隐藏而宽高为 0（看不见）。
 * 验证：打开后浮层提升到 body、position:fixed、有真实尺寸；关闭后移回原容器。
 */
const APP = 'http://127.0.0.1:8643/index.html';
const http = require('http');
const { spawn } = require('child_process');
const port = 9226;
const edge = spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ['--headless=new', `--remote-debugging-port=${port}`, '--no-first-run', 'about:blank']);
function findWs(){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port,path:'/json/list'},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{const t=JSON.parse(d).find(x=>x.type==='page');t?res(t.webSocketDebuggerUrl):rej('no page')}catch(e){rej(e)}});}).on('error',rej);});}
(async()=>{
  for(let i=0;i<20;i++){try{await findWs();break;}catch(e){await new Promise(r=>setTimeout(r,300));}}
  const ws=new WebSocket(await findWs());await new Promise(r=>{ws.onopen=r;});let id=0;const cbs={};
  ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&cbs[d.id])cbs[d.id](d);};
  function send(method,params){return new Promise(res=>{id++;cbs[id]=res;ws.send(JSON.stringify({id,method,params:params||{}}));});}
  async function evalJS(expr){const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});if(r.result&&r.result.exceptionDetails)return 'EXCEPTION';return r.result&&r.result.result?r.result.result.value:undefined;}
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  let pass=0, fail=0;
  function check(name, ok, detail){ if(ok){pass++;console.log('  PASS '+name);}else{fail++;console.log('  FAIL '+name+(detail?' :: '+JSON.stringify(detail):''));} }
  await send('Page.enable');await send('Runtime.enable');
  await send('Page.navigate',{url:APP});await sleep(2200);

  console.log('\n=== 从 AI 工具箱打开就医准备单 ===');
  await evalJS(`switchView('toolkit');'ok'`);await sleep(200);
  await evalJS(`document.querySelector('.tk-tab[data-tab="clinic"]').click();'ok'`);await sleep(150);
  // 记录原始父容器
  const home = await evalJS(`(function(){var m=document.getElementById('clinicMask');window.__origHome=m.parentNode.id||m.parentNode.className;return window.__origHome;})()`);
  check('浮层初始嵌在隐藏聊天容器内', /chat-page/.test(home||''), home);
  await evalJS(`document.querySelector('[data-act="open-clinic"]').click();'ok'`);await sleep(300);
  const opened = await evalJS(`(function(){var m=document.getElementById('clinicMask');var cs=getComputedStyle(m);var r=m.getBoundingClientRect();return {open:m.classList.contains('open'),parentIsBody:m.parentNode===document.body,pos:cs.position,w:r.width,h:r.height,display:cs.display};})()`);
  check('打开后浮层 open 且提升到 body', opened.open===true && opened.parentIsBody===true, opened);
  check('浮层 position:fixed', opened.pos==='fixed', opened);
  check('浮层真实可见（宽高 > 0）', opened.w>100 && opened.h>100, opened);

  console.log('\n=== 关闭后移回原容器 ===');
  await evalJS(`document.getElementById('clinicClose').click();'ok'`);await sleep(200);
  const closed = await evalJS(`(function(){var m=document.getElementById('clinicMask');var p=m.parentNode;return {open:m.classList.contains('open'),backInChat:(p.className||'').indexOf('chat-page')>=0,pos:getComputedStyle(m).position};})()`);
  check('关闭后 open 类移除', closed.open===false, closed);
  check('关闭后移回原聊天容器', closed.backInChat===true, closed);
  check('关闭后 position 复位', closed.pos!=='fixed', closed);

  console.log('\n=== 再次打开（幂等）===');
  await evalJS(`if(window.__clinic&&window.__clinic.open)window.__clinic.open();'ok'`);await sleep(200);
  const reopened = await evalJS(`(function(){var m=document.getElementById('clinicMask');var r=m.getBoundingClientRect();return {open:m.classList.contains('open'),parentIsBody:m.parentNode===document.body,w:r.width,h:r.height};})()`);
  check('再次打开仍可见', reopened.open===true && reopened.parentIsBody===true && reopened.w>100, reopened);
  await evalJS(`if(window.__clinic&&window.__clinic.close)window.__clinic.close();'ok'`);

  console.log('\n=== 家庭浮层内原入口仍可用 ===');
  await evalJS(`switchView('family');document.getElementById('clinicOpen').click();'ok'`);await sleep(250);
  const fam = await evalJS(`(function(){var m=document.getElementById('clinicMask');var r=m.getBoundingClientRect();return {open:m.classList.contains('open'),parentIsBody:m.parentNode===document.body,w:r.width,h:r.height};})()`);
  check('家庭入口打开也可见', fam.open===true && fam.parentIsBody===true && fam.w>100, fam);
  await evalJS(`if(window.__clinic&&window.__clinic.close)window.__clinic.close();'ok'`);

  console.log('\n============================');
  console.log(`结果: PASS ${pass} / FAIL ${fail}`);
  console.log('============================');
  edge.kill();process.exit(fail?1:0);
})().catch(e=>{console.error(e);try{}catch(_){}process.exit(2);});
