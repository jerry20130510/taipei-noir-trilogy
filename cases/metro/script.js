// 《最後一班捷運：末班車的遺失公事包》v2 — 道具連鎖密室逃脫版
// 嚴守手機 PWA v0.3.2 語音與 UI 硬規範：單一常駐 Audio、無 currentTime=0、無 .load()、onended+演出序號防護
document.addEventListener('DOMContentLoaded', 啟動末班車v2)

function 啟動末班車v2() {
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
      osc.frequency.setValueAtTime(類型 === 'tick' ? 780 : 560, t)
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
    } else if (類型 === 'card') {
      const osc = 音境.createOscillator(), g = 音境.createGain()
      osc.type = 'sine'; osc.frequency.setValueAtTime(1960, t)
      g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12)
      osc.connect(g); g.connect(音境.destination)
      osc.start(t); osc.stop(t + 0.13)
    } else if (類型 === 'error' || 類型 === 'alarm') {
      [420, 300, 420].forEach((f, i) => {
        const osc = 音境.createOscillator(), g = 音境.createGain()
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(f, t + i * 0.12)
        g.gain.setValueAtTime(0.08, t + i * 0.12)
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.11)
        osc.connect(g); g.connect(音境.destination)
        osc.start(t + i * 0.12); osc.stop(t + i * 0.12 + 0.12)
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

  function 播語音(檔名, 完成回呼 = null, 預設毫秒 = 3800) {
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
    lockerKey: { id: 'lockerKey', icon: '🗝️', name: '遺失物櫃鑰匙' },
    authCard:  { id: 'authCard',  icon: '🪪', name: '查詢授權卡' },
    easyCards: { id: 'easyCards', icon: '💳', name: '乘客悠遊卡' },
    cctvCard:  { id: 'cctvCard',  icon: '🔑', name: '監視器權限卡' },
    cable:     { id: 'cable',     icon: '🔌', name: '影像讀取線' },
    torch:     { id: 'torch',     icon: '🔦', name: '強光手電筒' }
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
    設定手持(btn.dataset.itemId)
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
    sp.className = 'speaker-tag ' + (幕.roleClass || 'speaker-pa')
    找('story-counter').textContent = `${當前句索引 + 1} / ${當前劇本.length}`
    找('story-text').textContent = 幕.text
    const 是末句 = (當前句索引 === 當前劇本.length - 1)
    const 上一句鈕 = 找('btn-story-prev')
    if (上一句鈕) 上一句鈕.hidden = (當前句索引 === 0)
    找('btn-story-next').textContent = 是末句 ? 劇本結尾按鈕 : '下一句 →'
    if (幕.sfx) 播音效(幕.sfx)
    const 閱讀毫秒 = Math.max(幕.ms || 4600, 3800 + (幕.text || '').length * 190)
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

  // ===== 6. 第一幕｜站務詢問處密室（4 熱點連鎖 → 悠遊卡比對戳破林副理） =====
  const r1State = { folderChecked: false, lockerOpened: false, authDone: false, cardsChecked: false }

  function 進第一幕開場故事() {
    更新進度(1, '第一幕 · 末班車搶認公事包')
    播放劇本([
      {
        img: 'platform_cctv.jpg', time: '00:32', loc: '板南線 · 忠孝復興站',
        speaker: '台北捷運廣播', roleClass: 'speaker-pa',
        text: '「各位旅客您好，往南港展覽館方向的末班車即將關門，請尚未上車的旅客把握時間。」',
        voice: 'v_pa_01', ms: 6200
      },
      {
        img: 'station.jpg', time: '00:35', loc: '忠孝復興站 · 站務詢問處',
        speaker: '站長老吳 · 對講機', roleClass: 'speaker-wu',
        text: '「詢問處收到嗎？剛才第三節車廂清車撿到的 M-1108 公事包千萬別隨便給人，有兩個乘客同時跑來認領！」',
        voice: 'v_wu_01', ms: 7200
      },
      {
        img: 'booth_confront.jpg', time: '00:36', loc: '詢問處窗口外',
        speaker: '林副理 · 深灰西裝乘客', roleClass: 'speaker-lin',
        text: '「站務員，M-1108 公事包是我的！我剛從國父紀念館站上車，在忠孝復興下車講電話一時忘了拿，馬上還我！」',
        voice: 'v_lin_01', ms: 7800
      },
      {
        img: 'booth_confront.jpg', time: '00:37', loc: '詢問處窗口外',
        speaker: '陳小姐 · 卡其風衣乘客', roleClass: 'speaker-ch',
        text: '「不要給他！那是我從市政府站帶去總部的標案文件！剛才靠窗打個瞌睡，醒來公事包就不見了！」',
        voice: 'v_ch_01', ms: 7400
      }
    ], '🔎 進入第一幕密室：搜查站務詢問處 →', () => 啟動第一幕密室())
  }

  function 啟動第一幕密室() {
    停語音()
    更新進度(1, '第一幕 · 站務詢問處密室')
    清空道具欄()
    r1State.folderChecked = false
    r1State.lockerOpened = false
    r1State.authDone = false
    r1State.cardsChecked = false
    找('r1-status-auth').textContent = '查詢授權卡：未刷卡'
    找('r1-status-auth').classList.remove('found')
    找('r1-status-cards').textContent = '乘客悠遊卡：未比對'
    找('r1-status-cards').classList.remove('found')
    ;['hs-r1-folder', 'hs-r1-locker', 'hs-r1-reader', 'hs-r1-board'].forEach((id) => 找(id).classList.remove('done'))
    設定訊息('r1-feedback', '先在詢問處找鑰匙打開遺失物櫃，取出兩人的悠遊卡與站務授權卡刷機核對！')
    切視圖('view-room1')
  }

  找('r1-stage').addEventListener('click', (e) => {
    const hs = e.target.closest('.hotspot')
    if (!hs) return
    const key = hs.dataset.hs

    if (key === 'r1-folder') {
      if (!r1State.folderChecked) {
        r1State.folderChecked = true
        獲得道具('lockerKey')
        hs.classList.add('done')
        設定訊息('r1-feedback', '翻開桌邊失物登記夾，撿到「🗝️ 遺失物櫃鑰匙」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r1-feedback', '登記夾裡寫著：M-1108 拾獲於第 3 節車廂左側座位底下。')
      }
      return
    }

    if (key === 'r1-locker') {
      if (r1State.lockerOpened) {
        播音效('click')
        設定訊息('r1-feedback', '遺失物櫃已打開，悠遊卡與授權卡都已取出了。')
        return
      }
      if (手持道具Id === 'lockerKey') {
        消耗道具('lockerKey')
        r1State.lockerOpened = true
        hs.classList.add('done')
        播音效('unlock')
        獲得道具('authCard')
        獲得道具('easyCards')
        設定訊息('r1-feedback', '咔嗒！打開遺失物櫃，拿到「🪪 查詢授權卡」與「💳 乘客悠遊卡」！快去刷悠遊卡查詢機！', 'ok')
      } else {
        播音效('error')
        設定訊息('r1-feedback', '遺失物櫃上鎖中！先點右下角「失物登記夾」找鑰匙，再點道具欄手持開鎖。', 'warn')
      }
      return
    }

    if (key === 'r1-board') {
      播音效('click')
      開啟特寫(
        '📋 末班車清車通報板',
        `<div class="paper-note">
          <div class="paper-title">板南線 · 忠孝復興站清車紀錄</div>
          <p>遺失物編號：<strong>M-1108（附 3 位數密碼鎖）</strong></p>
          <p>拾獲車廂：<strong>第 3 節車廂</strong>・對面左側空座位底下</p>
          <p class="paper-sub">提示：若兩人說法矛盾，請先刷「查詢授權卡」解鎖查詢機，再刷兩張乘客悠遊卡比對進站紀錄。</p>
        </div>`
      )
      return
    }

    if (key === 'r1-reader') {
      if (!r1State.authDone) {
        if (手持道具Id === 'authCard') {
          消耗道具('authCard')
          r1State.authDone = true
          播音效('card')
          找('r1-status-auth').textContent = '查詢授權卡：✓ 已解鎖'
          找('r1-status-auth').classList.add('found')
          設定訊息('r1-feedback', '嗶！查詢機已解鎖！現在手持「💳 乘客悠遊卡」刷卡比對兩人進站紀錄！', 'ok')
        } else {
          播音效('error')
          設定訊息('r1-feedback', '查詢機需要站務權限！請先打開遺失物櫃，手持「🪪 查詢授權卡」刷機解鎖。', 'warn')
        }
        return
      }
      if (!r1State.cardsChecked) {
        if (手持道具Id === 'easyCards') {
          消耗道具('easyCards')
          r1State.cardsChecked = true
          hs.classList.add('done')
          播音效('ding')
          找('r1-status-cards').textContent = '乘客悠遊卡：✓ 比對完成'
          找('r1-status-cards').classList.add('found')
          找('card-modal').hidden = false
        } else {
          播音效('error')
          設定訊息('r1-feedback', '請點底部道具欄的「💳 乘客悠遊卡」手持裝備，再點悠遊卡查詢機刷卡！', 'warn')
        }
      } else {
        找('card-modal').hidden = false
      }
    }
  })

  找('btn-r1-hint').addEventListener('click', () => {
    播音效('click')
    if (!r1State.folderChecked) 設定訊息('r1-feedback', '💡 提示：先點右下角「失物登記夾」找遺失物櫃鑰匙。', 'hint')
    else if (!r1State.lockerOpened) 設定訊息('r1-feedback', '💡 提示：點底部「🗝️ 遺失物櫃鑰匙」手持，再去點左下角「上鎖遺失物櫃」。', 'hint')
    else if (!r1State.authDone) 設定訊息('r1-feedback', '💡 提示：點底部「🪪 查詢授權卡」手持，再去點中間「悠遊卡查詢機」。', 'hint')
    else 設定訊息('r1-feedback', '💡 提示：點底部「💳 乘客悠遊卡」手持，再點「悠遊卡查詢機」查看比對表！', 'hint')
  })

  找('btn-close-card').addEventListener('click', () => { 播音效('click'); 找('card-modal').hidden = true })
  找('btn-card-confront').addEventListener('click', () => {
    播音效('click')
    找('card-modal').hidden = true
    進第一幕戳破故事()
  })

  function 進第一幕戳破故事() {
    更新進度(1, '第一幕 · 戳破林副理謊言')
    播放劇本([
      {
        img: 'booth_confront.jpg', time: '00:40', loc: '詢問處窗口外',
        speaker: '林副理（神色慌張）', roleClass: 'speaker-lin',
        text: '「我、我只是加班太累記錯上車站名！就算從市政府站上車，也不能證明公事包不是我的！」',
        voice: 'v_lin_02', ms: 6200
      },
      {
        img: 'booth_confront.jpg', time: '00:41', loc: '詢問處窗口外',
        speaker: '陳小姐', roleClass: 'speaker-ch',
        text: '「他竟然跟我同秒進站尾隨上車！拜託調出第 3 節車廂的月台監控，一定拍到他動手腳！」',
        voice: 'v_ch_02', ms: 6000
      }
    ], '🔎 進入第二幕密室：月台監控控制室 →', () => 啟動第二幕密室())
  }

  // ===== 7. 第二幕｜月台監視器倒影密室（3 熱點連鎖 → 車窗倒影尋物） =====
  const r2State = { drawerChecked: false, basketChecked: false, cablePlugged: false, cardAuthed: false }

  function 啟動第二幕密室() {
    停語音()
    更新進度(2, '第二幕 · 月台監控控制室')
    清空道具欄()
    r2State.drawerChecked = false
    r2State.basketChecked = false
    r2State.cablePlugged = false
    r2State.cardAuthed = false
    找('r2-status-cable').textContent = '影像讀取線：未連接'
    找('r2-status-cable').classList.remove('found')
    找('r2-status-card').textContent = '監視器權限卡：未授權'
    找('r2-status-card').classList.remove('found')
    ;['hs-r2-drawer', 'hs-r2-basket', 'hs-r2-host'].forEach((id) => 找(id).classList.remove('done'))
    設定訊息('r2-feedback', '快翻找控制檯抽屜與機櫃側邊籃，接上影像讀取線並刷權限卡調出監控畫面！')
    切視圖('view-room2')
  }

  找('r2-stage').addEventListener('click', (e) => {
    const hs = e.target.closest('.hotspot')
    if (!hs) return
    const key = hs.dataset.hs

    if (key === 'r2-drawer') {
      if (!r2State.drawerChecked) {
        r2State.drawerChecked = true
        獲得道具('cctvCard')
        hs.classList.add('done')
        設定訊息('r2-feedback', '拉開控制檯抽屜，拿到「🔑 監視器權限卡」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r2-feedback', '控制檯抽屜已經空了。')
      }
      return
    }

    if (key === 'r2-basket') {
      if (!r2State.basketChecked) {
        r2State.basketChecked = true
        獲得道具('cable')
        hs.classList.add('done')
        設定訊息('r2-feedback', '在機櫃側邊籃裡找到「🔌 影像讀取線」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r2-feedback', '機櫃側邊籃裡只剩空白光碟。')
      }
      return
    }

    if (key === 'r2-host') {
      if (!r2State.cablePlugged) {
        if (手持道具Id === 'cable') {
          消耗道具('cable')
          r2State.cablePlugged = true
          播音效('unlock')
          找('r2-status-cable').textContent = '影像讀取線：✓ 已連接'
          找('r2-status-cable').classList.add('found')
          設定訊息('r2-feedback', '影像讀取線接好了！現在手持「🔑 監視器權限卡」點擊主機開啟監控！', 'ok')
        } else {
          播音效('error')
          設定訊息('r2-feedback', '主機沒接讀取線！請先從機櫃側邊籃撿起並手持「🔌 影像讀取線」點擊主機。', 'warn')
        }
        return
      }
      if (!r2State.cardAuthed) {
        if (手持道具Id === 'cctvCard') {
          消耗道具('cctvCard')
          r2State.cardAuthed = true
          hs.classList.add('done')
          播音效('ding')
          找('r2-status-card').textContent = '監視器權限卡：✓ 已授權'
          找('r2-status-card').classList.add('found')
          啟動倒影尋物()
        } else {
          播音效('error')
          設定訊息('r2-feedback', '請從控制檯抽屜取得並手持「🔑 監視器權限卡」點擊監控主機！', 'warn')
        }
      }
    }
  })

  找('btn-r2-hint').addEventListener('click', () => {
    播音效('click')
    if (!r2State.basketChecked) 設定訊息('r2-feedback', '💡 提示：先點右下角「機櫃側邊籃」撿影像讀取線。', 'hint')
    else if (!r2State.cablePlugged) 設定訊息('r2-feedback', '💡 提示：點底部「🔌 影像讀取線」手持，再去點上方「月台監控主機」。', 'hint')
    else if (!r2State.drawerChecked) 設定訊息('r2-feedback', '💡 提示：點左下角「控制檯抽屜」拿監視器權限卡。', 'hint')
    else 設定訊息('r2-feedback', '💡 提示：點底部「🔑 監視器權限卡」手持，再點「月台監控主機」！', 'hint')
  })

  // ===== 第二幕收尾機關｜車窗倒影尋物 =====
  let refFound = false
  function 啟動倒影尋物() {
    停語音()
    更新進度(2, '第二幕 · 車窗倒影尋物')
    refFound = false
    找('ref-ripple').hidden = true
    找('ref-found-ring').hidden = true
    找('ref-reveal').hidden = true
    設定訊息('ref-feedback', '00:26 車廂監控已調出！點出夜間車窗倒影裡偷把公事包踢到對面座位底下的身影！')
    切視圖('view-reflect')
  }

  找('ref-stage').addEventListener('click', (e) => {
    if (refFound) return
    const rect = 找('ref-stage').getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * 100
    const py = ((e.clientY - rect.top) / rect.height) * 100
    // 熱區：left:24%..56%, top:24%..72%
    if (px >= 24 && px <= 56 && py >= 24 && py <= 72) {
      refFound = true
      播音效('ding')
      找('ref-ripple').hidden = true
      找('ref-found-ring').hidden = false
      找('ref-reveal').hidden = false
      設定訊息('ref-feedback', '✓ 抓包！車窗倒影清清楚楚拍到林副理趁機踢走公事包！', 'ok')
    } else {
      播音效('error')
      const rip = 找('ref-ripple')
      rip.style.left = px.toFixed(1) + '%'
      rip.style.top = py.toFixed(1) + '%'
      rip.hidden = false
      設定訊息('ref-feedback', px < 24 ? '再往右邊一點，看車窗正中偏左的倒影！' : '再往左邊一點，看車窗中段反光裡的男子身影！', 'warn')
    }
  })

  找('btn-ref-hint').addEventListener('click', () => {
    播音效('click')
    設定訊息('ref-feedback', '💡 提示：直接點擊畫面中段偏左（左起 25%～55%、上下居中）的車窗玻璃倒影！', 'hint')
  })

  找('btn-ref-next').addEventListener('click', () => {
    播音效('click')
    進第三幕過場故事()
  })

  // ===== 8. 第三幕｜公事包三位數密碼鎖密室（4 熱點連鎖 → 密碼 308） =====
  const r3State = { receiptChecked: false, bagChecked: false, handleLit: false, unlocked: false }

  function 進第三幕過場故事() {
    更新進度(3, '第三幕 · 站長趕到當面開箱')
    播放劇本([
      {
        img: 'booth_confront.jpg', time: '00:46', loc: '忠孝復興站 · 詢問處',
        speaker: '林副理（臉色鐵青）', roleClass: 'speaker-lin',
        text: '「這……這倒影這麼暗你們怎麼能咬定是我！除非你們打開公事包驗裡面的文件！」',
        voice: 'v_lin_03', ms: 6000
      },
      {
        img: 'booth_confront.jpg', time: '00:47', loc: '忠孝復興站 · 詢問處',
        speaker: '陳小姐', roleClass: 'speaker-ch',
        text: '「裡面有我們公司蓋好大小章的標案正本！密碼是我老闆設的，跟清車車廂編號還有提把刻字有關！」',
        voice: 'v_ch_03', ms: 6200
      },
      {
        img: 'chief_wu.jpg', time: '00:48', loc: '忠孝復興站 · 公事包檢驗台',
        speaker: '站長老吳', roleClass: 'speaker-wu',
        text: '「好，我來作證！立刻在檢驗台湊齊這只公事包的三位數密碼，當場開箱驗明物主！」',
        voice: 'v_wu_03', ms: 5800
      }
    ], '🔎 進入第三幕密室：解開公事包三位數密碼鎖 →', () => 啟動第三幕密室())
  }

  function 啟動第三幕密室() {
    停語音()
    更新進度(3, '第三幕 · 公事包檢驗台密室')
    清空道具欄()
    r3State.receiptChecked = false
    r3State.bagChecked = false
    r3State.handleLit = false
    r3State.unlocked = false
    找('r3-note-first').textContent = '簽收單第 1 碼：尚未檢視'
    找('r3-note-first').classList.remove('found')
    找('r3-note-last').textContent = '提把暗處刻字：尚未照射'
    找('r3-note-last').classList.remove('found')
    ;['hs-r3-receipt', 'hs-r3-bag', 'hs-r3-handle', 'hs-r3-lock'].forEach((id) => 找(id).classList.remove('done'))
    設定訊息('r3-feedback', '公事包鎖著 3 位數密碼鎖！先看簽收單與翻找手電筒照亮金屬提把暗處刻字！')
    切視圖('view-room3')
  }

  找('r3-stage').addEventListener('click', (e) => {
    const hs = e.target.closest('.hotspot')
    if (!hs) return
    const key = hs.dataset.hs

    if (key === 'r3-receipt') {
      r3State.receiptChecked = true
      hs.classList.add('done')
      播音效('click')
      找('r3-note-first').textContent = '簽收單第 1 碼：3'
      找('r3-note-first').classList.add('found')
      開啟特寫(
        '📄 陳小姐的標案簽收單',
        `<div class="paper-note">
          <div class="paper-title">總部標案領取簽收備忘</div>
          <p>公事包三位數密碼組成規則：</p>
          <p class="paper-highlight">第 1 碼（清車車廂編號）：<strong>3</strong></p>
          <p class="paper-sub">第 2～3 碼：標案尾碼刻在公事包「金屬提把側邊」暗處，需用強光手電筒才看得清。</p>
        </div>`
      )
      設定訊息('r3-feedback', '簽收單揭曉第 1 碼是「3」！快去站務工具袋找手電筒照亮金屬提把側邊！', 'ok')
      return
    }

    if (key === 'r3-bag') {
      if (!r3State.bagChecked) {
        r3State.bagChecked = true
        獲得道具('torch')
        hs.classList.add('done')
        設定訊息('r3-feedback', '翻開桌角站務工具袋，撿到「🔦 強光手電筒」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r3-feedback', '工具袋裡已經沒有其他東西了。')
      }
      return
    }

    if (key === 'r3-handle') {
      if (r3State.handleLit) {
        播音效('click')
        開啟特寫(
          '🔦 公事包金屬提把側邊（強光照射）',
          `<div class="paper-note uv-note">
            <div class="paper-title">強光斜照金屬刻字顯影</div>
            <p class="paper-highlight uv-glow">標案尾碼（後兩碼）：<strong>08</strong></p>
            <p class="paper-sub">把第 1 碼與後兩碼湊成 3 位數，點上方「三位數密碼鎖」開箱！</p>
          </div>`
        )
        return
      }
      if (手持道具Id === 'torch') {
        消耗道具('torch')
        r3State.handleLit = true
        hs.classList.add('done')
        播音效('ding')
        const ov = 找('r3-beam-overlay')
        ov.hidden = false
        setTimeout(() => { ov.hidden = true }, 900)
        找('r3-note-last').textContent = '提把刻字：後兩碼 08'
        找('r3-note-last').classList.add('found')
        設定訊息('r3-feedback', '強光照出提把暗處刻字「後兩碼：08」！快點上方「三位數密碼鎖」開箱！', 'ok')
        開啟特寫(
          '🔦 公事包金屬提把側邊（強光照射）',
          `<div class="paper-note uv-note">
            <div class="paper-title">強光斜照金屬刻字顯影</div>
            <p class="paper-highlight uv-glow">標案尾碼（後兩碼）：<strong>08</strong></p>
            <p class="paper-sub">快把簽收單第 1 碼與提把後兩碼湊成 3 位數，解開公事包密碼鎖！</p>
          </div>`
        )
      } else {
        播音效('error')
        設定訊息('r3-feedback', '提把側邊太暗看不清微雕數字！先去右下角「站務工具袋」撿起並手持「🔦 強光手電筒」。', 'warn')
      }
      return
    }

    if (key === 'r3-lock') {
      開啟三位數密碼鎖()
    }
  })

  找('btn-r3-hint').addEventListener('click', () => {
    播音效('click')
    if (!r3State.receiptChecked) 設定訊息('r3-feedback', '💡 提示：先點左下角「標案簽收單」查看第 1 碼線索。', 'hint')
    else if (!r3State.bagChecked) 設定訊息('r3-feedback', '💡 提示：點右下角「站務工具袋」撿取強光手電筒。', 'hint')
    else if (!r3State.handleLit) 設定訊息('r3-feedback', '💡 提示：點底部「🔦 強光手電筒」手持，再去照中間「金屬提把側邊」。', 'hint')
    else 設定訊息('r3-feedback', '💡 提示：把第 1 碼與提把後兩碼湊成 3 位數，點上方「三位數密碼鎖」輸入開箱！', 'hint')
  })

  // ===== 3 格密碼鎖（面板絕不提示答案） =====
  const lockDigits = [0, 0, 0]
  let lockCursor = 0

  function 建立三位數轉輪() {
    const row = 找('lock-dials')
    row.innerHTML = ''
    for (let i = 0; i < 3; i++) {
      const box = document.createElement('div')
      box.className = 'dial-col'
      box.innerHTML = `
        <button type="button" class="dial-step" data-idx="${i}" data-delta="1" aria-label="第 ${i + 1} 碼加 1">▲</button>
        <button type="button" class="dial-val${i === 0 ? ' active' : ''}" id="dial-val-${i}" data-idx="${i}">0</button>
        <button type="button" class="dial-step" data-idx="${i}" data-delta="-1" aria-label="第 ${i + 1} 碼減 1">▼</button>`
      row.appendChild(box)
    }
  }
  建立三位數轉輪()

  function 更新密碼鎖顯示() {
    for (let i = 0; i < 3; i++) {
      const el = 找(`dial-val-${i}`)
      el.textContent = String(lockDigits[i])
      el.classList.toggle('active', i === lockCursor)
    }
  }

  function 開啟三位數密碼鎖() {
    播音效('click')
    lockDigits.fill(0)
    lockCursor = 0
    更新密碼鎖顯示()
    設定訊息('lock-feedback', '請輸入由現場線索湊出的 3 位數密碼。')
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
    lockCursor = (lockCursor + 1) % 3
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
    if (code === '308') {
      r3State.unlocked = true
      播音效('unlock')
      找('lock-modal').hidden = true
      找('hs-r3-lock').classList.add('done')
      進開箱破案故事()
    } else {
      播音效('error')
      設定訊息('lock-feedback', `密碼「${code}」錯誤！請重新核對標案簽收單與手電筒照出的提把刻字。`, 'warn')
    }
  })

  function 進開箱破案故事() {
    更新進度(3, '第三幕 · 開箱驗證物主')
    播放劇本([
      {
        img: 'briefcase_lock.jpg', time: '00:51', loc: '忠孝復興站 · 檢驗台',
        speaker: '你 · 咔嗒彈開公事包（當場揭穿）', roleClass: 'speaker-you',
        text: '「打開了！站長你看——裡面整齊疊著陳小姐公司的投標正本跟工作證！林副理，人贓俱獲，你剛才說的每一句都是謊言！」',
        voice: 'v_you_briefcase', sfx: 'ding', ms: 9200
      },
      {
        img: 'chief_wu.jpg', time: '00:53', loc: '忠孝復興站 · 站務詢問處',
        speaker: '站長老吳', roleClass: 'speaker-wu',
        text: '「幹得好！證據確鑿，商業竊密跑不掉了。今晚這件案子，你覺得要怎麼處置最妥當？」',
        voice: 'v_wu_04', ms: 5800
      }
    ], '⚖️ 做出最終站務處置 →', () => {
      停語音()
      切視圖('view-choice')
    })
  }

  // ===== 9. 雙結局＋PNG 圖卡＋1～3 幕選關器 =====
  let 當前結局 = null
  const 結局資料 = {
    truth: {
      kicker: '真結局 · 案件完美偵破',
      title: '末班車正義守門人',
      subtitle: '「每一趟末班車的最後一件遺失物，都值得被認真對待。」',
      photo: 'chief_wu.jpg',
      epilogue: '你立刻通報捷運警察到場，將悠遊卡比對表與車窗倒影備份完整移交。陳小姐深深鞠躬道謝，保住了整間公司的關鍵標案。老吳拍拍你的肩：「這班大夜，守得漂亮。」'
    },
    mercy: {
      kicker: '溫情結局 · 沉穩收班',
      title: '穩重的大夜站務員',
      subtitle: '「先保住物主權益，剩下的交給法律與當事人決定。」',
      photo: 'station.jpg',
      epilogue: '你在遺失物領回單上詳細簽註雙方資料與證據封存編號，讓陳小姐先領回正本趕回總部，由法務團隊決定後續提告。末班車進廠，忠孝復興站的鐵門緩緩降下。'
    }
  }

  function 進結局(type) {
    停語音()
    播音效('ding')
    當前結局 = 結局資料[type]
    try {
      const k = 'tw_midnight_trilogy_v1'
      const d = JSON.parse(localStorage.getItem(k) || '{}')
      d.metro = true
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
    g.addColorStop(0, '#0a1320'); g.addColorStop(1, '#04080f')
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1350)
    ctx.strokeStyle = '#f5c451'; ctx.lineWidth = 6; ctx.strokeRect(44, 44, 992, 1262)
    ctx.fillStyle = '#70d8ff'; ctx.font = 'bold 30px "Microsoft JhengHei",sans-serif'
    ctx.fillText('台灣深夜職場懸疑三部曲・第三案密室通關', 90, 140)
    ctx.fillStyle = '#fff5e0'; ctx.font = 'bold 62px "Microsoft JhengHei",sans-serif'
    ctx.fillText('最後一班捷運', 90, 235)
    ctx.fillStyle = '#f5c451'; ctx.font = 'bold 38px "Microsoft JhengHei",sans-serif'
    ctx.fillText(當前結局.kicker, 90, 340)
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 76px "Microsoft JhengHei",sans-serif'
    ctx.fillText(當前結局.title, 90, 470)
    ctx.fillStyle = '#cbd5e1'; ctx.font = '32px "Microsoft JhengHei",sans-serif'
    ctx.fillText(當前結局.subtitle, 90, 560)
    ctx.fillStyle = '#70d8ff'; ctx.font = 'bold 28px "Microsoft JhengHei",sans-serif'
    ctx.fillText('散席・午夜・末班車｜道具連鎖密室逃脫版 v2', 90, 1240)
    const a = document.createElement('a')
    a.download = `結案稱號卡_最後一班捷運_${當前結局.title}.png`
    a.href = c.toDataURL('image/png')
    a.click()
  })

  // ===== 選關器與頂部控制 =====
  const 幕次清單 = [
    { num: 1, title: '第一幕｜站務詢問處密室', desc: '遺失物櫃鑰匙 → 授權卡＋悠遊卡刷機比對', go: () => 啟動第一幕密室() },
    { num: 2, title: '第二幕｜月台監控控制室', desc: '讀取線＋權限卡 → 車窗倒影抓現行犯', go: () => 啟動第二幕密室() },
    { num: 3, title: '第三幕｜公事包密碼鎖密室', desc: '簽收單＋手電筒照提把 → 密碼 308 開箱', go: () => 啟動第三幕密室() }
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

  更新進度(0, '序章 · 準備大夜值班')
  切視圖('view-cover')
}
