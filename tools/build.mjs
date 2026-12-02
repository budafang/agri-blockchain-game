// Build: inject classroom game slides into the deck.
// Usage: node build.mjs <repoDir>   (reads deck from git HEAD so reruns are idempotent)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = process.argv[2];
const DECK = '簡報_StyleC_暖白攝影版.html';
let html = execFileSync('git', ['-C', repo, 'show', `e0b8333:${DECK}`], { encoding: 'utf8', maxBuffer: 64 << 20 });
const css = readFileSync(join(here, 'game.css'), 'utf8');
const js = readFileSync(join(here, 'game.js'), 'utf8');

const FOOT = '<footer class="slide-foot"><span>從農田到媒體：區塊鏈的產業應用與未來想像</span><span>2026 專題講座</span></footer>';
const chrome = sec => `<header class="slide-chrome"><span class="chrome-sec">${sec}</span><span class="chrome-num">00 / 00</span></header>`;
const SEC = '課堂遊戲 ・ 一杯咖啡的跨國生存戰';

const ROUNDS = {
    1: ['ROUND 01 / 05 ・ 春耕籌資', '春耕到了：需要 $5,000<br>購買優質咖啡苗與有機肥', '投入 $5,000 可讓秋收產量翻倍，但你是沒有薪資單與房產抵押的偏鄉小農。請在手機上查看農貸審核結果，做出選擇。'],
    2: ['ROUND 02 / 05 ・ 氣候風險', '夏季極端氣候預警：<br>要不要花 $1,000 買旱災保險？', '氣象預報今年可能大旱！一旦乾旱急需 $4,000 買水灌溉。先決定是否投保，送出後立即揭曉夏季天氣。'],
    3: ['ROUND 03 / 05 ・ 秋收交貨', '秋收 2 噸咖啡豆！<br>神秘出口商開價 $3,000 借你的 GPS 座標', '出口商想把你的合法農地座標，貼到另外 10 噸砍雨林的便宜豆上，分你 $3,000 紅包。你答應還是拒絕？'],
    4: ['ROUND 04 / 05 ・ 歐盟 EUDR 海關', '裝櫃出口歐盟前夕：<br>要不要花 $600 加裝防拆封條與連線秤重？', '傳聞集貨倉半夜有人會「偷換麻布袋」。做出選擇，看看你的咖啡櫃能不能通過歐盟零毀林法案（EUDR）海關。'],
    5: ['ROUND 05 / 05 ・ 跨界媒體實驗', '把種咖啡的故事拍成爆紅短片！<br>誰才真正擁有你的內容與 3 萬鐵粉？', '請在手機上操作「上傳短片 ➔ 點節點偷改作者名字 ➔ 面對平台改版」。翻到下一頁，看全班的操作即時投影。']
};

const lobby = `<section class="slide slide-game" data-game="lobby" data-game-step="0"><div class="slide-shell">${chrome(SEC)}
<div class="g-body"><div class="g-lobby">
<div class="g-qr-card"><div class="g-room-label">ROOM CODE 房間代碼</div><div class="g-room-code" data-g="room">----</div><div class="g-qr" data-g="qr">連線中…</div><div class="g-url" data-g="url"></div></div>
<div class="g-lobby-main"><div class="kicker">CLASSROOM GAME ・ 5 ROUNDS</div><h2 class="slide-h2">☕ 你是一位咖啡小農<br>今年能撐到最後嗎？</h2>
<ol class="g-steps-howto"><li><b>1</b>手機掃左邊 QR Code</li><li><b>2</b>輸入學號，領取創業本金 $10,000</li><li><b>3</b>每一關在手機上做決定，結果投影在這裡</li></ol>
<div class="g-kpis"><div class="g-kpi hl"><div class="lbl">目前登入</div><div class="val" data-g="joined">0</div><div class="sub">位小農在線</div></div><div class="g-kpi"><div class="lbl">起始本金</div><div class="val">$10,000</div><div class="sub">自負盈虧</div></div><div class="g-kpi"><div class="lbl">挑戰長度</div><div class="val" style="color:var(--amber)">5 回合</div><div class="sub">每關立即解析</div></div></div>
</div></div></div>
<footer class="slide-foot"><span>從農田到媒體：區塊鏈的產業應用與未來想像</span><span data-g="conn">雲端教室連線中…</span></footer></div></section>`;

// ---- Warm-up quiz (server step 7): 4 guesses, one per pain point on the next slide ----
const WARM = [
    { q: '超市發現一批芒果有問題，用紙本追查是哪個農場種的，要多久？', opts: { a: '約 2 秒', b: '約 1 天', c: '約 7 天' }, ans: 'c', pain: '資訊斷裂', fact: 'Walmart 實測 6 天多；上鏈後 2.2 秒' },
    { q: '你的土壤與產量資料存在農機公司雲端，想下載給銀行看？', opts: { a: '隨時免費下載', b: '要公司同意或付費', c: '政府主動保管' }, ans: 'b', pain: '資料被壟斷', fact: '自己產生的資料，卻要花錢才拿得回來' },
    { q: '一杯 NT$150 的咖啡，種豆的小農大約分到多少？', opts: { a: '約 NT$45', b: '約 NT$15', c: '不到 NT$5' }, ans: 'c', pain: '利潤分配不均', fact: '層層抽成後，小農拿不到售價 3%' },
    { q: '沒薪資單、沒房產的小農遇災急需 $5,000，最可能借到？', opts: { a: '銀行低利貸款', b: '保險當週理賠', c: '地方高利貸' }, ans: 'c', pain: '融資與保險難', fact: '沒有信用紀錄，理賠又慢，只能借高利貸' }
];
const WSEC = '課堂遊戲 ・ 暖身關';
const warmQ = `<section class="slide slide-game" data-game="wq" data-game-step="7"><div class="slide-shell">${chrome(WSEC)}
<div class="g-body"><div class="g-banner"><div><span class="g-tag">WARM-UP ・ 暖身關</span><h2>猜猜看：<br>一顆農產品的旅程</h2><p>4 題快問快答，憑直覺在手機上選，答完立刻揭曉。不影響遊戲資金。</p></div>
<div class="g-ring"><div class="lbl">4 題全答完</div><div class="big" data-g="answered">0 / 0</div></div></div>
<ol class="w-qlist">${WARM.map(w => `<li>${w.q}</li>`).join('')}</ol>
<div class="g-bar"><i data-g="bar"></i></div>
<div class="g-open"><span class="g-open-state" data-g="openState"></span><button class="g-open-btn" data-g-open="7">▶ 開放暖身關</button></div></div>
${FOOT}</div></section>`;
const warmD = `<section class="slide slide-game" data-game="wd" data-game-step="7"><div class="slide-shell">${chrome(WSEC)}
<div class="g-body"><div class="g-db-head"><div><div class="kicker">WARM-UP RESULT ・ 全班猜對了嗎？</div><h2>四題答案，就是農業供應鏈的四個痛點</h2></div><div class="g-db-count" data-g="count"></div></div>
<div class="w-cards">${WARM.map((w, i) => `<div class="w-card" data-w="${i + 1}" data-ans="${w.ans}">
<div class="w-num">0${i + 1}</div><div class="w-q">${w.q}</div>
<div class="w-opts">${Object.entries(w.opts).map(([k, v]) => `<div class="w-opt${k === w.ans ? ' right' : ''}" data-opt="${k}"><div class="w-opt-top"><span>${k === w.ans ? '✅ ' : ''}${v}</span><b data-n>0%</b></div><div class="g-bar"><i></i></div></div>`).join('')}</div>
<div class="w-fact">${w.fact}</div>
<div class="w-pain">痛點 0${i + 1}｜${w.pain}</div></div>`).join('')}</div></div>
${FOOT}</div></section>`;

const question = n => `<section class="slide slide-game" data-game="q" data-game-step="${n}"><div class="slide-shell">${chrome(SEC)}
<div class="g-body"><div class="g-banner"><div><span class="g-tag">${ROUNDS[n][0]}</span><h2>${ROUNDS[n][1]}</h2><p>${ROUNDS[n][2]}</p></div>
<div class="g-ring"><div class="lbl">已完成人數</div><div class="big" data-g="answered">0 / 0</div></div></div>
<div class="g-stats3"><div class="g-stat"><div class="lbl">登入總人數</div><div class="val" data-g="total">0</div></div><div class="g-stat leaf"><div class="lbl">本關完成率</div><div class="val" data-g="pct">0%</div></div><div class="g-stat amber"><div class="lbl">全班目前平均資金</div><div class="val" data-g="avg">$10,000</div></div></div>
<div class="g-bar"><i data-g="bar"></i></div>
<div class="g-open"><span class="g-open-state" data-g="openState"></span><button class="g-open-btn" data-g-open="${n}">▶ 開放第 ${n} 關</button></div></div>
${FOOT}</div></section>`;

const debrief = n => `<section class="slide slide-game" data-game="d" data-game-step="${n}"><div class="slide-shell">${chrome(SEC)}
<div class="g-body"><div class="g-db-head"><div><div class="kicker" data-g="badge"></div><h2 data-g="title"></h2></div><div class="g-db-count" data-g="count"></div></div>
<div class="g-choices"><div class="g-choice"><div class="g-choice-top"><span data-g="aLabel"></span><b data-g="aNum">0 人</b></div><div class="g-bar"><i data-g="aBar"></i></div></div>
<div class="g-choice alt"><div class="g-choice-top"><span data-g="bLabel"></span><b data-g="bNum">0 人</b></div><div class="g-bar"><i data-g="bBar"></i></div></div></div>
<div class="g-envs"><div class="g-env trad"><h4 data-g="tradTitle"></h4><p data-g="tradDesc"></p></div><div class="g-env chain"><h4 data-g="chainTitle"></h4><p data-g="chainDesc"></p></div></div>
<div class="g-keynote"><span>🎤 本關重點</span><p data-g="keynote"></p></div></div>
${FOOT}</div></section>`;

const projector = (liveMode) => `
<div class="g-arena">
<div class="g-side trad"><div class="g-side-top"><div><div class="t">🟫 沒上鏈：單一中央機房（星狀）</div><div class="d">所有人只能連向中間唯一的公司機房，外圍沒有帳本</div></div>${liveMode ? '<span class="g-chip" data-p="tradChip">本組 0 人</span>' : ''}</div>
${liveMode ? '<div class="g-r5-kpis"><div class="g-r5-kpi"><div class="lbl">📤 已上傳機房</div><div class="val" style="color:#93C5FD" data-p="tradUp">0 人</div></div><div class="g-r5-kpi"><div class="lbl">😱 偷改成功覆蓋</div><div class="val" style="color:#F87171" data-p="tradTamper">0 人</div></div><div class="g-r5-kpi"><div class="lbl">✂️ 停權粉絲歸零</div><div class="val" style="color:#FCA5A5" data-p="tradDone">0 人</div></div></div>' : ''}
<div class="g-svg-box"><svg data-p="svgTrad" viewBox="0 0 640 315"></svg></div>
<div class="g-strip">🗄️ 平台唯一私有資料表｜鑰匙持有者：平台公司內部管理員（無前後區塊互鎖）</div>
<div class="g-status" data-p="tradStatus"></div></div>
<div class="g-side chain"><div class="g-side-top"><div><div class="t">🟩 資料上鏈：P2P 網狀區塊鏈</div><div class="d">沒有中央主機！8 個節點用 18 條線直接互連、同時記帳</div></div>${liveMode ? '<span class="g-chip" data-p="chainChip">本組 0 人</span>' : ''}</div>
${liveMode ? '<div class="g-r5-kpis"><div class="g-r5-kpi"><div class="lbl">🕸️ 全網同步記帳</div><div class="val" style="color:#6EE7B7" data-p="chainUp">0 人</div></div><div class="g-r5-kpi"><div class="lbl">🛡️ 偷改遭修復</div><div class="val" style="color:#34D399" data-p="chainTamper">0 次</div></div><div class="g-r5-kpi"><div class="lbl">🔑 帶走 3 萬鐵粉</div><div class="val" style="color:#F0B45A" data-p="chainDone">0 人</div></div></div>' : ''}
<div class="g-svg-box"><svg data-p="svgChain" viewBox="0 0 640 315"></svg></div>
<div class="g-strip"><div class="g-blocks"><div class="g-blk show"><strong>#101 歷史塊</strong><br>凸榫 <span style="color:#F59E0B">#3A9C</span></div><div class="g-joint" data-p="j102">◀扣#3A9C▶</div><div class="g-blk" data-p="blk102"><strong>#102 原創短片</strong><br>作者:<span style="color:#F0B45A">小農</span> <span style="color:#34D399">#8F4E</span></div><div class="g-joint" data-p="j103">◀扣#8F4E▶</div><div class="g-blk" data-p="blk103"><strong>#103 後續塊</strong><br>嵌住 <span style="color:#34D399">#8F4E</span> 鎖死</div></div></div>
<div class="g-status" data-p="chainStatus"></div></div>
</div>`;

const demoBtns = `<div class="g-demo-btns"><button class="g-mini-btn" data-p="replay">📡 發布短片（網狀同步記帳）</button><button class="g-mini-btn" data-p="tamper">🕵️ 偷改作者（節點互驗修復）</button><button class="g-mini-btn" data-p="split">💰 觀眾投幣 $100（智能合約分流）</button><button class="g-mini-btn" data-p="swap">🔌 平台停權（換櫥窗帶走粉絲）</button></div>`;

const r5 = `<section class="slide slide-game dark" data-game="r5" data-game-step="5"><div class="slide-shell">${chrome(SEC)}
<div class="g-body" style="gap:16px"><div class="g-r5-head"><div><div class="sub">ROUND 05 ・ 全班手機操作即時投影</div><h2>左：單點中央機房　vs.　右：P2P 網狀區塊鏈</h2></div>${demoBtns}</div>
${projector(true)}
<div class="g-feed" data-p="feed"><span class="ttl">📡 全班手機即時動態</span><span class="wait">等待同學在手機上「上傳短片」與「偷改節點」…</span></div></div>
</div></section>`;

const reveal = `<section class="slide slide-game" data-game="reveal" data-game-step="6"><div class="slide-shell">${chrome(SEC)}
<div class="g-body" style="gap:20px"><div class="g-hero"><div class="k">EXPERIMENT REVEALED ・ 五關總結算</div><h2>全班剛才其實活在「兩個平行世界」！</h2><div class="q">AI 改變生產效率，區塊鏈改變生產關係</div><div class="g-open"><button class="g-open-btn" data-g-open="6">▶ 手機公布結算</button></div></div>
<div class="g-vs">
<div class="g-panel trad"><div class="g-panel-head"><span class="t">🟫 傳統中心化體系組</span><span class="c" data-g="tradCount">0 人</span></div>
<div class="g-mini-stats"><div class="g-mini"><div class="lbl">全組平均最終資產</div><div class="val neg" data-g="tradAvg">$0</div></div><div class="g-mini"><div class="lbl">遭盤商倒閉跳票</div><div class="val neg" data-g="tradDefault">0 人</div></div><div class="g-mini"><div class="lbl">誠實拒賄卻遭連坐</div><div class="val neg" data-g="tradInnocent">0 人</div></div><div class="g-mini"><div class="lbl">停權後帶走粉絲</div><div class="val neg">0（歸零）</div></div></div>
<ul class="g-pain"><li><b>農業端</b>：40% 高利貸、勘災等 90 天、期票跳票、Excel 被偷改害全櫃連坐</li><li><b>媒體端</b>：作者名一碰就被覆蓋；平台抽成 55% 後停權，3 萬鐵粉帶不走</li></ul></div>
<div class="g-panel chain"><div class="g-panel-head"><span class="t">🟩 區塊鏈體系組</span><span class="c" data-g="chainCount">0 人</span></div>
<div class="g-mini-stats"><div class="g-mini"><div class="lbl">全組平均最終資產</div><div class="val pos" data-g="chainAvg">$0</div></div><div class="g-mini"><div class="lbl">衛星 3 秒自動理賠</div><div class="val pos" data-g="chainIns">0 人</div></div><div class="g-mini"><div class="lbl">鏈上額度攔截洗產地</div><div class="val pos">100%</div></div><div class="g-mini"><div class="lbl">換平台帶走粉絲</div><div class="val pos">30,000</div></div></div>
<ul class="g-pain"><li><b>農業端</b>：鏈上信用 8% 低利、預言機 3 秒理賠、過磅即付款、2 噸額度鎖死洗產地</li><li><b>媒體端</b>：互連節點修復偷改的作者名；作品與粉絲跟著私鑰走，換平台無損搬家</li></ul></div>
</div>
<div class="g-gigo"><h3>🔍 第 4 關省思：用了區塊鏈就絕對不會假嗎？</h3><p data-g="gigo"></p></div></div>
${FOOT}</div></section>`;



// ---- content edits on the original deck ----
const edit = (a, b, n = 1) => { const c = html.split(a).length - 1; if (c !== n) throw new Error(`expected ${n}x ${a.slice(0, 60)}, got ${c}`); html = html.split(a).join(b); };
edit('VQe_YQ58NK8', 'ViwGOF7fjP8', 3);   // Walmart mango video
edit('m2JPiwVaXgg', 'dNxRLDONeg0', 3);   // Chishang: OwlTing x 禾穀坊
edit('影片實例｜池上稻田神之米：因區塊鏈躍上國際', '影片實例｜奧丁丁 × 池上禾穀坊：一碗米的溯源履歷');
edit('觀影重點：看台灣在地青農如何用透明履歷打破傳統盤商與低價競爭', '觀影重點：看奧丁丁如何把池上稻米的產地、栽種與加工紀錄寫上區塊鏈，消費者掃碼就能驗證');
// Speaker line: a div (not p) so the inline editor's element indexes stay unchanged
edit('看懂區塊鏈如何重塑信任與生產關係</p>', '看懂區塊鏈如何重塑信任與生產關係</p>\n                        <div class="cover-speaker reveal"><b>方正璽</b>世新大學傳播管理學系</div>');

// ---- insert game slides right before the related topic (keys = original slide numbers) ----
const G = (...parts) => parts.join('\n') + '\n';
const BEFORE = {
    3: G('<!-- GAME lobby -->', lobby),                       // after the coffee opener
    4: G('<!-- GAME warm-up -->', warmQ, warmD),              // right before the 4 pain points
    23: G('<!-- GAME R1 -->', question(1), debrief(1)),     // inclusive agri-finance
    25: G('<!-- GAME R2 -->', question(2), debrief(2)),     // oracles & parametric insurance
    28: G('<!-- GAME R3 -->', question(3), debrief(3)),     // EUDR
    30: G('<!-- GAME R4 -->', question(4), debrief(4)),     // can blockchain be faked (GIGO)
    39: G('<!-- GAME R5 -->', question(5), r5),             // decentralized media
    45: G('<!-- GAME reveal -->', reveal)                   // AI vs blockchain insight
};
// ---- reorder content slides (numbers = original slide numbers) ----
// - general supply-chain video (11) right after "區塊鏈＝帳本" (5), before smart contract (6)
// - "區塊鏈漂綠" (20) joins "區塊鏈會假嗎" (30): one critical-thinking block before the checklist
// - "平台孤島" (41) is the problem, so it comes before Lens (40), the answer
// - "因為相信，所以看見" (34) moves to the end as the send-off before the tasks
const ORDER = [1, 2, 3, 4, 5, 11, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 20, 31,
    32, 35, 36, 37, 38, 39, 41, 40, 42, 43, 44, 45, 46, 47, 48, 49, 50, 34, 51]; // dropped by request: 33 (去中心化技術 stack), 52 (closing quote)
const PATCH = {
    11: [['<span class="chrome-sec">PART 2 ・ 補充影片</span>', '<span class="chrome-sec">PART 1 ・ 補充影片</span>'], ['VIDEO CASE 02 ・', 'VIDEO CASE 01 ・']],
    9: [['VIDEO CASE 01 ・', 'VIDEO CASE 02 ・']],
    20: [['<span class="chrome-sec">PART 3 ・ 批判思考</span>', '<span class="chrome-sec">PART 5 ・ 核心思辨</span>']]
};
if (new Set(ORDER).size !== ORDER.length || ORDER.some(n => n < 1 || n > 52)) throw new Error('bad ORDER');
const starts = [...html.matchAll(/<section class="slide[ "]/g)].map(m => m.index);
if (starts.length !== 52) throw new Error(`expected 52 slides, got ${starts.length}`);
const ends = starts.map(st => html.indexOf('</section>', st) + '</section>'.length);
const secText = n => {
    let t = html.slice(starts[n - 1], ends[n - 1]);
    for (const [a, b] of PATCH[n] || []) { if (!t.includes(a)) throw new Error(`patch ${n}: ${a}`); t = t.replace(a, b); }
    return t;
};
html = html.slice(0, starts[0]) + ORDER.map(n => (BEFORE[n] ? BEFORE[n] + '        ' : '') + secText(n)).join('\n        ') + html.slice(ends[51]);

// ---- renumber chrome numbers ----
const secs = [...html.matchAll(/<section class="slide[ "]/g)].map(m => m.index);
const total = secs.length;
let out = '', last = 0;
secs.forEach((s, i) => {
    const e = i + 1 < secs.length ? secs[i + 1] : html.length;
    out += html.slice(last, s);
    out += html.slice(s, e).replace(/<span class="chrome-num">\d+ \/ \d+<\/span>/, `<span class="chrome-num">${String(i + 1).padStart(2, '0')} / ${total}</span>`)
        .replace(/<span>\d\d \/ 52<\/span>/, `<span>${String(i + 1).padStart(2, '0')} / ${total}</span>`)
        .replace(/<div class="chapter-num reveal">\d+<\/div>/, `<div class="chapter-num reveal">${String(i + 1).padStart(2, '0')}</div>`);
    last = e;
});
html = out + html.slice(last);

// ---- css, dock, js hooks ----
const rep = (a, b) => { if (!html.includes(a)) throw new Error('anchor not found: ' + a.slice(0, 60)); html = html.replace(a, () => b); };
rep('</style>', css + '\n</style>');
rep('<span class="page-mark">01 / 52</span>', `<span class="page-mark">01 / ${total}</span>`);
rep('<span id="ctrlCounter">01 / 52</span>', `<span id="ctrlCounter">01 / ${total}</span>`);
rep('    <nav class="deck-controls"', `    <div class="game-dock" id="gameDock" aria-label="遊戲控制">
        <span class="dock-info" data-dock="info"></span>
        <span class="dock-warn hidden" data-dock="warn">⚠️ 連不上雲端</span>
        <button class="hot hidden" data-dock="sync">手機切到本頁</button>
        <button data-dock="bots">＋20 模擬學生</button>
        <button data-dock="botAnswer">⚡ 模擬學生作答</button>
        <button data-dock="csv">📥 CSV</button>
        <button data-dock="reset">🔄 開新局</button>
    </div>

    <nav class="deck-controls"`);
rep('\nclass SlidePresentation {', '\n' + js + '\nclass SlidePresentation {');
rep('        this.updateStepBadge();\n        this.syncVideos();\n    }', "        this.updateStepBadge();\n        this.syncVideos();\n        if (typeof AgriGame !== 'undefined') AgriGame.onSlide(this.slides[this.currentSlide]);\n    }");
// Slides were reordered, so old position-based saved edits must not be re-applied
rep("new InlineEditor('agri-media-blockchain-v5')", "new InlineEditor('agri-media-blockchain-v7')");
rep("    new SlidePresentation();", "    AgriGame.init();\n    new SlidePresentation();");
// Inline editor: skip game slides so saved-edit indexes of existing slides stay unchanged
rep('        this.restoreSaved();\n        this.bindEvents();\n    }', "        this.restoreSaved();\n        this.bindEvents();\n    }\n\n    editables() {\n        return Array.from(document.querySelectorAll(this.editableSelector)).filter((el) => !el.closest('.slide-game'));\n    }");
const before = html.split('document.querySelectorAll(this.editableSelector).forEach(').length - 1;
if (before !== 3) throw new Error('editor selector count ' + before);
html = html.split('document.querySelectorAll(this.editableSelector).forEach(').join('this.editables().forEach(');

writeFileSync(join(repo, 'index.html'), html);
// Old deck address now forwards to the site root
writeFileSync(join(repo, DECK), `<!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="UTF-8"><meta http-equiv="refresh" content="0; url=/">
<title>從農田到媒體：區塊鏈的產業應用與未來想像</title></head>
<body><script>location.replace('/' + location.hash);</script><p><a href="/">前往課程簡報</a></p></body></html>
`);
console.log('slides:', total);
