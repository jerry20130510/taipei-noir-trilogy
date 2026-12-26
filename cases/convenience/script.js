// 《午夜超商失蹤案：最後一張發票》v2 — 道具連鎖密室逃脫版
// 嚴守手機 PWA v0.3.2 語音與 UI 硬規範：單一常駐 Audio、無 currentTime=0、無 .load()、onended+演出序號防護
document.addEventListener('DOMContentLoaded', 啟動午夜超商v2)

function 啟動午夜超商v2() {
  const 找 = (id) => document.getElementById(id)

  // ===== 1. 音效與單一常駐語音引擎 =====
  const 語音機 = new Audio()
  語音機.preload = 'auto'
  let 靜音 = false
  let 自動順播 = true
  let 演出序號 = 0
  let 劇情計時 = null
  let 音境 = null

  const 語音燈 = 找('voice-indicator')

  function 啟音() {
    if (!音境) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (AC) 音境 = new AC()
    }
    if (音境 && 音境.state === 'suspended') 音境.resume().catch(() => {})
  }

  function 播音效(類型) {
    if (靜音) return
    啟音()
    if (!音境) return
    const t = 音境.currentTime
    if (類型 === 'click' || 類型 === 'tick') {
      const osc = 音境.createOscillator(), g = 音境.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(類型 === 'tick' ? 760 : 540, t)
      g.gain.setValueAtTime(0.06, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
      osc.connect(g); g.connect(音境.destination)
      osc.start(t); osc.stop(t + 0.055)
    } else if (類型 === 'pickup' || 類型 === 'unlock' || 類型 === 'ding') {
      const notes = 類型 === 'pickup' ? [523, 659] : [523, 659, 784]
      notes.forEach((f, i) => {
        const osc = 音境.createOscillator(), g = 音境.createGain()
        osc.type = 'sine'; osc.frequency.setValueAtTime(f, t + i * 0.08)
        g.gain.setValueAtTime(0.09, t + i * 0.08)
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.24)
        osc.connect(g); g.connect(音境.destination)
        osc.start(t + i * 0.08); osc.stop(t + i * 0.08 + 0.25)
      })
    } else if (類型 === 'beep') {
      const osc = 音境.createOscillator(), g = 音境.createGain()
      osc.type = 'sine'; osc.frequency.setValueAtTime(2100, t)
      g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.11)
      osc.connect(g); g.connect(音境.destination)
      osc.start(t); osc.stop(t + 0.12)
    } else if (類型 === 'alarm' || 類型 === 'error') {
      [420, 310, 420].forEach((f, i) => {
        const osc = 音境.createOscillator(), g = 音境.createGain()
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(f, t + i * 0.12)
        g.gain.setValueAtTime(0.08, t + i * 0.12)
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.11)
        osc.connect(g); g.connect(音境.destination)
        osc.start(t + i * 0.12); osc.stop(t + i * 0.12 + 0.12)
      })
    } else if (類型 === 'phone') {
      [880, 1046].forEach((f, i) => {
        const osc = 音境.createOscillator(), g = 音境.createGain()
        osc.type = 'triangle'; osc.frequency.setValueAtTime(f, t + i * 0.1)
        g.gain.setValueAtTime(0.09, t + i * 0.1)
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.1 + 0.18)
        osc.connect(g); g.connect(音境.destination)
        osc.start(t + i * 0.1); osc.stop(t + i * 0.1 + 0.2)
      })
    }
  }

  function 停語音() {
    演出序號 += 1
    clearTimeout(劇情計時)
    語音機.onended = null
    語音機.onerror = null
    try { 語音機.pause() } catch {}
    語音燈.hidden = true
  }

  function 播語音(檔名, 完成回呼 = null, 預設毫秒 = 3600) {
    clearTimeout(劇情計時)
    語音機.onended = null
    語音機.onerror = null
    const 本次序號 = 演出序號

    const 安全觸發 = () => {
      if (本次序號 !== 演出序號) return
      語音燈.hidden = true
      if (完成回呼) 完成回呼()
    }

    if (!檔名 || 靜音) {
      try { 語音機.pause() } catch {}
      語音燈.hidden = true
      if (完成回呼 && 自動順播) {
        劇情計時 = setTimeout(安全觸發, 預設毫秒)
      }
      return
    }

    try { 語音機.pause() } catch {}
    語音機.src = 檔名 + '.mp3'

    語音機.onended = () => {
      if (本次序號 !== 演出序號) return
      語音燈.hidden = true
      if (完成回呼 && 自動順播) {
        clearTimeout(劇情計時)
        劇情計時 = setTimeout(安全觸發, 320)
      }
    }

    語音機.onerror = () => {
      if (本次序號 !== 演出序號) return
      語音燈.hidden = true
      if (完成回呼 && 自動順播) {
        clearTimeout(劇情計時)
        劇情計時 = setTimeout(安全觸發, 預設毫秒)
      }
    }

    const p = 語音機.play()
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (本次序號 === 演出序號) 語音燈.hidden = false
      }).catch(() => {
        if (本次序號 !== 演出序號) return
        語音燈.hidden = true
        if (完成回呼 && 自動順播) {
          clearTimeout(劇情計時)
          劇情計時 = setTimeout(安全觸發, 預設毫秒)
        }
      })
    }
  }

  // ===== 2. 底部常駐道具欄系統（4 格實體槽位） =====
  const 道具定義 = {
    key:     { id: 'key',     icon: '🗝️', name: '收銀抽屜鑰匙' },
    uv:      { id: 'uv',      icon: '🔦', name: '驗鈔紫光筆' },
    receipt: { id: 'receipt', icon: '🧾', name: '發票殘單', inspectable: true },
    cable:   { id: 'cable',   icon: '🔌', name: '監視器轉接線' },
    sdcard:  { id: 'sdcard',  icon: '💾', name: '備份記憶卡' },
    battery: { id: 'battery', icon: '🔋', name: '掃描槍電池' },
    cutter:  { id: 'cutter',  icon: '🔪', name: '拆箱美工刀' }
  }

  let 道具欄 = []
  let 手持道具Id = null

  function 清空道具欄() {
    道具欄 = []
    手持道具Id = null
    渲染道具欄()
  }

  function 獲得道具(id) {
    if (!道具定義[id] || 道具欄.includes(id) || 道具欄.length >= 4) return
    道具欄.push(id)
    播音效('pickup')
    渲染道具欄()
  }

  function 消耗道具(id) {
    道具欄 = 道具欄.filter((x) => x !== id)
    if (手持道具Id === id) 手持道具Id = null
    渲染道具欄()
  }

  function 設定手持(id) {
    if (id && !道具欄.includes(id)) return
    手持道具Id = (手持道具Id === id) ? null : id
    播音效('click')
    渲染道具欄()
  }

  function 渲染道具欄() {
    const slots = document.querySelectorAll('#inv-slots .inv-slot')
    slots.forEach((btn, idx) => {
      const id = 道具欄[idx]
      btn.classList.remove('empty', 'equipped')
      if (!id) {
        btn.classList.add('empty')
        btn.innerHTML = `<span class="inv-name">空槽 ${idx + 1}</span>`
        btn.setAttribute('aria-label', `道具槽 ${idx + 1} 空`)
        btn.dataset.itemId = ''
      } else {
        const def = 道具定義[id]
        const isEq = 手持道具Id === id
        if (isEq) btn.classList.add('equipped')
        btn.innerHTML = `<span class="inv-icon" aria-hidden="true">${def.icon}</span><span class="inv-name">${def.name}</span>`
        btn.setAttribute('aria-label', `${def.name}${isEq ? '（已手持）' : '（點擊手持）'}`)
        btn.dataset.itemId = id
      }
    })
    const banner = 找('equip-banner')
    const bannerText = 找('equip-banner-text')
    if (手持道具Id && 道具定義[手持道具Id]) {
      const def = 道具定義[手持道具Id]
      banner.hidden = false
      bannerText.textContent = `已手持：${def.icon} ${def.name} — 點擊畫面目標使用`
    } else {
      banner.hidden = true
    }
  }

  找('inv-slots').addEventListener('click', (e) => {
    const btn = e.target.closest('.inv-slot')
    if (!btn || !btn.dataset.itemId) return
    const id = btn.dataset.itemId
    if (道具定義[id]?.inspectable) {
      顯示發票殘單特寫()
      return
    }
    設定手持(id)
  })
  找('btn-unequip').addEventListener('click', () => 設定手持(null))

  // ===== 3. 視圖切換與進度條 =====
  const 所有視圖 = ['view-cover', 'view-story', 'view-room1', 'view-room2', 'view-reflect', 'view-room3', 'view-choice', 'view-ending']
  const 需要道具欄 = new Set(['view-room1', 'view-room2', 'view-room3'])

  function 切視圖(targetId) {
    所有視圖.forEach((id) => { 找(id).hidden = (id !== targetId) })
    const showDock = 需要道具欄.has(targetId)
    找('inventory-dock').hidden = !showDock
    document.body.classList.toggle('has-dock', showDock)
    window.scrollTo(0, 0)
  }

  function 更新進度(幕數, 標籤) {
    找('stage-pill').textContent = 標籤
    document.querySelectorAll('.prog-seg').forEach((seg) => {
      const n = Number(seg.dataset.seg)
      seg.classList.toggle('done', n < 幕數)
      seg.classList.toggle('active', n === 幕數)
    })
  }

  function 設定訊息(elId, 文字, 樣式 = '') {
    const el = 找(elId)
    el.textContent = 文字
    el.classList.remove('ok', 'warn', 'hint')
    if (樣式) el.classList.add(樣式)
  }

  // ===== 4. 通用特寫彈窗 =====
  let 特寫確認回呼 = null
  function 開啟特寫(標題, html內容, 確認文字 = '記下來了，回到現場', 回呼 = null) {
    找('closeup-title').textContent = 標題
    找('closeup-body').innerHTML = html內容
    找('btn-closeup-ok').textContent = 確認文字
    特寫確認回呼 = 回呼
    找('closeup-modal').hidden = false
  }
  function 關閉特寫() {
    找('closeup-modal').hidden = true
    const cb = 特寫確認回呼
    特寫確認回呼 = null
    if (cb) cb()
  }
  找('btn-close-closeup').addEventListener('click', () => { 播音效('click'); 關閉特寫() })
  找('btn-closeup-ok').addEventListener('click', () => { 播音效('click'); 關閉特寫() })

  function 顯示發票殘單特寫() {
    播音效('click')
    開啟特寫(
      '🧾 收銀抽屜裡的發票殘單',
      `<div class="paper-note">
        <div class="paper-title">松江三店 · POS 後台防偽檢核（左半張）</div>
        <p>大夜班收銀後台防偽密碼共 4 位數：</p>
        <p class="paper-highlight">POS 後台密碼前兩碼：<strong>01</strong></p>
        <p class="paper-sub">（備註：後兩碼以防偽隱形墨水寫在「交班盤點本」上，請用驗鈔紫光筆照射。）</p>
      </div>`
    )
  }

  // ===== 5. 故事演出播放器 =====
  let 當前劇本 = []
  let 當前句索引 = 0
  let 劇本結尾按鈕 = '繼續 →'
  let 劇本完成動作 = null

  function 播放劇本(腳本陣列, 結尾字, 完成動作) {
    停語音()
    當前劇本 = 腳本陣列
    當前句索引 = 0
    劇本結尾按鈕 = 結尾字
    劇本完成動作 = 完成動作
    切視圖('view-story')
    演出目前這句()
  }

  function 演出目前這句() {
    const 幕 = 當前劇本[當前句索引]
    if (!幕) {
      停語音()
      if (劇本完成動作) 劇本完成動作()
      return
    }
    演出序號 += 1
    找('story-img').src = 幕.img
    找('story-time').textContent = 幕.time
    找('story-loc').textContent = 幕.loc
    const sp = 找('story-speaker')
    sp.textContent = 幕.speaker
    sp.className = 'speaker-tag ' + (幕.roleClass || 'speaker-sup')
    找('story-counter').textContent = `${當前句索引 + 1} / ${當前劇本.length}`
    找('story-text').textContent = 幕.text
    const 是末句 = (當前句索引 === 當前劇本.length - 1)
    const 上一句鈕 = 找('btn-story-prev')
    if (上一句鈕) 上一句鈕.hidden = (當前句索引 === 0)
    找('btn-story-next').textContent = 是末句 ? 劇本結尾按鈕 : '下一句 →'
    if (幕.sfx) 播音效(幕.sfx)
    const 閱讀毫秒 = Math.max(幕.ms || 4200, 3800 + (幕.text || '').length * 190)
    播語音(幕.voice || '', () => {
      if (!是末句) {
        當前句索引 += 1
        演出目前這句()
      }
    }, 閱讀毫秒)
  }

  if (找('btn-story-prev')) {
    找('btn-story-prev').addEventListener('click', () => {
      播音效('click')
      if (當前句索引 > 0) {
        當前句索引 -= 1
        演出目前這句()
      }
    })
  }

  找('btn-story-next').addEventListener('click', () => {
    播音效('click')
    if (當前句索引 < 當前劇本.length - 1) {
      當前句索引 += 1
      演出目前這句()
    } else {
      停語音()
      if (劇本完成動作) 劇本完成動作()
    }
  })

  找('btn-auto-toggle').addEventListener('click', () => {
    自動順播 = !自動順播
    找('btn-auto-toggle').textContent = `自動順播：${自動順播 ? '開' : '關'}`
    找('btn-auto-toggle').setAttribute('aria-pressed', String(自動順播))
    播音效('click')
  })

  // ===== 6. 第一幕｜大夜櫃檯密室（4 熱點連鎖 → POS 密碼鎖 0158） =====
  const r1State = { coasterChecked: false, drawerOpened: false, bookUvDone: false, posUnlocked: false }

  function 進第一幕開場故事() {
    更新進度(1, '第一幕 · 保險箱空了')
    播放劇本([
      {
        img: 'counter.jpg', time: '02:10', loc: '松江三店 · 大夜櫃檯',
        speaker: '區督導阿哲 · 門市來電', roleClass: 'speaker-sup',
        text: '「喂？松江三店嗎？我是阿哲。兩點過十分了，系統還沒看到你們的營收袋入庫通知，怎麼回事？」',
        voice: 'v_sup_01', sfx: 'phone', ms: 6200
      },
      {
        img: 'safe.jpg', time: '02:11', loc: '松江三店 · 櫃檯下保險箱',
        speaker: '你 · 猛地拉開保險箱（語氣慌張）', roleClass: 'speaker-you',
        text: '「欸、等等！怎麼會這樣？保險箱裡完全是空的！一萬八千五的營收袋不見了！裡面只剩一張白紙，還有小宇忘記帶走的手機！」',
        voice: 'v_you_safe', sfx: 'alarm', ms: 9200
      },
      {
        img: 'safe.jpg', time: '02:12', loc: '松江三店 · 電話中',
        speaker: '區督導阿哲', roleClass: 'speaker-sup',
        text: '「一萬八千五不見了？小宇交班本明明寫已封袋！立刻查 POS 收銀機最後三筆發票跟門口監視器！」',
        voice: 'v_sup_02', ms: 6800
      },
      {
        img: 'counter.jpg', time: '02:13', loc: '松江三店 · 電話中',
        speaker: '區督導阿哲', roleClass: 'speaker-sup',
        text: '「我現在開車趕過去。要是現金袋真的在店裡掉的，總公司明天一早就會發稽核單下來。」',
        voice: 'v_sup_03', ms: 5600
      }
    ], '🔎 進入第一幕密室：搜查大夜櫃檯 →', () => 啟動第一幕密室())
  }

  function 啟動第一幕密室() {
    停語音()
    更新進度(1, '第一幕 · 大夜櫃檯密室')
    清空道具欄()
    r1State.coasterChecked = false
    r1State.drawerOpened = false
    r1State.bookUvDone = false
    r1State.posUnlocked = false
    找('r1-note-half1').textContent = '發票殘單：尚未取得'
    找('r1-note-half1').classList.remove('found')
    找('r1-note-half2').textContent = '盤點本紫光：尚未照射'
    找('r1-note-half2').classList.remove('found')
    ;['hs-r1-coaster', 'hs-r1-drawer', 'hs-r1-book', 'hs-r1-pos'].forEach((id) => 找(id).classList.remove('done'))
    設定訊息('r1-feedback', 'POS 收銀後台上了 4 碼防偽鎖！先在櫃檯各角落翻找道具與線索。')
    切視圖('view-room1')
  }

  找('r1-stage').addEventListener('click', (e) => {
    const hs = e.target.closest('.hotspot')
    if (!hs) return
    const key = hs.dataset.hs

    if (key === 'r1-coaster') {
      if (!r1State.coasterChecked) {
        r1State.coasterChecked = true
        獲得道具('key')
        hs.classList.add('done')
        設定訊息('r1-feedback', '移開咖啡杯墊，底下藏著一支「🗝️ 收銀抽屜鑰匙」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r1-feedback', '杯墊底下已經空了。')
      }
      return
    }

    if (key === 'r1-drawer') {
      if (r1State.drawerOpened) {
        顯示發票殘單特寫()
        return
      }
      if (手持道具Id === 'key') {
        消耗道具('key')
        r1State.drawerOpened = true
        hs.classList.add('done')
        播音效('unlock')
        獲得道具('uv')
        獲得道具('receipt')
        找('r1-note-half1').textContent = '發票殘單：前兩碼 01'
        找('r1-note-half1').classList.add('found')
        設定訊息('r1-feedback', '咔嗒！打開抽屜拿到「🔦 驗鈔紫光筆」與「🧾 發票殘單（前兩碼 01）」！', 'ok')
        顯示發票殘單特寫()
      } else {
        播音效('error')
        設定訊息('r1-feedback', '收銀抽屜鎖著！先去桌邊找找小宇藏起來的備用鑰匙，再點底部道具欄手持解鎖。', 'warn')
      }
      return
    }

    if (key === 'r1-book') {
      if (r1State.bookUvDone) {
        播音效('click')
        開啟特寫(
          '🔦 交班盤點本（紫光顯影）',
          `<div class="paper-note uv-note">
            <div class="paper-title">驗鈔紫光筆照射結果</div>
            <p class="paper-highlight uv-glow">後台密碼後兩碼：<strong>58</strong></p>
            <p class="paper-sub">把抽屜殘單的前兩碼與盤點本後兩碼湊齊，就能開啟右上角「POS 收銀後台」。</p>
          </div>`
        )
        return
      }
      if (手持道具Id === 'uv') {
        消耗道具('uv')
        r1State.bookUvDone = true
        hs.classList.add('done')
        播音效('ding')
        const ov = 找('r1-uv-overlay')
        ov.hidden = false
        setTimeout(() => { ov.hidden = true }, 900)
        找('r1-note-half2').textContent = '盤點本紫光：後兩碼 58'
        找('r1-note-half2').classList.add('found')
        設定訊息('r1-feedback', '藍紫光亮起！盤點本角落浮現隱形墨水「後兩碼：58」！快去解開 POS 後台！', 'ok')
        開啟特寫(
          '🔦 交班盤點本（紫光顯影）',
          `<div class="paper-note uv-note">
            <div class="paper-title">驗鈔紫光筆照射結果</div>
            <p class="paper-highlight uv-glow">後台密碼後兩碼：<strong>58</strong></p>
            <p class="paper-sub">快把抽屜殘單與紫光顯影的數字湊成 4 碼，解開 POS 收銀後台！</p>
          </div>`
        )
      } else {
        播音效('click')
        設定訊息('r1-feedback', '交班盤點本上貼著便條：「後台防偽後兩碼以隱形墨水書寫，請用驗鈔紫光筆照射」。', 'hint')
      }
      return
    }

    if (key === 'r1-pos') {
      開啟POS密碼鎖()
    }
  })

  找('btn-r1-hint').addEventListener('click', () => {
    播音效('click')
    if (!r1State.coasterChecked) {
      設定訊息('r1-feedback', '💡 提示：先點右下角「咖啡杯墊」找備用鑰匙！', 'hint')
    } else if (!r1State.drawerOpened) {
      設定訊息('r1-feedback', '💡 提示：點底部道具欄的「🗝️ 收銀抽屜鑰匙」手持裝備，再去點「上鎖收銀抽屜」。', 'hint')
    } else if (!r1State.bookUvDone) {
      設定訊息('r1-feedback', '💡 提示：點底部「🔦 驗鈔紫光筆」手持裝備，再去照左上角「交班盤點本」。', 'hint')
    } else {
      設定訊息('r1-feedback', '💡 提示：把發票殘單的前兩碼與盤點本紫光後兩碼湊成 4 位數，點右上角「POS 收銀後台」輸入！', 'hint')
    }
  })

  // ===== POS 4 格密碼鎖（面板絕不提示答案） =====
  const lockDigits = [0, 0, 0, 0]
  let lockCursor = 0

  function 建立密碼鎖轉輪() {
    const row = 找('lock-dials')
    row.innerHTML = ''
    for (let i = 0; i < 4; i++) {
      const box = document.createElement('div')
      box.className = 'dial-col'
      box.innerHTML = `
        <button type="button" class="dial-step" data-idx="${i}" data-delta="1" aria-label="第 ${i + 1} 碼加 1">▲</button>
        <button type="button" class="dial-val${i === 0 ? ' active' : ''}" id="dial-val-${i}" data-idx="${i}">0</button>
        <button type="button" class="dial-step" data-idx="${i}" data-delta="-1" aria-label="第 ${i + 1} 碼減 1">▼</button>`
      row.appendChild(box)
    }
  }
  建立密碼鎖轉輪()

  function 更新密碼鎖顯示() {
    for (let i = 0; i < 4; i++) {
      const el = 找(`dial-val-${i}`)
      el.textContent = String(lockDigits[i])
      el.classList.toggle('active', i === lockCursor)
    }
  }

  function 開啟POS密碼鎖() {
    播音效('click')
    lockDigits.fill(0)
    lockCursor = 0
    更新密碼鎖顯示()
    設定訊息('lock-feedback', '請把在櫃檯各角落查到的 4 位數密碼輸入上方。')
    找('lock-modal').hidden = false
  }

  找('lock-dials').addEventListener('click', (e) => {
    const step = e.target.closest('.dial-step')
    if (step) {
      const idx = Number(step.dataset.idx)
      const delta = Number(step.dataset.delta)
      lockDigits[idx] = (lockDigits[idx] + delta + 10) % 10
      lockCursor = idx
      播音效('tick')
      更新密碼鎖顯示()
      return
    }
    const val = e.target.closest('.dial-val')
    if (val) {
      lockCursor = Number(val.dataset.idx)
      播音效('click')
      更新密碼鎖顯示()
    }
  })

  找('lock-numpad').addEventListener('click', (e) => {
    const pad = e.target.closest('.btn-pad')
    if (!pad) return
    lockDigits[lockCursor] = Number(pad.dataset.num)
    lockCursor = (lockCursor + 1) % 4
    播音效('tick')
    更新密碼鎖顯示()
  })

  找('lock-clear').addEventListener('click', () => {
    lockDigits.fill(0)
    lockCursor = 0
    播音效('click')
    更新密碼鎖顯示()
  })

  找('btn-close-lock').addEventListener('click', () => {
    播音效('click')
    找('lock-modal').hidden = true
  })

  找('lock-unlock').addEventListener('click', () => {
    const code = lockDigits.join('')
    if (code === '0158') {
      r1State.posUnlocked = true
      播音效('unlock')
      找('lock-modal').hidden = true
      找('hs-r1-pos').classList.add('done')
      開啟特寫(
        '🧾 POS 收銀機最後三筆發票紀錄',
        `<div class="paper-note">
          <div class="paper-title">松江三店 · 凌晨 01:55～02:00 交易紀錄</div>
          <p>01:55:12｜茶葉蛋 ×2、美式咖啡｜NT$ 65（林小姐）</p>
          <p class="paper-highlight">01:58:40｜<strong>透明封口袋 ×1｜NT$ 15（無會員・現金）</strong></p>
          <p>02:00:05｜日結交班登出｜小宇</p>
          <p class="paper-sub">奇怪！深夜誰特地買「透明封口袋」？馬上打電話問林小姐並找小宇對質！</p>
        </div>`,
        '📞 撥電話給林小姐、追問小宇 →',
        () => 進第一幕對質故事()
      )
    } else {
      播音效('error')
      設定訊息('lock-feedback', `密碼「${code}」錯誤！請檢查收銀抽屜殘單與紫光照出的交班盤點本。`, 'warn')
    }
  })

  function 進第一幕對質故事() {
    更新進度(1, '第一幕 · 林小姐證詞與小宇坦白')
    播放劇本([
      {
        img: 'counter.jpg', time: '02:16', loc: '松江三店 · 門市電話',
        speaker: '熟客林小姐 · 電話中', roleClass: 'speaker-lin',
        text: '「凌晨兩點前我結帳時，收銀台旁邊確實放著一個藍色營收袋，小宇忙著結帳還沒投進保險箱。」',
        voice: 'v_lin_01', sfx: 'phone', ms: 6200
      },
      {
        img: 'counter.jpg', time: '02:17', loc: '松江三店 · 門市電話',
        speaker: '熟客林小姐', roleClass: 'speaker-lin',
        text: '「對了，有個穿深色背心的物流司機買了封口袋，一直往你們倉庫門瞄！」',
        voice: 'v_lin_02', ms: 5600
      },
      {
        img: 'xiaoyu.jpg', time: '02:19', loc: '松江三店 · 門市入口',
        speaker: '晚班工讀生小宇（臉色發白）', roleClass: 'speaker-xy',
        text: '「店長對不起！我 01:55 先封好袋子簽了名，林小姐趕結帳我就還沒投庫……」',
        voice: 'v_xy_01', ms: 5600
      },
      {
        img: 'xiaoyu.jpg', time: '02:20', loc: '松江三店 · 門市入口',
        speaker: '晚班工讀生小宇', roleClass: 'speaker-xy',
        text: '「01:58 物流司機阿強（738 號）跟我借倉庫紅繩鑰匙搬退貨箱，只有他靠近過收銀台內側！」',
        voice: 'v_xy_03', ms: 6400
      },
      {
        img: 'xiaoyu.jpg', time: '02:21', loc: '松江三店 · 門市入口',
        speaker: '晚班工讀生小宇', roleClass: 'speaker-xy',
        text: '「快調冷藏區監視器備份！阿強現在一定還在雨夜巷口理貨！」',
        voice: 'v_xy_05', ms: 5200
      }
    ], '🔎 進入第二幕密室：調出冷藏區監視器備份 →', () => 啟動第二幕密室())
  }

  // ===== 7. 第二幕｜冷藏區監視器密室（3 熱點連鎖 → 反光尋物） =====
  const r2State = { toolboxChecked: false, shelfChecked: false, cablePlugged: false, cardInserted: false }

  function 啟動第二幕密室() {
    停語音()
    更新進度(2, '第二幕 · 冷藏區監視器密室')
    清空道具欄()
    r2State.toolboxChecked = false
    r2State.shelfChecked = false
    r2State.cablePlugged = false
    r2State.cardInserted = false
    找('r2-status-cable').textContent = '監視器轉接線：未連接'
    找('r2-status-cable').classList.remove('found')
    找('r2-status-card').textContent = '備份記憶卡：未插入'
    找('r2-status-card').classList.remove('found')
    ;['hs-r2-toolbox', 'hs-r2-shelf', 'hs-r2-dvr'].forEach((id) => 找(id).classList.remove('done'))
    設定訊息('r2-feedback', '先翻找櫃檯工具箱與茶水架暗格，把轉接線和備份記憶卡找出來接上主機！')
    切視圖('view-room2')
  }

  找('r2-stage').addEventListener('click', (e) => {
    const hs = e.target.closest('.hotspot')
    if (!hs) return
    const key = hs.dataset.hs

    if (key === 'r2-toolbox') {
      if (!r2State.toolboxChecked) {
        r2State.toolboxChecked = true
        獲得道具('cable')
        hs.classList.add('done')
        設定訊息('r2-feedback', '打開櫃檯工具箱，找到「🔌 監視器轉接線」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r2-feedback', '工具箱裡只剩幾支螺絲起子。')
      }
      return
    }

    if (key === 'r2-shelf') {
      if (!r2State.shelfChecked) {
        r2State.shelfChecked = true
        獲得道具('sdcard')
        hs.classList.add('done')
        設定訊息('r2-feedback', '摸進茶水架暗格，取出「💾 備份記憶卡」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r2-feedback', '茶水架暗格已經空了。')
      }
      return
    }

    if (key === 'r2-dvr') {
      if (!r2State.cablePlugged) {
        if (手持道具Id === 'cable') {
          消耗道具('cable')
          r2State.cablePlugged = true
          播音效('unlock')
          找('r2-status-cable').textContent = '監視器轉接線：✓ 已連接'
          找('r2-status-cable').classList.add('found')
          設定訊息('r2-feedback', '轉接線已接上！現在手持「💾 備份記憶卡」點擊監視器主機讀取畫面。', 'ok')
        } else {
          播音效('error')
          設定訊息('r2-feedback', '監視器主機還沒接上轉接線！請先從工具箱撿起並手持「🔌 監視器轉接線」點擊主機。', 'warn')
        }
        return
      }
      if (!r2State.cardInserted) {
        if (手持道具Id === 'sdcard') {
          消耗道具('sdcard')
          r2State.cardInserted = true
          hs.classList.add('done')
          播音效('ding')
          找('r2-status-card').textContent = '備份記憶卡：✓ 讀取成功'
          找('r2-status-card').classList.add('found')
          啟動反光尋物()
        } else {
          播音效('error')
          設定訊息('r2-feedback', '已接好轉接線，請從茶水架暗格取得並手持「💾 備份記憶卡」插入主機！', 'warn')
        }
      }
    }
  })

  找('btn-r2-hint').addEventListener('click', () => {
    播音效('click')
    if (!r2State.toolboxChecked) 設定訊息('r2-feedback', '💡 提示：先點左下角「櫃檯工具箱」撿取監視器轉接線。', 'hint')
    else if (!r2State.cablePlugged) 設定訊息('r2-feedback', '💡 提示：點底部道具欄「🔌 監視器轉接線」手持，再去點上方「監視器主機」。', 'hint')
    else if (!r2State.shelfChecked) 設定訊息('r2-feedback', '💡 提示：點右下角「茶水架暗格」取出備份記憶卡。', 'hint')
    else 設定訊息('r2-feedback', '💡 提示：點底部「💾 備份記憶卡」手持，再去點「監視器主機」讀取畫面！', 'hint')
  })

  // ===== 第二幕收尾機關｜冷藏櫃玻璃反光尋物 =====
  let refFound = false
  function 啟動反光尋物() {
    停語音()
    更新進度(2, '第二幕 · 冷藏櫃反光尋物')
    refFound = false
    找('ref-ripple').hidden = true
    找('ref-found-ring').hidden = true
    找('ref-reveal').hidden = true
    設定訊息('ref-feedback', '01:59:30 畫面已載入！仔細看左側飲料冷藏櫃玻璃反光，點出偷溜進倉庫的身影！')
    切視圖('view-reflect')
    播語音('v_xy_04', null, 5200)
  }

  找('ref-stage').addEventListener('click', (e) => {
    if (refFound) return
    const rect = 找('ref-stage').getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * 100
    const py = ((e.clientY - rect.top) / rect.height) * 100
    // 熱區：left:18%..46%, top:20%..72%
    if (px >= 18 && px <= 46 && py >= 20 && py <= 72) {
      refFound = true
      播音效('ding')
      找('ref-ripple').hidden = true
      找('ref-found-ring').hidden = false
      找('ref-reveal').hidden = false
      設定訊息('ref-feedback', '✓ 抓包！反光裡正是 738 號物流司機阿強拿著紅繩鑰匙！', 'ok')
    } else {
      播音效('error')
      const rip = 找('ref-ripple')
      rip.style.left = px.toFixed(1) + '%'
      rip.style.top = py.toFixed(1) + '%'
      rip.hidden = false
      設定訊息('ref-feedback', px > 46 ? '這裡沒有異常——往畫面「左邊」玻璃反光處看！' : '差一點點！往左側玻璃門中段（上下中間）點點看！', 'warn')
    }
  })

  找('btn-ref-hint').addEventListener('click', () => {
    播音效('click')
    設定訊息('ref-feedback', '💡 提示：看畫面左半邊（約左起 1/3、上下正中）的飲料櫃玻璃反光處，直接點下去！', 'hint')
  })

  找('btn-ref-next').addEventListener('click', () => {
    播音效('click')
    進第三幕過場故事()
  })

  // ===== 8. 第三幕｜雨夜巷口卸貨區密室（4 熱點連鎖 → 掃描槍＋美工刀拆 C 箱） =====
  const r3State = { bagChecked: false, cartChecked: false, scannerPowered: false, hasCutter: false, cScanned: false }

  function 進第三幕過場故事() {
    更新進度(3, '第三幕 · 巷口攔截阿強')
    播放劇本([
      {
        img: 'truck.jpg', time: '02:24', loc: '雨夜巷口 · 物流貨車卸貨區',
        speaker: '738 號物流司機阿強（冷笑）', roleClass: 'speaker-aq',
        text: '「半夜下雨攔我幹嘛？車上這三箱都是要載回總倉的正常退貨箱，沒證據別耽誤我發車！」',
        voice: 'v_aq_01', ms: 5800
      },
      {
        img: 'truck.jpg', time: '02:25', loc: '雨夜巷口 · 物流貨車卸貨區',
        speaker: '738 號物流司機阿強', roleClass: 'speaker-aq',
        text: '「你要刷條碼就刷啊！喔，你的掃描槍好像沒電了喔？而且封箱膠帶我貼得很緊喔。」',
        voice: 'v_aq_02', ms: 5800
      }
    ], '🔎 進入第三幕密室：巷口卸貨區搜證 →', () => 啟動第三幕密室())
  }

  function 啟動第三幕密室() {
    停語音()
    更新進度(3, '第三幕 · 雨夜巷口密室')
    清空道具欄()
    r3State.bagChecked = false
    r3State.cartChecked = false
    r3State.scannerPowered = false
    r3State.hasCutter = false
    r3State.cScanned = false
    找('r3-status-scanner').textContent = '手持掃描槍：沒電關機'
    找('r3-status-scanner').classList.remove('found')
    找('r3-status-cutter').textContent = '拆箱工具：尚未取得'
    找('r3-status-cutter').classList.remove('found')
    ;['hs-r3-bag', 'hs-r3-cart', 'hs-r3-scanner', 'hs-r3-boxes'].forEach((id) => 找(id).classList.remove('done'))
    設定訊息('r3-feedback', '先在貨車旁找電池裝進掃描槍，並準備美工刀割開假退貨箱！')
    切視圖('view-room3')
  }

  找('r3-stage').addEventListener('click', (e) => {
    const hs = e.target.closest('.hotspot')
    if (!hs) return
    const key = hs.dataset.hs

    if (key === 'r3-bag') {
      if (!r3State.bagChecked) {
        r3State.bagChecked = true
        獲得道具('battery')
        hs.classList.add('done')
        設定訊息('r3-feedback', '打開貨車側欄工具袋，找到「🔋 掃描槍電池」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r3-feedback', '工具袋裡已經空了。')
      }
      return
    }

    if (key === 'r3-cart') {
      if (!r3State.cartChecked) {
        r3State.cartChecked = true
        r3State.hasCutter = true
        獲得道具('cutter')
        hs.classList.add('done')
        找('r3-status-cutter').textContent = '拆箱工具：✓ 已有美工刀'
        找('r3-status-cutter').classList.add('found')
        設定訊息('r3-feedback', '在卸貨推車籃裡撿到「🔪 拆箱美工刀」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r3-feedback', '推車籃裡只剩空捆帶。')
      }
      return
    }

    if (key === 'r3-scanner') {
      if (r3State.scannerPowered) {
        播音效('click')
        設定訊息('r3-feedback', '條碼掃描槍已開機亮綠燈！現在點擊上方「三箱可疑退貨箱」逐箱掃描！', 'ok')
        return
      }
      if (手持道具Id === 'battery') {
        消耗道具('battery')
        r3State.scannerPowered = true
        hs.classList.add('done')
        播音效('ding')
        找('r3-status-scanner').textContent = '手持掃描槍：✓ 已開機 (READY)'
        找('r3-status-scanner').classList.add('found')
        設定訊息('r3-feedback', '嗶！電池裝上，條碼掃描槍開機了！快點上方「三箱可疑退貨箱」抓出假條碼！', 'ok')
      } else {
        播音效('error')
        設定訊息('r3-feedback', '掃描槍電池槽是空的！先點左下角「貨車側欄工具袋」找電池，再點道具欄手持裝入。', 'warn')
      }
      return
    }

    if (key === 'r3-boxes') {
      if (!r3State.scannerPowered) {
        播音效('error')
        設定訊息('r3-feedback', '三箱外觀一模一樣，沒證據阿強不給拆！先幫掃描槍裝上電池再來掃條碼。', 'warn')
        return
      }
      開啟退貨箱掃描彈窗()
    }
  })

  找('btn-r3-hint').addEventListener('click', () => {
    播音效('click')
    if (!r3State.bagChecked) 設定訊息('r3-feedback', '💡 提示：先點左下角「貨車側欄工具袋」撿掃描槍電池。', 'hint')
    else if (!r3State.scannerPowered) 設定訊息('r3-feedback', '💡 提示：點底部「🔋 掃描槍電池」手持，再去點中間「手持條碼掃描槍」。', 'hint')
    else if (!r3State.hasCutter) 設定訊息('r3-feedback', '💡 提示：記得也去右下角「卸貨推車籃」撿「🔪 拆箱美工刀」，待會割開膠帶要用！', 'hint')
    else 設定訊息('r3-feedback', '💡 提示：點上方「三箱可疑退貨箱」刷條碼抓出假退貨單！', 'hint')
  })

  // ===== 退貨箱條碼掃描彈窗 =====
  const 箱子資料 = {
    A: { code: 'RT-2026-0812', alarm: false, meta: '✓ 正常 · 今晚報廢飲料單', note: '系統核對正常：常溫飲料報廢退貨單。' },
    B: { code: 'RT-2026-0815', alarm: false, meta: '✓ 正常 · 過期雜誌退貨單', note: '系統核對正常：過期雜誌下架退貨單。' },
    C: { code: 'ERR-DUP-738!', alarm: true,  meta: '🚨 異常！假條碼（上週已結案）', note: '⚠ 雙響警報！此單號上週已結案，非松江三店今晚建檔！膠帶還有重貼毛邊！' }
  }

  function 更新拆箱按鈕文字() {
    const btn = 找('btn-bx-open-c')
    btn.textContent = r3State.hasCutter ? '🔪 用美工刀割開膠帶、打開 C 箱！' : '拆開 C 箱'
  }

  function 開啟退貨箱掃描彈窗() {
    播音效('click')
    更新拆箱按鈕文字()
    設定訊息('bx-feedback', '依序點擊三箱退貨箱刷條碼核對！')
    找('boxes-modal').hidden = false
  }

  找('btn-close-boxes').addEventListener('click', () => {
    播音效('click')
    找('boxes-modal').hidden = true
  })

  找('bx-list').addEventListener('click', (e) => {
    const btn = e.target.closest('.box-btn')
    if (!btn) return
    const k = btn.dataset.box
    const info = 箱子資料[k]
    const sc = 找('bx-scanner')
    找('bx-target').textContent = `已掃描：箱 ${k}`
    找('bx-code').textContent = info.code
    找('bx-note').textContent = info.note
    找(`box-meta-${k}`).textContent = info.meta
    if (info.alarm) {
      r3State.cScanned = true
      sc.classList.add('alarm')
      找('bx-led').textContent = '🔴 假條碼異常警報'
      播音效('alarm')
      找('btn-bx-open-c').hidden = false
      更新拆箱按鈕文字()
      設定訊息('bx-feedback', '抓到假條碼！底層箱 C 就是藏贓處！', 'ok')
    } else {
      sc.classList.remove('alarm')
      找('bx-led').textContent = '🟢 條碼核對正常'
      播音效('beep')
    }
  })

  找('btn-bx-open-c').addEventListener('click', () => {
    if (!r3State.hasCutter) {
      播音效('error')
      設定訊息('bx-feedback', '箱 C 被兩層厚膠帶死死封住，徒手撕不開！先返回現場去右下角「卸貨推車籃」撿美工刀！', 'warn')
      return
    }
    播音效('ding')
    找('boxes-modal').hidden = true
    進破案高潮故事()
  })

  function 進破案高潮故事() {
    更新進度(3, '第三幕 · 尋回藍色營收袋')
    播放劇本([
      {
        img: 'cashbag.jpg', time: '02:30', loc: '雨夜巷口 · 割開箱 C',
        speaker: '你 · 當眾掀開箱 C（激動抓包）', roleClass: 'speaker-you',
        text: '「割開了！你們看最底層——這就是松江三店編號 B-0419 的藍色營收袋，一萬八千五全都在裡面！阿強，你還有什麼話好說！」',
        voice: 'v_you_cashbag', sfx: 'ding', ms: 9500
      },
      {
        img: 'truck.jpg', time: '02:32', loc: '雨夜巷口 · 阿強癱軟',
        speaker: '738 號物流司機阿強', roleClass: 'speaker-aq',
        text: '「算你狠……我欠了地下錢莊，看小宇還沒投庫才一時起貪念，把錢還你們就是了……」',
        voice: 'v_aq_03', ms: 6200
      },
      {
        img: 'counter.jpg', time: '02:40', loc: '松江三店 · 區督導阿哲趕到',
        speaker: '區督導阿哲', roleClass: 'speaker-sup',
        text: '「漂亮！人贓俱獲，現金一毛沒少。不過小宇提早簽核沒投庫的疏失，這份異常報告你決定怎麼寫？」',
        voice: 'v_sup_04', ms: 6200
      }
    ], '📋 填寫最終異常報告 →', () => {
      停語音()
      切視圖('view-choice')
      播語音('v_sup_05', null, 5200)
    })
  }

  // ===== 9. 雙結局＋PNG 圖卡＋1～3 幕選關器 =====
  let 當前結局 = null
  const 結局資料 = {
    truth: {
      kicker: '真結局 · 案件完美偵破',
      title: '鐵面大夜店長',
      subtitle: '「規矩守住了，人才不會在下次摔得更重。」',
      photo: 'cashbag.jpg',
      epilogue: '你一五一十寫下 01:55 提早簽核與阿強掉包全過程。小宇雖被扣了全勤，卻紅著眼向你道謝：「店長，謝謝你把我拉回來，以後我一定先投庫再簽名。」天亮前，松江三店自動門再次清脆響起。'
    },
    mercy: {
      kicker: '溫情結局 · 深夜裡的人情味',
      title: '護短的深夜店長',
      subtitle: '「給犯錯的年輕人一次機會，但下不為例。」',
      photo: 'xiaoyu.jpg',
      epilogue: '報告上你只寫了外部司機竊盜未遂與現金全數追回，私下罰小宇連續一個月盤點複核。阿哲看了一眼報告，意味深長笑了笑：「你扛得住就好。」這夜的雨，終於停了。'
    }
  }

  function 進結局(type) {
    停語音()
    播音效('ding')
    當前結局 = 結局資料[type]
    try {
      const k = 'tw_midnight_trilogy_v1'
      const d = JSON.parse(localStorage.getItem(k) || '{}')
      d.convenience = true
      localStorage.setItem(k, JSON.stringify(d))
    } catch {}
    更新進度(4, `結案 · ${當前結局.title}`)
    找('end-kicker').textContent = 當前結局.kicker
    找('end-title').textContent = 當前結局.title
    找('end-subtitle').textContent = 當前結局.subtitle
    找('end-photo').src = 當前結局.photo
    找('end-epilogue').textContent = 當前結局.epilogue
    切視圖('view-ending')
  }

  找('btn-end-truth').addEventListener('click', () => 進結局('truth'))
  找('btn-end-mercy').addEventListener('click', () => 進結局('mercy'))
  找('btn-restart-all').addEventListener('click', () => { 播音效('click'); 進第一幕開場故事() })

  找('btn-download-card').addEventListener('click', () => {
    if (!當前結局) return
    播音效('click')
    const c = document.createElement('canvas')
    c.width = 1080; c.height = 1350
    const ctx = c.getContext('2d')
    const g = ctx.createLinearGradient(0, 0, 0, 1350)
    g.addColorStop(0, '#0a161c'); g.addColorStop(1, '#04090d')
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1350)
    ctx.strokeStyle = '#f5c451'; ctx.lineWidth = 6; ctx.strokeRect(44, 44, 992, 1262)
    ctx.fillStyle = '#7ee8d2'; ctx.font = 'bold 30px "Microsoft JhengHei",sans-serif'
    ctx.fillText('台灣深夜職場懸疑三部曲・第二案密室通關', 90, 140)
    ctx.fillStyle = '#fff5e0'; ctx.font = 'bold 62px "Microsoft JhengHei",sans-serif'
    ctx.fillText('午夜超商失蹤案', 90, 235)
    ctx.fillStyle = '#f5c451'; ctx.font = 'bold 38px "Microsoft JhengHei",sans-serif'
    ctx.fillText(當前結局.kicker, 90, 340)
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 76px "Microsoft JhengHei",sans-serif'
    ctx.fillText(當前結局.title, 90, 470)
    ctx.fillStyle = '#cbd5e1'; ctx.font = '32px "Microsoft JhengHei",sans-serif'
    ctx.fillText(當前結局.subtitle, 90, 560)
    ctx.fillStyle = '#7ee8d2'; ctx.font = 'bold 28px "Microsoft JhengHei",sans-serif'
    ctx.fillText('散席・午夜・末班車｜道具連鎖密室逃脫版 v2', 90, 1240)
    const a = document.createElement('a')
    a.download = `結案稱號卡_午夜超商_${當前結局.title}.png`
    a.href = c.toDataURL('image/png')
    a.click()
  })

  // ===== 選關器與頂部控制 =====
  const 幕次清單 = [
    { num: 1, title: '第一幕｜大夜櫃檯密室', desc: '咖啡杯墊鑰匙 → 驗鈔紫光 → POS 密碼鎖', go: () => 啟動第一幕密室() },
    { num: 2, title: '第二幕｜冷藏區監視器密室', desc: '轉接線＋記憶卡接主機 → 玻璃反光尋物', go: () => 啟動第二幕密室() },
    { num: 3, title: '第三幕｜雨夜巷口卸貨區', desc: '裝電池掃假條碼 → 美工刀拆箱抓真兇', go: () => 啟動第三幕密室() }
  ]

  function 渲染選關按鈕(容器Id) {
    const box = 找(容器Id)
    box.innerHTML = ''
    幕次清單.forEach((ch) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'chapter-btn'
      btn.innerHTML = `<strong>${ch.title}</strong><span>${ch.desc}</span>`
      btn.addEventListener('click', () => {
        播音效('click')
        找('chapter-modal').hidden = true
        ch.go()
      })
      box.appendChild(btn)
    })
  }
  渲染選關按鈕('modal-chapter-grid')
  渲染選關按鈕('ending-chapter-grid')

  找('btn-start').addEventListener('click', () => { 啟音(); 播音效('click'); 進第一幕開場故事() })
  找('btn-chapters').addEventListener('click', () => { 播音效('click'); 找('chapter-modal').hidden = false })
  找('btn-cover-chapters').addEventListener('click', () => { 啟音(); 播音效('click'); 找('chapter-modal').hidden = false })
  找('btn-close-chapters').addEventListener('click', () => { 播音效('click'); 找('chapter-modal').hidden = true })
  找('btn-mute').addEventListener('click', () => {
    靜音 = !靜音
    找('btn-mute').textContent = 靜音 ? '🔇 靜音' : '🔊 有聲'
    if (靜音) {
      try { 語音機.pause() } catch {}
      語音燈.hidden = true
    }
  })

  更新進度(0, '序章 · 松江三店大夜班')
  切視圖('view-cover')
}
