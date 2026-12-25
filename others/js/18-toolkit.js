/* 星夜入眠 · AI 工具箱（v13.0 · 国赛增强）
 * 把科普内容升级为「家长与特教老师能真正拿来用」的工具：
 *  1) 社交故事生成器（AI 生成，第一人称、描述句:指导句约 3:1，可打印）
 *  2) 视觉提示卡（把日常活动拆成步骤，可打印）
 *  3) 行为记录表（ABC 前因-行为-后果，本机存储 + 汇总）
 *  4) 就医准备单（复用 13-clinic.js，已有 25 项观察 + A4 打印）
 * 依赖：window.__aiJSON / window.__aiReady（03-ai-core.js）
 * 数据仅存本机，不上传。
 */
(function () {
  'use strict';
  var root = document.querySelector('.site-view[data-view="toolkit"]');
  if (!root) return;
  var body = root.querySelector('#toolBody');
  if (!body) return;
  var K_STORY = 'xyn_story_v1', K_VISUAL = 'xyn_visual_v1', K_ABC = 'xyn_abc_v1';
  var tab = 'story';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function read(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function fmt(ts) { var d = new Date(ts); return isNaN(d.getTime()) ? '' : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2); }

  /* ---------- 本地兜底模板 ---------- */
  function localStory(scene) {
    scene = scene || '去一个陌生的地方';
    return {
      title: '关于「' + scene + '」的小故事',
      steps: [
        '有时候，我要去「' + scene + '」。',
        '那里可能有很多人，声音也可能有点大。',
        '我可以先停下来，深呼吸，看看周围。',
        '我可以牵着大人的手，或者戴上耳机。',
        '如果我觉得不舒服，我可以告诉大人「我想安静一下」。',
        '大人会帮助我。我可以一点一点地适应。',
        '做完这件事，我可以休息，做我最喜欢的事。'
      ],
      tip: '读故事时保持平和语气，可在真实场景前反复阅读；仅需理解，不要求孩子复述。',
      offline: true
    };
  }
  var VISUAL_KITS = [
    { k: /洗手|冲手|肥皂|泡沫/, steps: ['打开水龙头，把手淋湿', '挤一点肥皂，搓出泡泡', '搓搓手心、手背和手指', '用清水把泡泡冲干净', '用毛巾把手擦干', '关好水龙头，完成啦'] },
    { k: /刷牙|牙膏|牙刷|牙齿/, steps: ['拿好牙刷，挤上牙膏', '先用清水沾湿牙刷', '刷上面一排牙齿', '再刷下面一排牙齿', '漱漱口，把泡泡吐掉', '把牙刷放回杯子里'] },
    { k: /洗脸|毛巾|擦脸/, steps: ['把毛巾用水浸湿', '轻轻擦擦脸和额头', '擦擦鼻子和下巴', '把毛巾拧干', '把毛巾挂回原处', '照照镜子，真干净'] },
    { k: /书包|整理|收拾|收纳/, steps: ['把桌上的东西拿下来', '把书和本子放整齐', '装进书包的大口袋', '把文具放进小口袋', '拉好书包拉链', '把书包放到固定位置'] },
    { k: /睡觉|上床|床|午睡/, steps: ['把玩具放回原位', '换上舒服的睡衣', '躺到小床上盖好被子', '调暗房间里的灯', '安静地听一个故事', '闭上眼睛，晚安'] },
    { k: /吃饭|吃饭|饭|勺|碗|点心/, steps: ['洗干净小手', '坐到餐桌旁', '拿好碗和勺子', '一口一口慢慢吃', '吃完后擦擦嘴', '把碗勺放进水池'] },
    { k: /上厕所|厕所|马桶|小便|大便/, steps: '走进卫生间|关好门|把裤子拉下来|坐在马桶上|用纸擦干净|提好裤子并冲水|洗洗手'.split('|') },
    { k: /穿衣|穿鞋|穿袜|衣服|鞋子|外套/, steps: ['把衣服拿在手里', '先穿一只袖子', '再穿另一只袖子', '扣好扣子或拉好拉链', '穿好鞋子并粘好搭扣', '照照镜子，穿整齐啦'] },
    { k: /出门|去学校|上学|公园/, steps: ['整理好要带的东西', '穿上外套和鞋子', '和大人牵好手', '走到门口拿好钥匙', '慢慢走，注意看路', '到了目的地说一声'] }
  ];
  function localVisual(act) {
    act = act || '刷牙';
    var kit = null;
    for (var i = 0; i < VISUAL_KITS.length; i++) {
      if (VISUAL_KITS[i].k.test(act)) { kit = VISUAL_KITS[i]; break; }
    }
    return {
      title: act + ' · 步骤图卡',
      steps: kit ? kit.steps.slice() : ['准备好需要的东西', '走到固定的位置', '完成第一步', '完成第二步', '检查是否完成', '收好东西并结束'],
      tip: '每个步骤都配有图片，按顺序贴在孩子能看见的地方；完成一步就打一个勾。',
      offline: true
    };
  }

  /* ---------- 视觉提示卡：儿童友好步骤插画（纯本地 SVG，离线可用） ---------- */
  function svgWrap(inner) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80" role="img" aria-label="步骤插画">' +
      '<rect x="2" y="2" width="76" height="76" rx="16" fill="#FFF4D2"/>' + inner + '</svg>';
  }
  // 双手搓揉：两只完整的手（每只四指 + 拇指）交叠，配泡泡与动感线
  function handsRubArt() {
    function oneHand(side) {
      var fill = side < 0 ? '#FFE49A' : '#FFD964';
      var tx = side * 9, rot = side * 13;
      var thumb = side < 0
        ? '<rect x="22" y="42" width="12" height="5.4" rx="2.7" transform="rotate(-32 28 44.7)" fill="' + fill + '" stroke="#E0A93A" stroke-width="2"/>'
        : '<rect x="46" y="42" width="12" height="5.4" rx="2.7" transform="rotate(32 52 44.7)" fill="' + fill + '" stroke="#E0A93A" stroke-width="2"/>';
      return '<g transform="translate(' + tx + ',0) rotate(' + rot + ' 40 44)">' +
        '<rect x="31" y="21" width="4.4" height="19" rx="2.2" fill="' + fill + '" stroke="#E0A93A" stroke-width="2"/>' +
        '<rect x="36.6" y="18" width="4.4" height="22" rx="2.2" fill="' + fill + '" stroke="#E0A93A" stroke-width="2"/>' +
        '<rect x="42.2" y="19" width="4.4" height="21" rx="2.2" fill="' + fill + '" stroke="#E0A93A" stroke-width="2"/>' +
        '<rect x="47.8" y="23" width="4.4" height="17" rx="2.2" fill="' + fill + '" stroke="#E0A93A" stroke-width="2"/>' +
        '<rect x="29" y="36" width="24" height="24" rx="10" fill="' + fill + '" stroke="#E0A93A" stroke-width="2.2"/>' +
        thumb + '</g>';
    }
    return oneHand(-1) + oneHand(1) +
      '<circle cx="15" cy="26" r="4.5" fill="#fff" stroke="#7EC4FF" stroke-width="2"/>' +
      '<circle cx="65" cy="22" r="5.5" fill="#fff" stroke="#7EC4FF" stroke-width="2"/>' +
      '<path d="M30 67q10 4 20 0" fill="none" stroke="#7EC4FF" stroke-width="2.5" stroke-linecap="round"/>';
  }
  function pickArt(s) {
    var art = '';
    if (/完成|好啦|结束|检查|打勾|真棒|收好|放回/.test(s)) {
      art = '<path d="M40 14l7 14 15 2-11 11 3 15-14-7-14 7 3-15-11-11 15-2z" fill="#FFD964" stroke="#E0A93A" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<path d="M31 40l6 6 13-14" fill="none" stroke="#5BB98A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
    } else if (/清水|冲干净|冲水|水龙头|淋湿/.test(s)) {
      art = '<path d="M22 22h22v12h-8v6" fill="none" stroke="#5B8DEF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M36 22v-6h10" fill="none" stroke="#5B8DEF" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M36 42c0 0-6 8-6 12a6 6 0 0 0 12 0c0-4-6-12-6-12z" fill="#7EC4FF"/>' +
        '<circle cx="54" cy="50" r="6" fill="none" stroke="#7EC4FF" stroke-width="2.5"/><circle cx="62" cy="40" r="4" fill="none" stroke="#7EC4FF" stroke-width="2.5"/>';
    } else if (/肥皂|泡泡/.test(s)) {
      art = '<circle cx="30" cy="28" r="8" fill="#fff" stroke="#7EC4FF" stroke-width="2.5"/>' +
        '<circle cx="50" cy="24" r="6" fill="#fff" stroke="#7EC4FF" stroke-width="2.5"/>' +
        '<circle cx="42" cy="44" r="10" fill="#fff" stroke="#7EC4FF" stroke-width="2.5"/>' +
        '<circle cx="58" cy="46" r="5" fill="#fff" stroke="#7EC4FF" stroke-width="2"/>' +
        '<path d="M18 58c5-6 12-6 17 0M44 62c5-6 12-6 17 0" fill="none" stroke="#FF9A9E" stroke-width="3" stroke-linecap="round"/>';
    } else if (/搓|手心|手背|手指/.test(s)) {
      art = handsRubArt();
    } else if (/牙刷|刷牙|牙膏|牙/.test(s)) {
      art = '<rect x="24" y="20" width="12" height="40" rx="5" fill="#FFD964" stroke="#E0A93A" stroke-width="2.5"/>' +
        '<rect x="20" y="14" width="20" height="10" rx="3" fill="#7EC4FF"/>' +
        '<path d="M24 14v-3M30 14v-3M36 14v-3" stroke="#5B8DEF" stroke-width="2.5" stroke-linecap="round"/>' +
        '<circle cx="55" cy="30" r="7" fill="none" stroke="#7EC4FF" stroke-width="2.5"/><circle cx="62" cy="45" r="5" fill="none" stroke="#7EC4FF" stroke-width="2.5"/>';
    } else if (/毛巾|擦干|擦脸|洗脸/.test(s)) {
      art = '<rect x="18" y="24" width="44" height="30" rx="6" fill="#8FD8B5" stroke="#5BB98A" stroke-width="2.5"/>' +
        '<path d="M22 32h36M22 44h36" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>' +
        '<path d="M58 18c0 0-4 5-4 7a4 4 0 0 0 8 0c0-2-4-7-4-7z" fill="#7EC4FF"/>';
    } else if (/书包|背包|口袋|拉链|装进/.test(s)) {
      art = '<path d="M30 28v-6a10 10 0 0 1 20 0v6" fill="none" stroke="#E0A93A" stroke-width="3.5"/>' +
        '<rect x="18" y="28" width="44" height="38" rx="9" fill="#FF9A9E" stroke="#E4757A" stroke-width="2.5"/>' +
        '<rect x="26" y="42" width="28" height="16" rx="5" fill="#FFD964"/><path d="M31 50h18" stroke="#E0A93A" stroke-width="2.5" stroke-linecap="round"/>';
    } else if (/床|躺|睡|被子|枕头|晚安/.test(s)) {
      art = '<rect x="14" y="42" width="52" height="18" rx="5" fill="#7EC4FF" stroke="#5B8DEF" stroke-width="2.5"/>' +
        '<rect x="18" y="34" width="16" height="10" rx="4" fill="#fff"/>' +
        '<path d="M14 60v6M66 60v6" stroke="#5B8DEF" stroke-width="3.5" stroke-linecap="round"/>' +
        '<path d="M56 16a10 10 0 1 0 8 16 9 9 0 1 1-8-16z" fill="#FFD964"/>';
    } else if (/碗|勺|饭|吃|一口/.test(s)) {
      art = '<path d="M18 40h40a20 20 0 0 1-40 0z" fill="#FFD964" stroke="#E0A93A" stroke-width="2.5"/>' +
        '<path d="M14 40h48" stroke="#E0A93A" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M56 18l-12 22" stroke="#5B8DEF" stroke-width="4" stroke-linecap="round"/>' +
        '<ellipse cx="58" cy="16" rx="5" ry="7" fill="#7EC4FF"/>';
    } else if (/杯|漱口|喝/.test(s)) {
      art = '<path d="M24 24h30v30a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8z" fill="#7EC4FF" stroke="#5B8DEF" stroke-width="2.5"/>' +
        '<path d="M54 30h6a6 6 0 0 1 0 12h-6" fill="none" stroke="#5B8DEF" stroke-width="3"/>' +
        '<path d="M32 18c0-3 3-4 3-7M44 18c0-3 3-4 3-7" fill="none" stroke="#E0A93A" stroke-width="2.5" stroke-linecap="round"/>';
    } else if (/马桶|厕所|卫生间/.test(s)) {
      art = '<rect x="22" y="18" width="26" height="20" rx="4" fill="#fff" stroke="#5B8DEF" stroke-width="2.5"/>' +
        '<path d="M18 40h40v10a12 12 0 0 1-12 12H30a12 12 0 0 1-12-12z" fill="#E8F2FF" stroke="#5B8DEF" stroke-width="2.5"/>' +
        '<circle cx="54" cy="24" r="4" fill="#FFD964"/>';
    } else if (/衣|袖|扣|穿|鞋|袜|搭扣/.test(s)) {
      art = '<path d="M28 18l10-5 10 5 14 10-8 10-6-4v30H28V34l-6 4-8-10z" fill="#8FD8B5" stroke="#5BB98A" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<path d="M36 40h8M36 48h8" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>';
    } else if (/门|钥匙|门口/.test(s)) {
      art = '<rect x="22" y="14" width="36" height="52" rx="4" fill="#FFD964" stroke="#E0A93A" stroke-width="2.5"/>' +
        '<circle cx="50" cy="42" r="3.5" fill="#E0A93A"/><path d="M28 22h24" stroke="#fff" stroke-width="2"/>' +
        '<path d="M62 54l6-6 4 4-6 6z" fill="#7EC4FF" stroke="#5B8DEF" stroke-width="2"/>';
    } else if (/灯|调暗|关灯|开灯/.test(s)) {
      art = '<circle cx="40" cy="34" r="15" fill="#FFD964" stroke="#E0A93A" stroke-width="2.5"/>' +
        '<path d="M33 52h14M35 58h10" stroke="#E0A93A" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M40 10v5M14 34h5M61 34h5M21 15l4 4M59 15l-4 4" stroke="#E0A93A" stroke-width="2.5" stroke-linecap="round"/>';
    } else if (/等|排队|停|慢慢|看路|牵/.test(s)) {
      art = '<circle cx="40" cy="40" r="22" fill="#fff" stroke="#E0A93A" stroke-width="3"/>' +
        '<path d="M40 26v15l10 6" fill="none" stroke="#E0A93A" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>';
    } else if (/准备|拿|挤|拿来|需要|桌/.test(s)) {
      art = '<path d="M20 34h40l-5 28H25z" fill="#FF9A9E" stroke="#E4757A" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<path d="M28 34c0-12 24-12 24 0" fill="none" stroke="#E4757A" stroke-width="3"/>' +
        '<circle cx="34" cy="26" r="5" fill="#FFD964"/><circle cx="46" cy="24" r="6" fill="#7EC4FF"/>';
    }
    return art ? svgWrap(art) : '';
  }
  function stepArt(text, act, idx) {
    // 优先按本步文字匹配；无匹配才回退活动名，最后按序号轮换童趣图形，避免每步重复同一张图
    var fallback = [
      '<circle cx="40" cy="36" r="14" fill="#FFD964" stroke="#E0A93A" stroke-width="2.5"/><path d="M40 10v7M14 36h7M59 36h7M22 18l5 5M58 18l-5 5" stroke="#E0A93A" stroke-width="3" stroke-linecap="round"/>',
      '<path d="M22 52a12 12 0 0 1 2-23 16 16 0 0 1 31-4 11 11 0 0 1 3 27z" fill="#fff" stroke="#5B8DEF" stroke-width="2.5" stroke-linejoin="round"/>',
      '<path d="M40 16c12 14 20 22 20 32a20 20 0 0 1-40 0c0-10 8-18 20-32z" fill="#FF9A9E" stroke="#E4757A" stroke-width="2.5"/><path d="M32 50a8 8 0 0 0 8 8" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>',
      '<circle cx="40" cy="40" r="9" fill="#FF9A9E"/><path d="M40 16v14M40 50v14M16 40h14M50 40h14M23 23l10 10M47 47l10 10M57 23L47 33M33 47L23 57" stroke="#5BB98A" stroke-width="3.5" stroke-linecap="round"/>'
    ];
    return pickArt(String(text || '')) || pickArt(String(act || '')) || svgWrap(fallback[Math.abs(idx) % fallback.length]);
  }

  /* ---------- AI 生成 ---------- */
  function aiJSON(msgs, cb) {
    if (!(window.__aiReady && window.__aiReady()) || !window.__aiJSON) { cb(null); return; }
    var settled = false;
    var timer = setTimeout(function () { if (!settled) { settled = true; cb(null); } }, 20000);
    window.__aiJSON(msgs, function (j) { if (settled) return; settled = true; clearTimeout(timer); cb(j); });
  }

  function genStory() {
    var scene = (body.querySelector('#storyScene') || {}).value || '';
    scene = scene.trim();
    if (!scene) { if (typeof siteToast === 'function') siteToast('请先写下场景，例如「去理发店」'); return; }
    var out = body.querySelector('#storyOut');
    out.hidden = false;
    out.innerHTML = '<p class="comp-dim">星语正在写这个小故事……</p>';
    var msgs = [
      { role: 'system', content: '你是特教领域的社交故事（Social Story）撰写助手。为家长写一个给孩子读的社交故事，要求：第一人称、现在时、语言简单具体；描述句与指导句比例约 3:1；只描述会发生什么与可以怎么做，不命令、不说教、不评价；步骤 6-8 条。只输出 JSON：{"title":"标题","steps":["句1","句2",...],"tip":"阅读建议一句话"}' },
      { role: 'user', content: '场景：' + scene }
    ];
    aiJSON(msgs, function (j) {
      var data = (j && j.steps && j.steps.length) ? j : localStory(scene);
      if (!data.steps || !data.steps.length) data = localStory(scene);
      if (!data.tip) data.tip = localStory(scene).tip;
      write(K_STORY, { scene: scene, data: data, at: Date.now() });
      if (window.__profile && window.__profile.record) { try { window.__profile.record('story', '生成了社交故事：' + (data.title || scene)); } catch (e) {} }
      renderStory(data, scene);
    });
  }

  function renderStory(d, scene) {
    var out = body.querySelector('#storyOut');
    if (!out) return;
    out.innerHTML =
      '<div class="tk-paper" id="storyPaper">' +
        '<div class="tk-paper-h"><span class="comp-badge">社交故事' + (d.offline ? ' · 本地模板' : '') + '</span>' +
          '<h4>' + esc(d.title || (scene ? '关于「' + scene + '」的小故事' : '我的小故事')) + '</h4></div>' +
        '<ol class="tk-story">' + (d.steps || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
        '<p class="tk-tip"><b>阅读建议：</b>' + esc(d.tip || '') + '</p>' +
        '<p class="tk-disclaim">仅供参考，请结合孩子实际情况调整，必要时请特教老师审阅。</p>' +
      '</div>' +
      '<div class="comp-actions">' +
        '<button class="comp-primary" data-act="print-story" type="button">打印 / 存为 PDF</button>' +
        '<button class="comp-ghost" data-act="story-again" type="button">再写一个</button>' +
      '</div>';
    if (window.__trust && window.__trust.decorate) window.__trust.decorate(out, { text: (d.title || '') + ' ' + (d.steps || []).join(' '), offline: !!d.offline });
  }

  function genVisual() {
    var act = (body.querySelector('#visualAct') || {}).value || '';
    act = act.trim();
    if (!act) { if (typeof siteToast === 'function') siteToast('请先写下活动，例如「洗手」'); return; }
    var out = body.querySelector('#visualOut');
    out.hidden = false;
    out.innerHTML = '<p class="comp-dim">星语正在拆分步骤……</p>';
    var msgs = [
      { role: 'system', content: '你是特教助手。把日常活动拆成孩子能一步步跟着做的视觉提示卡步骤，4-6 步，每步一句话、动宾结构、简单具体，写出具体动作和物品（如「打开水龙头」「拿好牙刷」），便于为每一步配图。只输出 JSON：{"title":"标题","steps":["步骤1","步骤2",...],"tip":"使用建议一句话"}' },
      { role: 'user', content: '活动：' + act }
    ];
    aiJSON(msgs, function (j) {
      var data = (j && j.steps && j.steps.length) ? j : localVisual(act);
      if (!data.tip) data.tip = localVisual(act).tip;
      write(K_VISUAL, { act: act, data: data, at: Date.now() });
      renderVisual(data, act);
    });
  }

  var currentVisual = null;
  function renderVisual(d, act) {
    var out = body.querySelector('#visualOut');
    if (!out) return;
    currentVisual = { title: d.title || (act ? act + ' · 步骤图卡' : '步骤图卡'), steps: d.steps || [], act: act || '', tip: d.tip || '' };
    out.innerHTML =
      '<div class="tk-paper tk-vpaper" id="visualPaper">' +
        '<div class="tk-paper-h"><span class="comp-badge">视觉提示卡' + (d.offline ? ' · 本地模板' : '') + ' · 每步配图</span>' +
          '<h4>' + esc(currentVisual.title) + '</h4></div>' +
        '<div class="tk-vgrid">' + (d.steps || []).map(function (s, i) {
          return '<div class="tk-vcard">' +
            '<div class="tk-vart" aria-hidden="true">' + stepArt(s, act, i) + '</div>' +
            '<div class="tk-vfoot"><span class="tk-vnum">第 ' + (i + 1) + ' 步</span>' +
              '<p class="tk-vtext">' + esc(s) + '</p>' +
              '<em class="tk-vcheck">□ 完成</em></div>' +
          '</div>';
        }).join('') + '</div>' +
        '<p class="tk-tip"><b>使用建议：</b>' + esc(d.tip || '') + '</p>' +
      '</div>' +
      '<div class="comp-actions">' +
        '<button class="comp-primary" data-act="print-visual" type="button">打印 / 存为 PDF</button>' +
        '<button class="comp-ghost" data-act="save-visual-img" type="button">保存为图片</button>' +
        '<button class="comp-ghost" data-act="visual-again" type="button">再做一张</button>' +
      '</div>';
    if (window.__trust && window.__trust.decorate) window.__trust.decorate(out, { text: (d.title || '') + ' ' + (d.steps || []).join(' '), offline: !!d.offline });
  }

  /* 把整张视觉提示卡（含每步插画）导出为 PNG 图片，离线可用 */
  function exportVisualPNG() {
    var cur = currentVisual;
    if (!cur || !cur.steps.length) return;
    var W = 960, pad = 48, cardH = 190, gap = 20, cols = 2;
    var rows = Math.ceil(cur.steps.length / cols);
    var H = 150 + rows * (cardH + gap) + 80;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    if (!g) return;
    g.fillStyle = '#FFFDF5'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1F2547'; g.font = 'bold 36px "Microsoft YaHei", sans-serif';
    g.fillText(cur.title, pad, 76);
    g.fillStyle = '#8A8FA8'; g.font = '19px "Microsoft YaHei", sans-serif';
    g.fillText('按顺序完成每一步，完成一步就打一个勾', pad, 114);
    function roundRect(x, y, w, h, r) {
      g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r); g.closePath();
    }
    function wrapText(text, x, y, maxW, lh, maxLines) {
      var line = '', lines = [];
      for (var i = 0; i < text.length; i++) {
        var t = line + text[i];
        if (g.measureText(t).width > maxW && line) { lines.push(line); line = text[i]; }
        else line = t;
      }
      if (line) lines.push(line);
      for (var j = 0; j < Math.min(lines.length, maxLines); j++) g.fillText(lines[j], x, y + j * lh);
    }
    var svgs = cur.steps.map(function (s, i) { return stepArt(s, cur.act, i); });
    Promise.all(svgs.map(function (svg) {
      return new Promise(function (res) {
        var img = new Image();
        img.onload = function () { res(img); };
        img.onerror = function () { res(null); };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      });
    })).then(function (imgs) {
      var cw = (W - pad * 2 - gap) / cols;
      cur.steps.forEach(function (step, i) {
        var col = i % cols, row = Math.floor(i / cols);
        var x = pad + col * (cw + gap), y = 150 + row * (cardH + gap);
        g.fillStyle = '#FAF7EE'; roundRect(x, y, cw, cardH, 16); g.fill();
        g.strokeStyle = 'rgba(43,48,90,.15)'; g.lineWidth = 2; g.stroke();
        if (imgs[i]) g.drawImage(imgs[i], x + 18, y + 38, 110, 110);
        g.fillStyle = '#E0A93A'; g.beginPath(); g.arc(x + cw - 36, y + 34, 20, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center';
        g.fillText(String(i + 1), x + cw - 36, y + 42); g.textAlign = 'left';
        g.fillStyle = '#8A8FA8'; g.font = '15px "Microsoft YaHei", sans-serif';
        g.fillText('第 ' + (i + 1) + ' 步', x + 146, y + 44);
        g.fillStyle = '#2B3050'; g.font = 'bold 22px "Microsoft YaHei", sans-serif';
        wrapText(step, x + 146, y + 84, cw - 170, 32, 3);
        g.fillStyle = '#8A8FA8'; g.font = '17px "Microsoft YaHei", sans-serif';
        g.fillText('□ 完成', x + 146, y + cardH - 26);
      });
      g.fillStyle = '#8A8FA8'; g.font = '15px "Microsoft YaHei", sans-serif';
      g.fillText('星夜入眠 · 视觉提示卡（仅供参考，请结合孩子实际情况调整）', pad, H - 30);
      var a = document.createElement('a');
      a.download = '视觉提示卡-' + String(cur.act || '步骤').replace(/[\\/:*?"<>|]/g, '') + '.png';
      a.href = c.toDataURL('image/png');
      document.body.appendChild(a); a.click(); a.remove();
      if (typeof siteToast === 'function') siteToast('视觉提示卡图片已保存 ✦');
    });
  }

  /* ---------- 行为记录（ABC） ---------- */
  function renderABC() {
    var list = read(K_ABC) || [];
    var rows = list.length ? list.slice().reverse().map(function (r, i) {
      return '<div class="tk-abc-row"><div class="tk-abc-meta"><span>' + esc(fmt(r.at)) + '</span>' +
        '<button class="tk-del" data-act="abc-del" data-i="' + (list.length - 1 - i) + '" type="button" title="删除这条">删除</button></div>' +
        '<p><b>前因 A：</b>' + esc(r.a) + '</p><p><b>行为 B：</b>' + esc(r.b) + '</p><p><b>后果 C：</b>' + esc(r.c) + '</p></div>';
    }).join('') : '<p class="comp-dim">还没有记录。观察并记录几次，就能看出行为发生的规律。</p>';
    body.querySelector('#abcOut').innerHTML =
      '<div class="tk-form">' +
        '<label>前因 A · 发生前的情况<textarea id="abcA" rows="2" placeholder="例如：准备离开游乐场，刚说完「再玩五分钟」"></textarea></label>' +
        '<label>行为 B · 孩子做了什么<textarea id="abcB" rows="2" placeholder="例如：躺在地上哭，持续约 3 分钟"></textarea></label>' +
        '<label>后果 C · 之后发生了什么/大人怎么回应<textarea id="abcC" rows="2" placeholder="例如：抱到安静角落，等他平静后再离开"></textarea></label>' +
        '<div class="comp-actions"><button class="comp-primary" data-act="abc-add" type="button">保存这条记录</button></div>' +
      '</div>' +
      '<h4 class="comp-h">记录汇总 · 共 ' + list.length + ' 条</h4>' +
      '<div class="tk-abc-list">' + rows + '</div>' +
      '<div class="site-note">ABC 记录是行为支持的基础方法：先记事实、不急于下结论。数据仅保存在本机，梳理后可与特教老师或医生讨论。</div>';
  }

  function addABC() {
    var a = (body.querySelector('#abcA') || {}).value || '';
    var b = (body.querySelector('#abcB') || {}).value || '';
    var c = (body.querySelector('#abcC') || {}).value || '';
    a = a.trim(); b = b.trim(); c = c.trim();
    if (!a && !b && !c) { if (typeof siteToast === 'function') siteToast('请至少填写一项'); return; }
    var list = read(K_ABC) || [];
    list.push({ a: a, b: b, c: c, at: Date.now() });
    write(K_ABC, list);
    renderABC();
    if (typeof siteToast === 'function') siteToast('已保存一条记录 ✦');
  }

  /* ---------- 打印层 ---------- */
  function printPaper(id) {
    var src = document.getElementById(id);
    if (!src) return;
    var layer = document.getElementById('toolkitPrint');
    if (!layer) return;
    layer.innerHTML = src.outerHTML;
    layer.classList.add('show');
    document.body.classList.add('print-toolkit');
    document.body.style.overflow = 'hidden';
    var ops = document.createElement('div');
    ops.className = 'tk-print-ops';
    ops.innerHTML = '<button class="comp-primary" id="tkGo" type="button">打印 / 另存 PDF</button>' +
      '<button class="comp-ghost" id="tkClose" type="button">关闭</button>';
    layer.insertBefore(ops, layer.firstChild);
    document.getElementById('tkGo').addEventListener('click', function () { window.print(); });
    document.getElementById('tkClose').addEventListener('click', hidePrint);
  }
  function hidePrint() {
    var layer = document.getElementById('toolkitPrint');
    if (layer) { layer.classList.remove('show'); layer.innerHTML = ''; }
    document.body.classList.remove('print-toolkit');
    document.body.style.overflow = '';
  }

  /* ---------- Tab 渲染 ---------- */
  function paintTabs() {
    // .tk-tabs 位于 #toolBody 之外，必须从 root 查询，否则初始写死的 .on 永远不会被移除
    root.querySelectorAll('.tk-tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var views = { story: '#tkStory', visual: '#tkVisual', abc: '#tkAbc', clinic: '#tkClinic' };
    Object.keys(views).forEach(function (k) {
      var el = body.querySelector(views[k]);
      if (el) el.hidden = (k !== tab);
    });
    if (tab === 'abc') renderABC();
    if (tab === 'story') {
      var saved = read(K_STORY);
      if (saved && saved.data && saved.data.steps) renderStory(saved.data, saved.scene);
    }
    if (tab === 'visual') {
      var sv = read(K_VISUAL);
      if (sv && sv.data && sv.data.steps) renderVisual(sv.data, sv.act);
    }
  }

  root.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-act],[data-tab]') : null;
    if (!t) return;
    if (t.hasAttribute('data-tab')) { tab = t.getAttribute('data-tab'); paintTabs(); return; }
    var act = t.getAttribute('data-act');
    if (act === 'gen-story') genStory();
    else if (act === 'gen-visual') genVisual();
    else if (act === 'print-story') printPaper('storyPaper');
    else if (act === 'print-visual') printPaper('visualPaper');
    else if (act === 'save-visual-img') exportVisualPNG();
    else if (act === 'story-again' || act === 'visual-again') {
      var out = body.querySelector(act === 'story-again' ? '#storyOut' : '#visualOut');
      if (out) { out.hidden = false; }
      var again = body.querySelector(act === 'story-again' ? '#storyAgainHost' : '#visualAgainHost');
      if (again) again.innerHTML = '';
      paintTabs();
      if (act === 'story-again') { var so = body.querySelector('#storyOut'); if (so) so.innerHTML = ''; }
      else { var vo = body.querySelector('#visualOut'); if (vo) vo.innerHTML = ''; }
    }
    else if (act === 'abc-add') addABC();
    else if (act === 'abc-del') {
      var i = parseInt(t.getAttribute('data-i'), 10);
      var list = read(K_ABC) || [];
      if (i >= 0 && i < list.length) { list.splice(i, 1); write(K_ABC, list); renderABC(); }
    }
    else if (act === 'open-clinic') {
      // 直接调用公开方法；浮层会被提升到 body 显示，避免被隐藏的聊天面板容器压成 0 尺寸
      if (window.__clinic && window.__clinic.open) window.__clinic.open();
      else { var btn = document.getElementById('clinicOpen'); if (btn) btn.click(); }
    }
  });

  paintTabs();
  window.__toolkit = { render: paintTabs };
})();
