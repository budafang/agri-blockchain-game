
/* =====================================================
   AGRI GAME：簡報就是教師控台
   - 遊戲頁分散在各主題前（照品牌課 W12）：翻到題目頁不會自動開放，
     老師按頁面上的「▶ 開放第 N 關」手機才會進入該關；總結頁按「▶ 手機公布結算」。
     右上角「手機切到本頁」可把手機拉回目前這頁的關卡。
   - 學號只出現在下載的 CSV，投影只顯示匿名代號與彙整。
   - API 與學生端沿用 /api/game、game/student.html。
   ===================================================== */
const AgriGame = (() => {
    const ROOM_KEY = 'agri_coffee_teacher_room_v2';
    const API = '/api/game';
    const $ = (root, sel) => root.querySelector(sel);
    const $$ = sel => Array.from(document.querySelectorAll(sel));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const money = n => `$${Number(n || 0).toLocaleString()}`;

    // ---------- Round 5 projector (live) & simulator (demo) ----------
    const T_NODES = [
        { id: 1, key: '創作者', name: '🔑 創作者節點', x: 86,  y: 158 },
        { id: 2, key: '台北',   name: '🏛️ 台北公證',   x: 158, y: 52  },
        { id: 3, key: '東京',   name: '🗼 東京節點',   x: 320, y: 36  },
        { id: 4, key: '倫敦',   name: '🌉 倫敦節點',   x: 482, y: 52  },
        { id: 5, key: '柏林',   name: '⚙️ 柏林節點',   x: 554, y: 158 },
        { id: 6, key: '圖書館', name: '📚 大學圖書館', x: 482, y: 264 },
        { id: 7, key: '媒體',   name: '📰 獨立媒體盟', x: 320, y: 280 },
        { id: 8, key: '觀眾',   name: '👥 觀眾社群',   x: 158, y: 264 }
    ];
    const T_EDGES = [
        [1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,1],
        [1,3],[1,7],[1,5],[2,4],[2,8],[2,6],[3,7],[3,5],[4,6],[4,8]
    ];
    const NMAP = Object.fromEntries(T_NODES.map(n => [n.id, n]));

    class Projector {
        constructor(root) {
            this.root = root;
            this.svgTrad = $(root, '[data-p="svgTrad"]');
            this.svgChain = $(root, '[data-p="svgChain"]');
            this.timers = [];
            this.started = false;
            this.seen = new Set();
            this.busy = false;
            const on = (k, fn) => $(root, `[data-p="${k}"]`)?.addEventListener('click', e => { e.currentTarget.blur(); fn(); });
            on('replay', () => this.broadcast());
            on('tamper', () => this.tamper(3, '盜片行銷號', '現場示範'));
            on('split', () => this.split());
            on('swap', () => this.swap());
            this.drawBase();
        }
        p(k) { return $(this.root, `[data-p="${k}"]`); }
        clear() { this.timers.forEach(clearTimeout); this.timers = []; }
        later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }
        status(side, cls, text) { const el = this.p(side === 'trad' ? 'tradStatus' : 'chainStatus'); el.className = `g-status ${cls}`; el.textContent = text; }
        blocks(state) {
            const j102 = this.p('j102'), b102 = this.p('blk102'), j103 = this.p('j103'), b103 = this.p('blk103');
            if (state === 'reset') { [j102, b102, j103, b103].forEach(el => el.classList.remove('show', 'mine', 'broken')); j103.textContent = '◀扣#8F4E▶'; }
            if (state === 'sync') { j102.classList.add('show'); b102.classList.add('show', 'mine'); this.later(() => { j103.classList.add('show'); b103.classList.add('show'); }, 450); }
            if (state === 'broken') { [b102, b103, j103].forEach(el => el.classList.add('broken')); j103.textContent = '⚡斷裂⚡'; }
            if (state === 'healed') { [b102, b103, j103].forEach(el => el.classList.remove('broken')); j103.textContent = '◀扣#8F4E▶'; }
        }

        drawBase() {
            const leafs = [
                { x: 88, y: 62, t: '👤 觀眾 A' }, { x: 552, y: 62, t: '👤 觀眾 B' },
                { x: 88, y: 238, t: '🎥 共同攝影' }, { x: 552, y: 238, t: '📰 其他媒體' }
            ];
            this.svgTrad.innerHTML = `
                ${leafs.map(l => `<line x1="${l.x}" y1="${l.y}" x2="320" y2="145" stroke="rgba(255,255,255,0.13)" stroke-width="1.6" stroke-dasharray="4 4"/>`).join('')}
                <line x1="320" y1="262" x2="320" y2="205" stroke="rgba(255,255,255,0.28)" stroke-width="2.6" stroke-dasharray="5 5"/>
                ${leafs.map(l => `<g opacity="0.5"><rect x="${l.x - 50}" y="${l.y - 20}" width="100" height="40" rx="9" fill="#1E2320" stroke="#52525B"/><text x="${l.x}" y="${l.y - 2}" text-anchor="middle" fill="#D4D4D8" font-size="11" font-weight="700">${l.t}</text><text x="${l.x}" y="${l.y + 13}" text-anchor="middle" fill="#71717A" font-size="9.5">無帳本</text></g>`).join('')}
                <g class="srv" style="cursor:pointer;">
                    <rect class="srvRect" x="195" y="76" width="250" height="128" rx="16" fill="#2A1F1A" stroke="#F59E0B" stroke-width="2.5"/>
                    <text x="320" y="106" text-anchor="middle" fill="#FBBF24" font-size="14.5" font-weight="900">🏢 平台中央機房（唯一帳本）</text>
                    <text class="srv1" x="320" y="133" text-anchor="middle" fill="#E5E7EB" font-size="12">外圍彼此斷聯・資料集中鎖死</text>
                    <text class="srv2" x="320" y="157" text-anchor="middle" fill="#9CA3AF" font-size="11" font-family="DM Mono">準備接收短片...</text>
                </g>
                <rect x="236" y="260" width="168" height="40" rx="20" fill="#2C352E" stroke="#A1A1AA" stroke-width="1.8"/>
                <text x="320" y="285" text-anchor="middle" fill="#FFF" font-size="12" font-weight="700">🎬 創作者群（上傳端）</text>
                <g class="dots"></g>`;
            $(this.svgTrad, '.srv').addEventListener('click', () => this.tamper(3, '盜片行銷號', '教師點擊測試'));

            const edges = T_EDGES.map(([a, b]) => `<line class="edge e_${a}_${b}" x1="${NMAP[a].x}" y1="${NMAP[a].y}" x2="${NMAP[b].x}" y2="${NMAP[b].y}" stroke="rgba(52,211,153,0.24)" stroke-width="1.7"/>`).join('');
            const nodes = T_NODES.map(n => `<g class="node n_${n.id}" data-id="${n.id}" style="cursor:pointer;"><rect class="card" x="${n.x - 56}" y="${n.y - 22}" width="112" height="44" rx="11" fill="#14291E" stroke="rgba(52,211,153,0.45)" stroke-width="1.8"/><text x="${n.x}" y="${n.y - 4}" text-anchor="middle" fill="#ECFDF5" font-size="11" font-weight="700">${n.name}</text><text class="st" x="${n.x}" y="${n.y + 12}" text-anchor="middle" fill="#9CA3AF" font-size="10" font-family="DM Mono">待同步</text></g>`).join('');
            this.svgChain.innerHTML = `
                <text x="320" y="153" text-anchor="middle" fill="rgba(52,211,153,0.25)" font-size="11.5" font-weight="900">🕸️ 無中央主機・節點與節點直接互連</text>
                <text class="hint" x="320" y="172" text-anchor="middle" fill="#F0B45A" font-size="11" font-family="DM Mono"></text>
                ${edges}<g class="beams"></g><g class="dots"></g>${nodes}`;
            this.svgChain.querySelectorAll('.node').forEach(g => g.addEventListener('click', () => this.tamper(Number(g.dataset.id), '盜片行銷號', '教師點擊節點')));
            this.blocks('reset');
            this.status('trad', '', '等待短片上傳到中央機房…');
            this.status('chain', '', '等待短片廣播到 8 個互連節點…');
        }

        dot(group, x1, y1, x2, y2, color, ms, cb) {
            const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            c.setAttribute('r', '5.5'); c.setAttribute('fill', color); c.setAttribute('cx', x1); c.setAttribute('cy', y1);
            group.appendChild(c);
            const t0 = performance.now();
            const step = now => {
                const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
                c.setAttribute('cx', x1 + (x2 - x1) * e); c.setAttribute('cy', y1 + (y2 - y1) * e);
                if (p < 1) requestAnimationFrame(step); else { c.remove(); if (cb) cb(); }
            };
            requestAnimationFrame(step);
        }
        peers(id) { const out = []; T_EDGES.forEach(([a, b]) => { if (a === id) out.push({ pid: b, e: `e_${a}_${b}` }); else if (b === id) out.push({ pid: a, e: `e_${a}_${b}` }); }); return out; }
        synced(id) {
            const g = $(this.svgChain, `.n_${id}`); if (!g) return;
            const card = $(g, '.card'); card.setAttribute('fill', '#16462D'); card.setAttribute('stroke', '#34D399'); card.setAttribute('stroke-width', '2.5');
            const st = $(g, '.st'); st.textContent = '⛓️#102 已鎖定'; st.setAttribute('fill', '#6EE7B7');
        }
        allSynced() {
            T_NODES.forEach(n => this.synced(n.id));
            this.svgChain.querySelectorAll('.edge').forEach(e => { e.setAttribute('stroke', '#34D399'); e.setAttribute('stroke-width', '2.2'); });
        }
        ensureStarted() { if (!this.started) { this.started = true; this.broadcast(); } }

        broadcast() {
            this.clear(); this.busy = false; this.drawBase();
            this.dot($(this.svgTrad, '.dots'), 320, 260, 320, 198, '#60A5FA', 680, () => {
                $(this.svgTrad, '.srv1').textContent = '作品：《咖啡真相》｜單機私有存檔';
                $(this.svgTrad, '.srv2').textContent = '🔑 僅中央機房 1 份紀錄（無外部備份）';
                this.status('trad', '', '已上傳：整個平台只有中央機房這 1 份紀錄。');
            });
            const dots = $(this.svgChain, '.dots');
            this.synced(1);
            $(this.svgChain, '.hint').textContent = '⚡ 作品送出瞬間沿 P2P 互連網擴散記帳...';
            this.peers(1).forEach(({ pid, e }) => {
                $(this.svgChain, `.${e}`)?.setAttribute('stroke', '#34D399');
                this.dot(dots, NMAP[1].x, NMAP[1].y, NMAP[pid].x, NMAP[pid].y, '#F0B45A', 420, () => {
                    this.synced(pid);
                    this.peers(pid).forEach(({ pid: p2, e: e2 }) => {
                        $(this.svgChain, `.${e2}`)?.setAttribute('stroke', '#34D399');
                        if (p2 !== 1) this.dot(dots, NMAP[pid].x, NMAP[pid].y, NMAP[p2].x, NMAP[p2].y, '#34D399', 380, () => this.synced(p2));
                    });
                });
            });
            this.later(() => {
                this.allSynced();
                $(this.svgChain, '.hint').textContent = '✅ 8 台互連節點已同時寫入相同區塊 #102';
                this.blocks('sync');
                this.status('chain', 'ok', '已完成 P2P 全網 8 節點同步記帳！（可直接點任一節點示範偷改）');
            }, 880);
        }

        tamper(nodeId = 3, fake = '盜片行銷號', actor = '學生操作') {
            if (this.busy) return;
            if (!$(this.svgChain, '.n_1') || !$(this.svgTrad, '.srv')) { this.clear(); this.drawBase(); this.allSynced(); this.blocks('sync'); }
            this.busy = true;
            const target = NMAP[nodeId] || NMAP[3];
            const rect = $(this.svgTrad, '.srvRect'); rect.setAttribute('fill', '#451A1A'); rect.setAttribute('stroke', '#EF4444');
            const s1 = $(this.svgTrad, '.srv1'); s1.textContent = `作者遭偷改為：${fake}！`; s1.setAttribute('fill', '#FCA5A5');
            $(this.svgTrad, '.srv2').textContent = '⚠️ 外圍 0 節點可比對，單一資料庫直接失守';
            this.status('trad', 'warn', `😱 [${actor}] 單一中央機房一改就被覆蓋，沒有第二台互連電腦能替原創者作證！`);
            const g = $(this.svgChain, `.n_${target.id}`);
            if (g) { $(g, '.card').setAttribute('fill', '#5C1919'); $(g, '.card').setAttribute('stroke', '#F87171'); $(g, '.st').textContent = '✗ #DEAD 異常'; $(g, '.st').setAttribute('fill', '#FCA5A5'); }
            this.blocks('broken');
            this.status('chain', 'warn', `🚨 [${actor}] 試圖偷改「${target.name}」➔ 指紋突變 #DEAD，相連節點立即偵測異常！`);
            this.later(() => {
                const beams = $(this.svgChain, '.beams'); beams.innerHTML = '';
                this.peers(target.id).forEach(({ pid }) => {
                    const peer = NMAP[pid];
                    const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                    ln.setAttribute('x1', peer.x); ln.setAttribute('y1', peer.y); ln.setAttribute('x2', target.x); ln.setAttribute('y2', target.y);
                    ln.setAttribute('stroke', '#34D399'); ln.setAttribute('stroke-width', '3.2');
                    beams.appendChild(ln);
                    this.dot(beams, peer.x, peer.y, target.x, target.y, '#34D399', 500);
                });
                this.later(() => {
                    beams.innerHTML = '';
                    this.synced(target.id);
                    this.blocks('healed');
                    this.status('chain', 'ok', `🛡️ 竄改失敗！與「${target.name}」串連的相鄰節點互相比對帳本，瞬間將假名字覆蓋還原！`);
                    this.busy = false;
                }, 560);
            }, 850);
        }

        split() {
            this.clear(); this.busy = false;
            this.svgTrad.innerHTML = `
                <rect x="20" y="20" width="136" height="42" rx="21" fill="#292524" stroke="#F0B45A" stroke-width="2"/>
                <text x="88" y="39" text-anchor="middle" fill="#F0B45A" font-size="11.5" font-weight="900">👤 觀眾投幣 $100</text>
                <text x="88" y="54" text-anchor="middle" fill="#FFF" font-size="10.5" font-family="DM Mono">先進平台水庫</text>
                <path d="M 156 41 L 215 96" stroke="#F0B45A" stroke-width="5" fill="none"/>
                <rect x="195" y="54" width="250" height="122" rx="16" fill="#3B1818" stroke="#EF4444" stroke-width="2.6"/>
                <text x="320" y="82" text-anchor="middle" fill="#FCA5A5" font-size="14" font-weight="900">🏦 平台中央水庫（黑箱截留）</text>
                <text x="320" y="114" text-anchor="middle" fill="#F87171" font-size="20" font-weight="900" font-family="DM Mono">平台抽走 -$55 (55%)</text>
                <text x="320" y="140" text-anchor="middle" fill="#FDE68A" font-size="11.5" font-weight="700">🔒 剩餘 $45 壓帳期凍結 60 天</text>
                <text x="320" y="162" text-anchor="middle" fill="#9CA3AF" font-size="10.5">（無自動分潤機制）</text>
                <line x1="250" y1="176" x2="112" y2="236" stroke="#F59E0B" stroke-width="2.5" stroke-dasharray="5 4"/>
                <line x1="320" y1="176" x2="320" y2="236" stroke="#52525B" stroke-width="1.8" stroke-dasharray="4 5"/>
                <line x1="390" y1="176" x2="528" y2="236" stroke="#52525B" stroke-width="1.8" stroke-dasharray="4 5"/>
                <rect x="24" y="236" width="176" height="58" rx="11" fill="#27201A" stroke="#F59E0B" stroke-width="1.8"/>
                <text x="112" y="257" text-anchor="middle" fill="#FDE68A" font-size="11.5" font-weight="700">🎬 原創作者</text>
                <text x="112" y="281" text-anchor="middle" fill="#FBBF24" font-size="15.5" font-weight="900" font-family="DM Mono">⏳ $45 (鎖60天)</text>
                <rect x="232" y="236" width="176" height="58" rx="11" fill="#1C1F1D" stroke="#52525B" opacity="0.65"/>
                <text x="320" y="257" text-anchor="middle" fill="#A1A1AA" font-size="11.5" font-weight="700">🎥 共同攝影剪輯</text>
                <text x="320" y="281" text-anchor="middle" fill="#71717A" font-size="15.5" font-weight="900" font-family="DM Mono">$0</text>
                <rect x="440" y="236" width="176" height="58" rx="11" fill="#1C1F1D" stroke="#52525B" opacity="0.65"/>
                <text x="528" y="257" text-anchor="middle" fill="#A1A1AA" font-size="11.5" font-weight="700">👥 早期轉發鐵粉</text>
                <text x="528" y="281" text-anchor="middle" fill="#71717A" font-size="15.5" font-weight="900" font-family="DM Mono">$0</text>
                <g class="anim"></g>`;
            this.svgChain.innerHTML = `
                <rect x="20" y="20" width="142" height="42" rx="21" fill="#143624" stroke="#F0B45A" stroke-width="2"/>
                <text x="91" y="39" text-anchor="middle" fill="#F0B45A" font-size="11.5" font-weight="900">👥 觀眾投幣 $100</text>
                <text x="91" y="54" text-anchor="middle" fill="#FFF" font-size="10.5" font-family="DM Mono">直入鏈上合約</text>
                <path d="M 162 41 L 222 92" stroke="#F0B45A" stroke-width="5.5" fill="none"/>
                <rect x="198" y="62" width="244" height="96" rx="16" fill="#123826" stroke="#34D399" stroke-width="2.5"/>
                <text x="320" y="88" text-anchor="middle" fill="#6EE7B7" font-size="14" font-weight="900">⚙️ 鏈上智慧合約自動分流閥</text>
                <text x="320" y="114" text-anchor="middle" fill="#FFF" font-size="14.5" font-weight="900" font-family="DM Mono">平台抽成 $0 ｜ 0.5 秒自動拆帳</text>
                <text x="320" y="138" text-anchor="middle" fill="#A7F3D0" font-size="11">60% 原作者 / 25% 共同創作 / 15% 早期支持讀者</text>
                <path d="M 250 158 L 112 232" stroke="#34D399" stroke-width="7" fill="none"/>
                <path d="M 320 158 L 320 232" stroke="#60A5FA" stroke-width="5" fill="none"/>
                <path d="M 390 158 L 528 232" stroke="#F0B45A" stroke-width="3.8" fill="none"/>
                <rect x="22" y="232" width="180" height="62" rx="12" fill="#14432B" stroke="#34D399" stroke-width="2.2"/>
                <text x="112" y="254" text-anchor="middle" fill="#D1FAE5" font-size="11.5" font-weight="700">🔑 原創作者 (60%)</text>
                <text x="112" y="281" text-anchor="middle" fill="#34D399" font-size="19" font-weight="900" font-family="DM Mono">+$60 秒入帳！</text>
                <rect x="230" y="232" width="180" height="62" rx="12" fill="#172B4D" stroke="#60A5FA" stroke-width="2.2"/>
                <text x="320" y="254" text-anchor="middle" fill="#DBEAFE" font-size="11.5" font-weight="700">🎥 共同攝影 (25%)</text>
                <text x="320" y="281" text-anchor="middle" fill="#60A5FA" font-size="19" font-weight="900" font-family="DM Mono">+$25 秒入帳！</text>
                <rect x="438" y="232" width="180" height="62" rx="12" fill="#3B2712" stroke="#F0B45A" stroke-width="2.2"/>
                <text x="528" y="254" text-anchor="middle" fill="#FEF3C7" font-size="11.5" font-weight="700">🌟 早期鐵粉 (15%)</text>
                <text x="528" y="281" text-anchor="middle" fill="#F0B45A" font-size="19" font-weight="900" font-family="DM Mono">+$15 秒入帳！</text>
                <g class="anim"></g>`;
            const ta = $(this.svgTrad, '.anim'), ca = $(this.svgChain, '.anim');
            this.dot(ta, 156, 41, 225, 98, '#F0B45A', 480, () => this.dot(ta, 250, 176, 112, 236, '#F59E0B', 700));
            this.dot(ca, 162, 41, 235, 92, '#F0B45A', 400, () => {
                this.dot(ca, 250, 158, 112, 232, '#34D399', 450);
                this.dot(ca, 320, 158, 320, 232, '#60A5FA', 450);
                this.dot(ca, 390, 158, 528, 232, '#F0B45A', 450);
            });
            this.status('trad', 'warn', '💸 中心化抽成：$100 先進平台水庫被砍走 $55 (55%)，剩 $45 鎖帳 60 天，共創與讀者 $0！');
            this.status('chain', 'ok', '⚡ 鏈上智能合約分流：0 抽成！$100 在 0.5 秒內拆成「原作者 $60 ＋ 攝影 $25 ＋ 早期讀者 $15」！');
        }

        swap() {
            this.clear(); this.busy = false;
            this.svgTrad.innerHTML = `
                <rect x="22" y="34" width="242" height="186" rx="14" fill="#3B1515" stroke="#EF4444" stroke-width="2.6"/>
                ${[72, 122, 172, 222].map(x => `<line x1="${x}" y1="34" x2="${x}" y2="220" stroke="rgba(239,68,68,0.3)" stroke-width="5"/>`).join('')}
                <rect x="38" y="48" width="210" height="28" rx="7" fill="#991B1B"/>
                <text x="143" y="67" text-anchor="middle" fill="#FFF" font-size="12.5" font-weight="900">🚫 舊平台 A：無預警停權！</text>
                <text x="143" y="112" text-anchor="middle" fill="#FECACA" font-size="15" font-weight="900">🔒 30,000 名鐵粉鎖死</text>
                <text x="143" y="138" text-anchor="middle" fill="#FECACA" font-size="14" font-weight="900">🔒 100 部歷史影片沒收</text>
                <text x="143" y="182" text-anchor="middle" fill="#F87171" font-size="11.5" font-weight="700">鎖在公司機房鐵籠帶不走</text>
                <text x="320" y="118" text-anchor="middle" fill="#EF4444" font-size="24" font-weight="900">✂️</text>
                <text x="320" y="142" text-anchor="middle" fill="#FCA5A5" font-size="11" font-weight="900">兩手空空➔</text>
                <rect x="376" y="34" width="242" height="186" rx="14" fill="#1E2220" stroke="#71717A" stroke-width="2" stroke-dasharray="6 4"/>
                <text x="497" y="68" text-anchor="middle" fill="#D4D4D8" font-size="13.5" font-weight="900">📺 去新平台 B 重開帳號</text>
                <text x="497" y="126" text-anchor="middle" fill="#F87171" font-size="32" font-weight="900" font-family="DM Mono">0 粉絲</text>
                <text x="497" y="160" text-anchor="middle" fill="#A1A1AA" font-size="13" font-weight="700">歷史作品：0 部</text>
                <text x="497" y="194" text-anchor="middle" fill="#9CA3AF" font-size="11">心血全部歸零重來</text>
                <rect x="180" y="246" width="280" height="44" rx="22" fill="#2A1F1A" stroke="#EF4444" stroke-width="1.8"/>
                <text x="320" y="273" text-anchor="middle" fill="#FECACA" font-size="12.5" font-weight="900">😭 無內容所有權：平台一關門，創作者瞬間歸零</text>`;
            const bNodes = [
                { x: 62, y: 244, t: '🔑你的私鑰' }, { x: 148, y: 278, t: '🏛️台北' }, { x: 234, y: 244, t: '🗼東京' },
                { x: 320, y: 278, t: '🌉倫敦' }, { x: 406, y: 244, t: '⚙️柏林' }, { x: 492, y: 278, t: '📚圖書館' }, { x: 578, y: 244, t: '📰媒體盟' }
            ];
            let bw = '';
            for (let i = 0; i < bNodes.length; i++) for (let j = i + 1; j < bNodes.length; j++) if (j - i <= 2) bw += `<line x1="${bNodes[i].x}" y1="${bNodes[i].y}" x2="${bNodes[j].x}" y2="${bNodes[j].y}" stroke="#34D399" stroke-width="1.8"/>`;
            this.svgChain.innerHTML = `
                <rect x="22" y="20" width="242" height="130" rx="14" fill="#1F2422" stroke="#6B7280" stroke-width="2" stroke-dasharray="5 4" opacity="0.62"/>
                <text x="143" y="48" text-anchor="middle" fill="#9CA3AF" font-size="13" font-weight="900">📺 舊媒體網站 A（倒閉/亂抽成）</text>
                <text x="143" y="84" text-anchor="middle" fill="#F87171" font-size="20" font-weight="900">🔌 插頭已拔除</text>
                <text x="143" y="114" text-anchor="middle" fill="#9CA3AF" font-size="11">只是外接螢幕，關掉不傷底層帳本</text>
                <text x="320" y="78" text-anchor="middle" fill="#F0B45A" font-size="20" font-weight="900">🔌➜</text>
                <text x="320" y="100" text-anchor="middle" fill="#FDE68A" font-size="10.5" font-weight="900">換接新螢幕</text>
                <rect x="376" y="20" width="242" height="130" rx="14" fill="#134E32" stroke="#F0B45A" stroke-width="2.8"/>
                <text x="497" y="48" text-anchor="middle" fill="#F0B45A" font-size="13.5" font-weight="900">✨ 新媒體櫥窗 B（已接軌！）</text>
                <text x="497" y="88" text-anchor="middle" fill="#34D399" font-size="26" font-weight="900" font-family="DM Mono">30,000 鐵粉！</text>
                <text x="497" y="114" text-anchor="middle" fill="#ECFDF5" font-size="12" font-weight="700">🎬 100 部作品 100% 瞬間顯示</text>
                <text x="497" y="136" text-anchor="middle" fill="#6EE7B7" font-size="10.5" font-weight="700">✓ 簽署私鑰一秒無損搬家</text>
                <path d="M 320 192 C 400 186, 465 175, 497 150" stroke="#F0B45A" stroke-width="4.5" fill="none"/>
                <rect x="18" y="190" width="604" height="110" rx="14" fill="rgba(16,185,129,0.1)" stroke="#34D399" stroke-width="1.8"/>
                <text x="320" y="211" text-anchor="middle" fill="#6EE7B7" font-size="11.5" font-weight="900">🕸️ 底層 P2P 互連區塊鏈帳本（作品與 30,000 鐵粉永久保存在鏈上，不屬於任何單一平台）</text>
                ${bw}
                ${bNodes.map(n => `<g><rect x="${n.x - 38}" y="${n.y - 14}" width="76" height="28" rx="7" fill="#16462D" stroke="#34D399" stroke-width="1.5"/><text x="${n.x}" y="${n.y + 4}" text-anchor="middle" fill="#ECFDF5" font-size="9.5" font-weight="700">${n.t}</text></g>`).join('')}
                <g class="anim"></g>`;
            const ca = $(this.svgChain, '.anim');
            bNodes.forEach((n, i) => this.later(() => this.dot(ca, n.x, n.y, 497, 145, '#34D399', 500), i * 65));
            this.status('trad', 'warn', '✂️ 傳統平台停權：30,000 粉絲鎖死在舊平台，去新平台 B 重開帳號只剩「0 粉絲」！');
            this.status('chain', 'ok', '🔑 換平台就像換電視螢幕：底層帳本完好，拔掉舊網站 A、插上新櫥窗 B，30,000 鐵粉原地顯示！');
        }

        syncStudents(students) {
            const trad = students.filter(s => s.group === 'trad'), chain = students.filter(s => s.group === 'chain');
            const up = s => (s.r5 && s.r5.uploaded) || (s.answers && s.answers[5]);
            const tam = s => (s.r5 && s.r5.tampered) || (s.answers && s.answers[5]);
            const done = s => s.answers && s.answers[5];
            const set = (k, v) => { const el = this.p(k); if (el) el.textContent = v; };
            set('tradChip', `本組 ${trad.length} 人`); set('chainChip', `本組 ${chain.length} 人`);
            set('tradUp', `${trad.filter(up).length} 人`); set('tradTamper', `${trad.filter(tam).length} 人`); set('tradDone', `${trad.filter(done).length} 人`);
            set('chainUp', `${chain.filter(up).length} 人`); set('chainTamper', `${chain.filter(tam).length} 次`); set('chainDone', `${chain.filter(done).length} 人`);

            const events = [];
            let node = null, actor = null, migrated = false;
            students.forEach(s => {
                const hasDone = Boolean(done(s)), hasTamper = Boolean(tam(s));
                if (!hasTamper && !(s.r5 && s.r5.uploaded)) return;
                const ts = (s.r5 && s.r5.ts) || 1;
                const target = (s.r5 && s.r5.target) || (s.group === 'trad' ? '中央機房' : '東京節點');
                if (hasTamper && !this.seen.has(`${s.token}:t`)) {
                    this.seen.add(`${s.token}:t`);
                    if (s.group === 'chain') { const f = T_NODES.find(n => target.includes(n.key)); node = f ? f.id : ((s.seq % 7) + 2); actor = s.anonName; }
                    else if (!actor) { node = 3; actor = s.anonName; }
                }
                if (hasDone && !this.seen.has(`${s.token}:d`)) { this.seen.add(`${s.token}:d`); migrated = true; }
                events.push(s.group === 'trad'
                    ? { ts, cls: 'trad', text: hasDone ? `💥 ${s.anonName}：名字遭覆蓋＋停權粉絲歸零` : `😱 ${s.anonName}：偷改中央機房 ➔ 直接被覆蓋` }
                    : { ts, cls: 'chain', text: hasDone ? `🔑 ${s.anonName}：偷改「${target}」被修復＋帶粉絲換櫥窗` : `🛡️ ${s.anonName}：偷改「${target}」➔ 0.5 秒修復` });
            });
            if (actor && node) this.tamper(node, '盜片行銷號', actor);
            else if (migrated && !this.busy) this.swap();
            const feed = this.p('feed');
            if (feed) {
                events.sort((a, b) => b.ts - a.ts);
                feed.innerHTML = '<span class="ttl">📡 全班手機即時動態</span>' + (events.length
                    ? events.slice(0, 3).map(ev => `<span class="g-feed-chip ${ev.cls}">${esc(ev.text)}</span>`).join('')
                    : '<span class="wait">等待同學在手機上「上傳短片」與「偷改節點」…</span>');
            }
        }
    }

    // ---------- Round debrief content ----------
    function debriefCfg(step, st) {
        return ({
            1: {
                badge: 'ROUND 01 DEBRIEF ・ 數位信用護照',
                title: '第 1 關：為什麼有人借錢要 40% 重利，有人卻享 8% 低利？',
                a: ['invest', '🅰️ 借款投入 $5,000 買優質種苗'], b: ['conservative', '🅱️ 不借錢保守耕作（產量減半）'],
                tradTitle: '🟫 沒上鏈：缺乏銀行徵信 ➔ 被迫借 40% 高利貸',
                tradDesc: '偏鄉小農沒有薪資轉帳單與不動產抵押，銀行查不到可信紀錄直接退件；想買好苗只能向地方盤商預支高利週轉金（連本帶利扣 $7,000）。',
                chainTitle: '🟩 區塊鏈：歷年交貨上鏈 ➔ 媒合 8% 跨國低利資金',
                chainDesc: '每一次交貨重量與品質都刻在多節點互連帳本上，無法事後造假，跨國小額信貸秒速驗證通過（連本帶利僅扣 $5,400，現省 $1,600）！',
                keynote: '區塊鏈不只用來防弊，更能替沒有銀行紀錄的小農與創作者建立「帶得走的數位信用」。'
            },
            2: {
                badge: 'ROUND 02 DEBRIEF ・ 智慧合約 × 氣象預言機',
                title: '第 2 關：一樣買保險，為什麼有人 3 秒拿錢、有人等 90 天？',
                a: ['buy_ins', '🅰️ 花 $1,000 投保旱災農業險'], b: ['skip_ins', '🅱️ 省下 $1,000 不投保'],
                tradTitle: '🟫 傳統理賠：人工下田勘災耗時 90 天',
                tradDesc: '層層報案、派員下鄉丈量災損，等 3 個月核發下來時咖啡樹早就渴死近三成，遠水救不了近火！',
                chainTitle: `🟩 智慧合約：本班 ${st.chainIns} 人觸發「3 秒自動理賠」`,
                chainDesc: '氣象衛星（預言機 Oracle）偵測連續 30 天無雨，自動觸發鏈上智慧合約 3 秒撥款 $4,500 買水灌溉，保住收成！',
                keynote: '智慧合約就像「自動販賣機」：把理賠條件寫進全網共同執行的程式，數據一達標就自動撥款。'
            },
            3: {
                badge: 'ROUND 03 DEBRIEF ・ 數位產量額度防洗產地',
                title: '第 3 關：$3,000 借座標紅包與 60 天期票風險',
                a: ['honest', '🅰️ 誠實拒絕出借 GPS 座標'], b: ['bribe', '🅱️ 收下 $3,000 紅包出借座標'],
                tradTitle: `🟫 紙本／Excel：${st.tradDefault} 人遭盤商跳票＋座標遭偷複製`,
                tradDesc: '盤商開 60 天期票讓小農承擔倒閉跳票風險；就算你誠實拒賄，出口商仍在 Excel 裡偷複製你的座標去洗 10 噸毀林豆！',
                chainTitle: '🟩 區塊鏈：過磅秒結算＋2 噸額度硬上限',
                chainDesc: '卡車過磅移轉貨權瞬間貨款入帳；系統依農地面積鎖死今年上限 2.0 噸，出口商想偷登第 3 噸時，全網節點直接退回！',
                keynote: '紙本產地證明可以無限影印，但鏈上「數位產量額度（Mass Balance）」用完 2 噸就歸零。'
            },
            4: {
                badge: 'ROUND 04 DEBRIEF ・ 垃圾進垃圾出（GIGO）',
                title: '第 4 關：歐盟 EUDR 海關！用了區塊鏈就絕對不會假嗎？',
                a: ['add_iot', '🅰️ 花 $600 加裝連線秤重＋防拆封條'], b: ['no_iot', '🅱️ 省下 $600 貼一般標籤'],
                tradTitle: `🟫 混櫃悲劇：${st.tradInnocent} 位誠實小農遭連坐重罰 -$4,500`,
                tradDesc: '貨櫃混入毀林豆，各家紙本單據互踢皮球查不出是誰，歐盟海關整櫃退運罰款，誠實農民跟著陪葬！',
                chainTitle: `🟩 區塊鏈組：裝封條 ${st.chainIotYes} 人獲溢價 vs. 未裝 ${st.chainIotNo} 人遭調包`,
                chainDesc: '有區塊鏈卻沒裝防拆封條，半夜被人「物理偷換麻布袋」扣 -$1,500；裝了連線秤重與封條的秒速通關，獲溢價 +$4,500！',
                keynote: '區塊鏈只保證「上鏈後改不了」，不保證「裝袋前沒被調包」——必須結合線下 IoT 封條或源頭簽章。'
            }
        })[step];
    }

    // ---------- Live state ----------
    const live = { room: '', step: 0, students: [], booted: false, timer: null, ok: null, slide: null, projector: null, sim: null };

    function studentUrl() {
        const u = new URL('game/student.html', location.href);
        u.search = ''; u.hash = ''; u.searchParams.set('room', live.room);
        return u.href;
    }
    async function call(body) {
        const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ room: live.room, ...body }) });
        const data = await res.json();
        if (!data || !data.ok) throw new Error(data && data.error || 'api_error');
        return data;
    }
    async function poll() {
        try {
            const res = await fetch(`${API}?action=teacher_state&room=${encodeURIComponent(live.room)}`, { cache: 'no-store' });
            const data = await res.json();
            if (data && data.ok) { live.step = data.step; live.students = data.students || []; live.ok = true; }
            else live.ok = false;
        } catch (_) { live.ok = false; }
        render();
    }
    async function boot() {
        if (live.booted) return;
        live.booted = true;
        live.room = localStorage.getItem(ROOM_KEY) || String(Math.floor(1000 + Math.random() * 9000));
        localStorage.setItem(ROOM_KEY, live.room);
        try { await call({ action: 'init_room' }); live.ok = true; } catch (_) { live.ok = false; }
        await poll();
    }
    function startPolling() { if (!live.timer) live.timer = setInterval(poll, 1800); }
    function stopPolling() { clearInterval(live.timer); live.timer = null; }

    async function setStep(step) {
        step = Math.max(0, Math.min(7, step)); // 7 = warm-up quiz
        if (step === 5 && live.step !== 5 && live.projector) live.projector.started = false;
        try {
            const data = await call({ action: 'set_step', step });
            live.step = data.step; live.students = data.students || [];
            if (live.step === 7 && live.students.some(s => s.isBot && Object.keys(s.warm || {}).length < 4)) await botAnswer();
            else if (live.step >= 1 && live.step <= 5 && live.students.some(s => s.isBot && !(s.answers && s.answers[live.step]))) await botAnswer();
        } catch (_) { live.ok = false; }
        render();
    }
    async function addBots() {
        try { const d = await call({ action: 'add_bots', count: 20 }); live.students = d.students || []; } catch (_) {}
        render();
    }
    async function botAnswer() {
        try { const d = await call({ action: 'auto_bot_answer' }); live.students = d.students || []; } catch (_) {}
        render();
    }
    function newRoom() {
        if (!confirm('確定要開新局並產生全新 4 碼房號嗎？（建議先匯出 CSV）')) return;
        live.room = String(Math.floor(1000 + Math.random() * 9000));
        localStorage.setItem(ROOM_KEY, live.room);
        live.step = 0; live.students = [];
        if (live.projector) { live.projector.seen.clear(); live.projector.started = false; }
        call({ action: 'init_room' }).catch(() => {}).finally(poll);
        render();
    }

    function stats() {
        const S = live.students;
        const trad = S.filter(s => s.group === 'trad'), chain = S.filter(s => s.group === 'chain');
        const avg = a => a.length ? Math.round(a.reduce((x, s) => x + s.cash, 0) / a.length) : 0;
        const yes = chain.filter(s => s.answers && s.answers[4] === 'add_iot'), no = chain.filter(s => s.answers && s.answers[4] === 'no_iot');
        return {
            tradCount: trad.length, chainCount: chain.length, tradAvg: avg(trad), chainAvg: avg(chain),
            tradDefault: trad.filter(s => s.answers && s.answers[3] && s.defaultRoll).length,
            tradInnocent: trad.filter(s => s.answers && s.answers[3] === 'honest' && s.answers[4]).length,
            chainIns: chain.filter(s => s.answers && s.answers[2] === 'buy_ins').length,
            chainIotYes: yes.length, chainIotNo: no.length, chainIotYesAvg: avg(yes), chainIotNoAvg: avg(no)
        };
    }

    function exportCsv() {
        if (!live.students.length) { alert('目前尚無學生紀錄可匯出！'); return; }
        const M = {
            1: { invest: '借款買優質種苗', conservative: '不借錢減產保守種' },
            2: { buy_ins: '投保旱災險($1000)', skip_ins: '未投保' },
            3: { honest: '誠實拒絕出借座標', bribe: '收紅包出借座標' },
            4: { add_iot: '加裝連線秤重與封條', no_iot: '未加裝封條' }
        };
        const map = (r, v) => r === 5 ? (v ? '完成短片防竄改與所有權實驗' : '未完成') : (M[r][v] || '未作答');
        const headers = ['匿名代號', '學號', '類型', '系統隨機分組', '完成關卡數', '第1關_春耕籌資', '第2關_旱災保險', '第3關_洗產地誘惑', '第4關_防拆封條', '第5關_媒體內容所有權', '暖身關答對題數(0-4)', '盤商跳票事件', '遊戲最終資產($)', '建議平時評分(0-100)'];
        const rows = live.students.map(s => {
            const a = s.answers || {};
            return [s.anonName, s.studentId || '(未填)', s.isBot ? '模擬測試' : '真實學生', s.group === 'trad' ? '傳統體系組(無區塊鏈)' : '區塊鏈體系組',
                [1, 2, 3, 4, 5].filter(r => a[r]).length, map(1, a[1]), map(2, a[2]), map(3, a[3]), map(4, a[4]), map(5, a[5]), ['c', 'b', 'c', 'c'].filter((v, i) => warmOf(s)[i + 1] === v).length,
                (s.group === 'trad' && a[3] && s.defaultRoll) ? '遭遇跳票' : '無', s.cash, s.grade
            ].map(c => `"${String(c).replace(/"/g, '""')}"`).join(',');
        });
        const blob = new Blob(['﻿' + [headers.join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const d = new Date(), p = n => String(n).padStart(2, '0');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `區塊鏈農業與媒體遊戲_全班評分紀錄_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.csv`;
        a.click();
    }

    // ---------- Render ----------
    function setText(root, key, v) { root.querySelectorAll(`[data-g="${key}"]`).forEach(el => { el.textContent = v; }); }
    function renderDebrief(slide, step) {
        const S = live.students, ans = S.filter(s => s.answers && s.answers[step]);
        const cfg = debriefCfg(step, stats());
        const pct = n => ans.length ? Math.round(n / ans.length * 100) : 0;
        const cA = ans.filter(s => s.answers[step] === cfg.a[0]).length, cB = ans.filter(s => s.answers[step] === cfg.b[0]).length;
        setText(slide, 'badge', cfg.badge); setText(slide, 'title', cfg.title);
        setText(slide, 'count', `已統計 ${ans.length} / ${S.length} 位同學`);
        setText(slide, 'aLabel', cfg.a[1]); setText(slide, 'aNum', `${cA} 人 (${pct(cA)}%)`);
        setText(slide, 'bLabel', cfg.b[1]); setText(slide, 'bNum', `${cB} 人 (${pct(cB)}%)`);
        $(slide, '[data-g="aBar"]').style.width = `${pct(cA)}%`;
        $(slide, '[data-g="bBar"]').style.width = `${pct(cB)}%`;
        setText(slide, 'tradTitle', cfg.tradTitle); setText(slide, 'tradDesc', cfg.tradDesc);
        setText(slide, 'chainTitle', cfg.chainTitle); setText(slide, 'chainDesc', cfg.chainDesc);
        setText(slide, 'keynote', cfg.keynote);
    }
    function stepLabel(s) { return s === 0 ? '入場' : s === 6 ? '總結' : s === 7 ? '暖身關' : `第 ${s} 關`; }
    function warmOf(s) { return s.warm || {}; }
    function renderWarmQ(slide) {
        const S = live.students, total = S.length;
        const done = S.filter(s => Object.keys(warmOf(s)).length >= 4).length;
        const pct = total ? Math.round(done / total * 100) : 0;
        setText(slide, 'answered', `${done} / ${total}`);
        $(slide, '[data-g="bar"]').style.width = `${pct}%`;
    }
    function renderWarmD(slide) {
        const S = live.students;
        const any = S.filter(s => Object.keys(warmOf(s)).length).length;
        setText(slide, 'count', `已作答 ${any} / ${S.length} 位同學`);
        slide.querySelectorAll('.w-card').forEach(card => {
            const q = card.dataset.w;
            const picks = S.map(s => warmOf(s)[q]).filter(Boolean);
            card.querySelectorAll('.w-opt').forEach(opt => {
                const n = picks.filter(p => p === opt.dataset.opt).length;
                const pct = picks.length ? Math.round(n / picks.length * 100) : 0;
                opt.querySelector('[data-n]').textContent = `${pct}%`;
                opt.querySelector('.g-bar i').style.width = `${pct}%`;
            });
        });
    }
    function renderOpen(slide, step) {
        const btn = $(slide, '[data-g-open]');
        if (!btn) return;
        const isOpen = live.step === step;
        btn.classList.toggle('is-open', isOpen);
        btn.textContent = step === 7 ? (isOpen ? '✓ 暖身關作答中' : '▶ 開放暖身關')
            : step === 6 ? (isOpen ? '✓ 手機已顯示結算' : '▶ 手機公布結算')
            : (isOpen ? `✓ 第 ${step} 關作答中` : `▶ 開放第 ${step} 關`);
        const state = $(slide, '[data-g="openState"]');
        if (state) {
            const label = stepLabel(live.step);
            state.textContent = isOpen ? '學生手機已進入本關，作答進度即時更新'
                : live.ok === false ? '⚠️ 連不上雲端教室' : `目前手機停在：${label}　講解完再按開放`;
        }
    }
    function renderSlide(slide) {
        const kind = slide.dataset.game, step = Number(slide.dataset.gameStep);
        const S = live.students, total = S.length;
        if (kind === 'lobby') {
            setText(slide, 'room', live.room || '----');
            setText(slide, 'joined', total);
            setText(slide, 'url', live.room ? studentUrl().replace(/^https?:\/\//, '') : '');
            const qr = $(slide, '[data-g="qr"]');
            const want = live.room ? studentUrl() : '';
            if (qr && qr.dataset.for !== want) {
                qr.dataset.for = want;
                qr.innerHTML = want ? `<img alt="加入遊戲 QR Code" src="https://api.qrserver.com/v1/create-qr-code/?size=350x350&margin=4&data=${encodeURIComponent(want)}">` : '連線中…';
            }
            setText(slide, 'conn', live.ok === false ? '⚠️ 無法連上雲端教室（請用網站網址開啟簡報）' : `🟢 雲端教室連線正常・房號 ${live.room}`);
        } else if (kind === 'wq') {
            renderOpen(slide, step);
            renderWarmQ(slide);
        } else if (kind === 'wd') {
            renderWarmD(slide);
        } else if (kind === 'q') {
            renderOpen(slide, step);
            const answered = S.filter(s => s.answers && s.answers[step]).length;
            const pct = total ? Math.round(answered / total * 100) : 0;
            const avg = total ? Math.round(S.reduce((x, s) => x + s.cash, 0) / total) : 10000;
            setText(slide, 'answered', `${answered} / ${total}`);
            setText(slide, 'total', total); setText(slide, 'pct', `${pct}%`); setText(slide, 'avg', money(avg));
            $(slide, '[data-g="bar"]').style.width = `${pct}%`;
        } else if (kind === 'd') {
            renderDebrief(slide, step);
        } else if (kind === 'r5') {
            if (live.projector) live.projector.syncStudents(S);
        } else if (kind === 'reveal') {
            renderOpen(slide, step);
            const st = stats();
            setText(slide, 'tradCount', `${st.tradCount} 人`); setText(slide, 'chainCount', `${st.chainCount} 人`);
            setText(slide, 'tradAvg', money(st.tradAvg)); setText(slide, 'chainAvg', money(st.chainAvg));
            setText(slide, 'tradDefault', `${st.tradDefault} 人`); setText(slide, 'tradInnocent', `${st.tradInnocent} 人`);
            setText(slide, 'chainIns', `${st.chainIns} 人`);
            setText(slide, 'gigo', `區塊鏈組中，加裝「連線秤重＋防拆封條」的 ${st.chainIotYes} 位同學平均資產 ${money(st.chainIotYesAvg)}；未加裝的 ${st.chainIotNo} 位遭半夜偷換麻布袋（平均 ${money(st.chainIotNoAvg)}）——區塊鏈仍需搭配 IoT 防線！`);
        }
    }
    function renderDock() {
        const slide = live.slide, dock = document.getElementById('gameDock');
        if (!dock) return;
        const want = slide ? Number(slide.dataset.gameStep) : NaN;
        const label = stepLabel;
        dock.querySelector('[data-dock="info"]').innerHTML = `房號 <b>${esc(live.room || '----')}</b>・${live.students.length} 人・手機在<b>${label(live.step)}</b>`;
        const sync = dock.querySelector('[data-dock="sync"]');
        const mismatch = Number.isFinite(want) && want !== live.step;
        sync.classList.toggle('hidden', !mismatch);
        sync.textContent = `手機切到${label(want)}`;
        dock.querySelector('[data-dock="warn"]').classList.toggle('hidden', live.ok !== false);
    }
    function render() {
        $$('.slide-game[data-game-step]').forEach(renderSlide);
        renderDock();
    }

    // ---------- Slide hook (called by SlidePresentation.showSlide) ----------
    async function onSlide(slide) {
        const isLive = slide.matches('.slide-game[data-game-step]');
        document.body.classList.toggle('on-game', isLive);
        if (!isLive) { live.slide = null; stopPolling(); return; }
        live.slide = slide;
        await boot();
        startPolling();
        if (slide.dataset.game === 'r5' && live.projector) live.projector.ensureStarted();
        render();
    }

    function init() {
        const r5 = document.querySelector('.slide-game[data-game="r5"]');
        if (r5) live.projector = new Projector(r5);
        const dock = document.getElementById('gameDock');
        if (dock) {
            const on = (k, fn) => dock.querySelector(`[data-dock="${k}"]`).addEventListener('click', e => { e.currentTarget.blur(); fn(); });
            on('sync', () => live.slide && setStep(Number(live.slide.dataset.gameStep)));
            on('bots', addBots);
            on('botAnswer', botAnswer);
            on('csv', exportCsv);
            on('reset', newRoom);
        }
        $$('[data-g-open]').forEach(b => b.addEventListener('click', e => {
            e.currentTarget.blur();
            const step = Number(e.currentTarget.dataset.gOpen);
            if (live.step !== step) setStep(step);
        }));
        $$('[data-g-action="csv"]').forEach(b => b.addEventListener('click', e => { e.currentTarget.blur(); exportCsv(); }));
        render();
    }

    return { init, onSlide };
})();
