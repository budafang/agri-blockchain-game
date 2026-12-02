import { getCache, metric } from '@vercel/functions';

// Storage: Vercel Runtime Cache only (6 h per room). Vercel Blob was dropped on 2026-12-02 after
// the store was suspended (BlobStoreSuspendedError); the teacher's list() poll every 1.8 s
// is the likely cause of the quota use.
// Room roster is split into shards so simultaneous joins rarely touch the same key, and every
// student poll re-adds its own token, so a lost write heals within one poll cycle.
const TTL = 21600; // 6 hours
const SHARDS = 12;

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function evaluateStudent(st, seq) {
  let cash = 10000;
  let harvestBase = 18000;
  const a = st.answers || {};
  const a1 = a[1] || a['1'];
  const a2 = a[2] || a['2'];
  const a3 = a[3] || a['3'];
  const a4 = a[4] || a['4'];
  const a5 = a[5] || a['5'];
  const logs = {};

  // Round 1: Spring Financing
  if (a1) {
    if (st.group === 'trad') {
      if (a1 === 'invest') {
        harvestBase = 18000;
        cash -= 7000;
        logs[1] = '銀行拒貸，向地方盤商預支高利週轉金買齊種苗（連本帶利扣 $7,000，年息 40%）';
      } else {
        harvestBase = 9500;
        cash -= 2000;
        logs[1] = '銀行拒貸且不敢借高利貸，僅用微薄自有資金耕作（成本 -$2,000，預期產量減半）';
      }
    } else {
      if (a1 === 'invest') {
        harvestBase = 18000;
        cash -= 5400;
        logs[1] = '憑過往數位交貨紀錄媒合跨國小額低利資金買齊種苗（連本帶利僅扣 $5,400，年息 8%）';
      } else {
        harvestBase = 9500;
        cash -= 2000;
        logs[1] = '放棄低利貸款機會，僅用微薄自有資金耕作（成本 -$2,000，預期產量減半）';
      }
    }
  }

  // Round 2: Summer 30-day Drought
  let droughtFactor = 1.0;
  if (a2) {
    if (a2 === 'buy_ins') {
      cash -= 1000;
      if (st.group === 'trad') {
        droughtFactor = 0.72;
        cash -= 1500;
        logs[2] = '😱 爆發 30 天大旱！傳統保險需派員下田勘災等 90 天，遠水救不了近火，果樹枯死近三成';
      } else {
        droughtFactor = 1.0;
        cash += 500;
        logs[2] = '🛰️ 爆發 30 天大旱！太空衛星偵測無雨，3 秒自動觸發理賠金 $4,500 入帳，即時買水保住 100% 收成';
      }
    } else {
      droughtFactor = 0.55;
      cash -= 2000;
      logs[2] = '😱 爆發 30 天大旱！因未投保，自費搶水仍救不回果樹，收成重創折損 45%';
    }
  }

  // Round 3: Harvest Settlement & GPS Bribe
  if (a3) {
    const grossRevenue = Math.round(harvestBase * droughtFactor);
    if (st.group === 'trad') {
      if (st.defaultRoll) {
        const collected = Math.round(grossRevenue * 0.45);
        cash += collected;
        logs[3] = `💥 盤商開出 60 天期票後竟資金斷鏈倒閉跳票！原本 $${grossRevenue.toLocaleString()} 的收成只拿回 $${collected.toLocaleString()}`;
      } else {
        const collected = Math.round(grossRevenue * 0.9);
        cash += collected;
        logs[3] = `📄 盤商開出 60 天期票，扣除中間層手續與折現後實拿 $${collected.toLocaleString()}` +
          (a3 === 'honest' ? '（但出口商仍在 Excel 裡偷複製了你的 GPS 座標…）' : '（你收下 $3,000 紅包出借了 GPS 座標）');
      }
      if (a3 === 'bribe') cash += 3000;
    } else {
      cash += grossRevenue;
      if (a3 === 'bribe') {
        logs[3] = `⚡ 過磅瞬間自動結算實拿 $${grossRevenue.toLocaleString()}！🚨 但系統鎖定你的農地合法上限為 2 噸，出口商想偷登第 3 噸時直接紅燈鎖死（紅包作廢）`;
      } else {
        logs[3] = `⚡ 卡車過磅瞬間「貨權移轉即付款」，全額貨款 $${grossRevenue.toLocaleString()} 零秒入帳，且農地 2 噸額度上鎖不怕被盜用`;
      }
    }
  }

  // Round 4: Last-Mile Seal & EU EUDR Customs
  if (a4) {
    if (a4 === 'add_iot') cash -= 600;
    if (st.group === 'trad') {
      if (a3 === 'bribe') {
        cash -= 6500;
        logs[4] = '🚢 歐盟 EUDR 海關抓包貨櫃混入毀林豆！你出借座標遭重罰 -$6,500';
      } else {
        cash -= 4500;
        logs[4] = '🚢 歐盟 EUDR 海關抓包同櫃混入毀林豆！各家紙本 Excel 互踢皮球查不出兇手，整櫃退運，誠實的你也慘遭連坐扣款 -$4,500';
      }
    } else {
      if (a4 === 'add_iot') {
        cash += 4500;
        logs[4] = '🏆 歐盟 EUDR 海關秒速通關！2 噸鏈上額度 ＋ 現場連線秤重防拆封條擋下半夜調包，獲歐盟精品永續溢價 +$4,500';
      } else {
        cash -= 1500;
        logs[4] = '⚠️ 驚險教訓！雖然鏈上額度過關，但因沒裝防拆封條，半夜在集貨倉遭人「物理偷換麻布袋」，錯失溢價並扣檢驗費 -$1,500';
      }
    }
  }

  // Round 5: Viral Short Video — Tamper Test & Content Ownership Migration
  if (a5) {
    if (st.group === 'trad') {
      cash += 1200;
      logs[5] = '🎬 爆紅短片實驗：單一伺服器裡的作者名字一碰就被偷改覆蓋；平台先抽走 55% 分潤（剩 $1,200），隨後帳號遭無預警停權，3 萬名鐵粉與歷史作品瞬間歸零、帶不走！';
    } else {
      cash += 8000;
      logs[5] = '🎬 爆紅短片實驗：全網 8 節點互連共識瞬間攔截並自動修復被偷改的作者名字！面對舊平台惡意改版，你一鍵帶著 3 萬名鐵粉無損搬家至新媒體介面，觀眾贊助 $8,000 全額直達錢包！';
    }
  }

  // Fair 0-100 rubric (independent of random group assignment)
  let grade = 55;
  const doneCount = [a1, a2, a3, a4, a5].filter(Boolean).length;
  grade += doneCount * 5; // 80 points for completing all 5 rounds
  if (a1 === 'invest') grade += 3; else if (a1) grade += 2;
  if (a2 === 'buy_ins') grade += 5; else if (a2) grade += 1;
  if (a3 === 'honest') grade += 5; else if (a3) grade += 1;
  if (a4 === 'add_iot') grade += 4; else if (a4) grade += 1;
  if (a5) grade += 3;

  return {
    ...st,
    seq,
    anonName: `咖啡小農 #${String(seq).padStart(2, '0')}`,
    answers: { 1: a1 || null, 2: a2 || null, 3: a3 || null, 4: a4 || null, 5: a5 || null },
    logs,
    cash,
    grade: Math.min(100, grade)
  };
}

async function getRoomMeta(cache, room) {
  const meta = await cache.get(`room_meta:${room}`);
  return meta || { roomCode: room, step: 0, createdAt: Date.now() };
}

async function saveRoomMeta(cache, room, meta) {
  await cache.set(`room_meta:${room}`, meta, { ttl: TTL });
}

async function getStudentRaw(cache, room, token) {
  return (await cache.get(`stu:${room}:${token}`)) || null;
}

const shardKey = (room, token) => `room_tok:${room}:${hashStr(token) % SHARDS}`;

// Idempotent: called on every write and every student poll, so a token lost to a concurrent
// read-modify-write on the same shard is re-added within one poll cycle.
async function ensureTokenIndexed(cache, room, token) {
  const key = shardKey(room, token);
  const tokens = (await cache.get(key)) || [];
  if (!tokens.includes(token)) {
    tokens.push(token);
    await cache.set(key, tokens, { ttl: TTL });
  }
}

async function saveStudentRaw(cache, room, token, stu) {
  await cache.set(`stu:${room}:${token}`, stu, { ttl: TTL });
  await ensureTokenIndexed(cache, room, token);
}

async function loadRawStudents(cache, room) {
  const shards = await Promise.all(Array.from({ length: SHARDS }, (_, i) => cache.get(`room_tok:${room}:${i}`)));
  const tokens = Array.from(new Set(shards.flatMap(s => s || [])));
  const rawList = (await Promise.all(tokens.map(t => getStudentRaw(cache, room, t)))).filter(Boolean);
  rawList.sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0) || String(a.token).localeCompare(String(b.token)));
  return rawList;
}

// Strict 50/50: when the teacher opens round 1, everyone who joined in the lobby is assigned
// alternately in join order (teacher is the only writer here, so no race between students).
async function lockGroups(cache, room, meta) {
  if (meta.grouped) return;
  const rawList = await loadRawStudents(cache, room);
  const offset = hashStr(room) % 2;
  await Promise.all(rawList.map((st, i) => {
    st.group = (i + offset) % 2 === 0 ? 'trad' : 'chain';
    st.seq = i + 1;
    return cache.set(`stu:${room}:${st.token}`, st, { ttl: TTL });
  }));
  meta.grouped = true;
}

async function loadAllRoomStudents(cache, room) {
  const rawList = await loadRawStudents(cache, room);
  const evaluated = rawList.map((st, i) => evaluateStudent(st, i + 1));

  const trad = evaluated.filter(s => s.group === 'trad');
  const chain = evaluated.filter(s => s.group === 'chain');
  const avg = arr => arr.length ? Math.round(arr.reduce((acc, x) => acc + x.cash, 0) / arr.length) : 0;
  const summary = { tradAvg: avg(trad), chainAvg: avg(chain), count: evaluated.length };
  await cache.set(`room_summary:${room}`, summary, { ttl: TTL });

  return { evaluated, summary };
}

function buildStudentPayload(evalStu, step, summary) {
  return {
    ok: true,
    step,
    anonName: evalStu.anonName,
    studentId: evalStu.studentId,
    cash: evalStu.cash,
    answers: evalStu.answers,
    logs: evalStu.logs,
    // For Round 5 interactive visual lab, send visual mode ('central_db' vs 'multi_node') without using group words!
    r5Mode: evalStu.group === 'trad' ? 'central_db' : 'multi_node',
    reveal: step === 6 ? {
      myGroup: evalStu.group,
      tradAvg: summary ? summary.tradAvg : 0,
      chainAvg: summary ? summary.chainAvg : 0
    } : null,
    r1Prompt: evalStu.group === 'trad'
      ? {
          notice: '⚠️ 農貸審核結果：因缺乏薪資轉帳證明與不動產擔保，銀行退回申請',
          optA: '向地方盤商預支 $5,000 週轉金（秋收連本帶利扣 $7,000，年息 40%，衝刺翻倍產量）',
          optB: '不借高利貸，僅用現有微薄資金省著種（免背重利，但預期產量減半）'
        }
      : {
          notice: '✅ 農貸審核結果：系統已驗證過往交貨紀錄，成功媒合跨國小額資金',
          optA: '申請跨國小額低利貸款 $5,000（秋收連本帶利僅扣 $5,400，年息 8%，衝刺翻倍產量）',
          optB: '不借錢，僅用現有微薄資金省著種（免付利息，但預期產量減半）'
        }
  };
}

export async function GET(request) {
  try {
    const cache = getCache();
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const room = (searchParams.get('room') || '').trim();
    if (!/^\d{4}$/.test(room)) {
      return Response.json({ ok: false, error: '無效的 4 位數房號' }, { status: 400 });
    }

    const meta = await getRoomMeta(cache, room);

    if (action === 'teacher_state') {
      const { evaluated } = await loadAllRoomStudents(cache, room);
      return Response.json({ ok: true, room: meta.roomCode, step: meta.step, students: evaluated });
    }

    if (action === 'student_state') {
      const token = (searchParams.get('token') || '').trim();
      const raw = await getStudentRaw(cache, room, token);
      if (!raw) {
        return Response.json({ ok: false, error: '尚未加入房間' }, { status: 404 });
      }
      await ensureTokenIndexed(cache, room, token);
      const evalStu = evaluateStudent(raw, raw.seq || 1);
      const summary = meta.step === 6
        ? ((await cache.get(`room_summary:${room}`)) || (await loadAllRoomStudents(cache, room)).summary)
        : null;
      return Response.json(buildStudentPayload(evalStu, meta.step, summary));
    }

    return Response.json({ ok: false, error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('GET /api/game error:', error);
    return Response.json({ ok: false, error: '伺服器忙碌中，請重試' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const cache = getCache();
    const body = await request.json();
    const { action } = body;
    const room = String(body.room || '').trim();
    if (!/^\d{4}$/.test(room)) {
      return Response.json({ ok: false, error: '請輸入正確的 4 位數房號' }, { status: 400 });
    }

    if (action === 'init_room') {
      const existing = await cache.get(`room_meta:${room}`);
      const meta = existing || { roomCode: room, step: 0, createdAt: Date.now() };
      await saveRoomMeta(cache, room, meta);
      return Response.json({ ok: true, room: meta.roomCode, step: meta.step });
    }

    if (action === 'set_step') {
      const meta = await getRoomMeta(cache, room);
      meta.step = Math.max(0, Math.min(6, Number(body.step) || 0));
      meta.updatedAt = Date.now();
      if (meta.step >= 1) await lockGroups(cache, room, meta);
      await saveRoomMeta(cache, room, meta);
      const { evaluated } = await loadAllRoomStudents(cache, room);
      return Response.json({ ok: true, step: meta.step, students: evaluated });
    }

    if (action === 'join') {
      const token = String(body.token || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
      const studentId = String(body.studentId || '').trim().slice(0, 32);
      if (!token || !studentId) {
        return Response.json({ ok: false, error: '請輸入學號' }, { status: 400 });
      }
      const meta = await getRoomMeta(cache, room);
      let stu = await getStudentRaw(cache, room, token);
      if (!stu) {
        const existing = await loadRawStudents(cache, room);
        const seq = existing.length + 1;
        // Lobby: provisional group, re-assigned strictly 50/50 when round 1 opens (lockGroups).
        // Late joiner after that: join whichever group is smaller.
        let group;
        if (meta.grouped) {
          const tradN = existing.filter(s => s.group === 'trad').length;
          group = tradN <= existing.length - tradN ? 'trad' : 'chain';
        } else {
          group = (existing.length + (hashStr(room) % 2)) % 2 === 0 ? 'trad' : 'chain';
        }
        const defaultRoll = (hashStr(studentId + token) % 100) < 38;
        stu = {
          token,
          seq,
          studentId,
          isBot: false,
          group,
          defaultRoll,
          joinedAt: Date.now(),
          answers: {}
        };
        await saveStudentRaw(cache, room, token, stu);
        metric('game.student_join', 1, { outcome: 'success' });
      } else if (studentId && stu.studentId !== studentId) {
        stu.studentId = studentId;
        await saveStudentRaw(cache, room, token, stu);
      }
      const evalStu = evaluateStudent(stu, stu.seq || 1);
      const summary = meta.step === 6
        ? ((await cache.get(`room_summary:${room}`)) || (await loadAllRoomStudents(cache, room)).summary)
        : null;
      return Response.json(buildStudentPayload(evalStu, meta.step, summary));
    }

    if (action === 'r5_progress') {
      const token = String(body.token || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
      const stage = String(body.stage || '').trim().slice(0, 24);
      const target = String(body.target || '').trim().slice(0, 24);
      if (!token || !stage) {
        return Response.json({ ok: false, error: '無效參數' }, { status: 400 });
      }
      const stu = await getStudentRaw(cache, room, token);
      if (!stu) {
        return Response.json({ ok: false, error: '找不到小農紀錄' }, { status: 404 });
      }
      stu.r5 = {
        ...(stu.r5 || {}),
        stage,
        uploaded: true,
        tampered: Boolean((stu.r5 && stu.r5.tampered) || stage === 'tampered' || stage === 'done'),
        target: target || (stu.r5 && stu.r5.target) || (stu.group === 'trad' ? '中央機房' : '東京節點'),
        ts: Date.now()
      };
      await saveStudentRaw(cache, room, token, stu);
      return Response.json({ ok: true });
    }

    if (action === 'answer') {
      const token = String(body.token || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
      const round = Number(body.round);
      const choice = String(body.choice || '').trim();
      if (!token || round < 1 || round > 5 || !choice) {
        return Response.json({ ok: false, error: '無效的作答參數' }, { status: 400 });
      }
      const meta = await getRoomMeta(cache, room);
      const stu = await getStudentRaw(cache, room, token);
      if (!stu) {
        return Response.json({ ok: false, error: '找不到小農紀錄，請重新入場' }, { status: 404 });
      }
      stu.answers = stu.answers || {};
      stu.answers[round] = choice;
      if (round === 5) {
        stu.r5 = {
          ...(stu.r5 || {}),
          stage: 'done',
          uploaded: true,
          tampered: true,
          target: (stu.r5 && stu.r5.target) || (stu.group === 'trad' ? '中央機房' : '東京節點'),
          ts: Date.now()
        };
      }
      await saveStudentRaw(cache, room, token, stu);
      metric('game.round_answer', 1, { round: String(round) });

      const evalStu = evaluateStudent(stu, stu.seq || 1);
      return Response.json(buildStudentPayload(evalStu, meta.step, null));
    }

    if (action === 'add_bots') {
      const count = Math.min(40, Math.max(1, Number(body.count) || 20));
      const meta = await getRoomMeta(cache, room);
      const baseNow = Date.now();
      const botTargets = ['台北公證', '東京節點', '倫敦節點', '柏林節點', '大學圖書館', '獨立媒體盟'];
      for (let i = 0; i < count; i++) {
        const token = `bot_${baseNow.toString(36)}_${i}`;
        const sid = `SIM${String(101 + i)}`;
        const group = i % 2 === 0 ? 'trad' : 'chain';
        const defaultRoll = ((i * 37) % 100) < 38;
        const answers = {};
        for (let r = 1; r <= Math.min(5, meta.step); r++) {
          answers[r] = pickBotChoice(r);
        }
        const r5 = answers[5] ? {
          stage: 'done',
          uploaded: true,
          tampered: true,
          target: group === 'trad' ? '中央機房' : botTargets[i % botTargets.length],
          ts: baseNow + i * 50
        } : undefined;
        await saveStudentRaw(cache, room, token, {
          token,
          studentId: sid,
          isBot: true,
          group,
          defaultRoll,
          joinedAt: baseNow + i,
          answers,
          ...(r5 ? { r5 } : {})
        });
      }
      const { evaluated } = await loadAllRoomStudents(cache, room);
      return Response.json({ ok: true, students: evaluated });
    }

    if (action === 'auto_bot_answer') {
      const meta = await getRoomMeta(cache, room);
      const r = meta.step;
      const botTargets = ['台北公證', '東京節點', '倫敦節點', '柏林節點', '大學圖書館', '獨立媒體盟'];
      if (r >= 1 && r <= 5) {
        const { evaluated } = await loadAllRoomStudents(cache, room);
        let idx = 0;
        for (const s of evaluated) {
          if (s.isBot && !s.answers[r]) {
            const raw = await getStudentRaw(cache, room, s.token);
            if (raw) {
              raw.answers = raw.answers || {};
              raw.answers[r] = pickBotChoice(r);
              if (r === 5) {
                raw.r5 = {
                  stage: 'done',
                  uploaded: true,
                  tampered: true,
                  target: raw.group === 'trad' ? '中央機房' : botTargets[idx % botTargets.length],
                  ts: Date.now() + idx * 40
                };
              }
              idx++;
              await saveStudentRaw(cache, room, s.token, raw);
            }
          }
        }
      }
      const { evaluated } = await loadAllRoomStudents(cache, room);
      return Response.json({ ok: true, students: evaluated });
    }

    return Response.json({ ok: false, error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('POST /api/game error:', error);
    return Response.json({ ok: false, error: '伺服器錯誤，請稍後再試' }, { status: 500 });
  }
}

function pickBotChoice(round) {
  const rand = Math.random();
  if (round === 1) return rand < 0.72 ? 'invest' : 'conservative';
  if (round === 2) return rand < 0.68 ? 'buy_ins' : 'skip_ins';
  if (round === 3) return rand < 0.75 ? 'honest' : 'bribe';
  if (round === 4) return rand < 0.70 ? 'add_iot' : 'no_iot';
  return 'completed_lab';
}
