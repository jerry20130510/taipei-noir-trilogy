// 《最後一班捷運：末班車的遺失公事包》v3 — 專屬捷運機關重製版
// 4 大完全獨立不重複機關：板南線路線推演 → 四色訊號線接線 → 鏡頭旋鈕調焦 → 三層同心圓盤符號鎖
// 嚴守 PWA v0.3.4 語音硬規範：單一常駐 Audio、無 currentTime=0、無 .load()、onended+演出序號+上一句回看
document.addEventListener('DOMContentLoaded', 啟動末班車v3)

function 啟動末班車v3() {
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
      g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
      osc.connect(g); g.connect(音境.destination); osc.start(t); osc.stop(t + 0.055)
    } else if (類型 === 'wire' || 類型 === 'ding' || 類型 === 'unlock') {
      const notes = 類型 === 'wire' ? [660, 880] : [523, 659, 784]
      notes.forEach((f, i) => {
        const osc = 音境.createOscillator(), g = 音境.createGain()
        osc.type = 'sine'; osc.frequency.setValueAtTime(f, t + i * 0.08)
        g.gain.setValueAtTime(0.09, t + i * 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.22)
        osc.connect(g); g.connect(音境.destination); osc.start(t + i * 0.08); osc.stop(t + i * 0.08 + 0.24)
      })
    } else if (類型 === 'error') {
      [360, 260].forEach((f, i) => {
        const osc = 音境.createOscillator(), g = 音境.createGain()
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(f, t + i * 0.11)
        g.gain.setValueAtTime(0.08, t + i * 0.11); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.1)
        osc.connect(g); g.connect(音境.destination); osc.start(t + i * 0.11); osc.stop(t + i * 0.11 + 0.12)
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

  function 播語音(檔名, 完成回呼 = null, 預設毫秒 = 4200) {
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
      if (完成回呼 && 自動順播) 劇情計時 = setTimeout(安全觸發, 預設毫秒)
      return
    }
    try { 語音機.pause() } catch {}
    語音機.src = 檔名 + '.mp3?v=18'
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
      p.then(() => { if (本次序號 === 演出序號) 語音燈.hidden = false }).catch(() => {
        if (本次序號 !== 演出序號) return
        語音燈.hidden = true
        if (完成回呼 && 自動順播) {
          clearTimeout(劇情計時)
          劇情計時 = setTimeout(安全觸發, 預設毫秒)
        }
      })
    }
  }

  // ===== 2. 視圖與進度 =====
  const 所有視圖 = ['view-cover', 'view-story', 'view-p1', 'view-p2a', 'view-p2b', 'view-p3', 'view-choice', 'view-ending']
  function 切視圖(id) {
    所有視圖.forEach((v) => { 找(v).hidden = (v !== id) })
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
  function 設定訊息(id, 文字, 樣式 = '') {
    const el = 找(id)
    el.textContent = 文字
    el.classList.remove('ok', 'warn', 'hint')
    if (樣式) el.classList.add(樣式)
  }

  // ===== 3. 故事播放器（含上一句回看＋動態閱讀秒數） =====
  let 當前劇本 = [], 當前句索引 = 0, 劇本結尾字 = '繼續 →', 劇本完成動作 = null
  function 播放劇本(腳本, 結尾字, 完成動作) {
    停語音()
    當前劇本 = 腳本; 當前句索引 = 0; 劇本結尾字 = 結尾字; 劇本完成動作 = 完成動作
    切視圖('view-story')
    演出目前這句()
  }
  function 演出目前這句() {
    const 幕 = 當前劇本[當前句索引]
    if (!幕) { 停語音(); if (劇本完成動作) 劇本完成動作(); return }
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
    找('btn-story-prev').hidden = (當前句索引 === 0)
    找('btn-story-next').textContent = 是末句 ? 劇本結尾字 : '下一句 →'
    if (幕.sfx) 播音效(幕.sfx)
    const 閱讀毫秒 = Math.max(幕.ms || 4600, 3800 + (幕.text || '').length * 190)
    播語音(幕.voice || '', () => {
      if (!是末句) { 當前句索引 += 1; 演出目前這句() }
    }, 閱讀毫秒)
  }
  找('btn-story-prev').addEventListener('click', () => {
    播音效('click')
    if (當前句索引 > 0) { 當前句索引 -= 1; 演出目前這句() }
  })
  找('btn-story-next').addEventListener('click', () => {
    播音效('click')
    if (當前句索引 < 當前劇本.length - 1) { 當前句索引 += 1; 演出目前這句() }
    else { 停語音(); if (劇本完成動作) 劇本完成動作() }
  })
  找('btn-auto-toggle').addEventListener('click', () => {
    自動順播 = !自動順播
    找('btn-auto-toggle').textContent = `自動順播：${自動順播 ? '開' : '關'}`
    找('btn-auto-toggle').setAttribute('aria-pressed', String(自動順播))
    播音效('click')
  })

  // ===== 4. 第一幕｜🗺️ 板南線互動路線圖推演 =====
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
        text: '「詢問處收到嗎？第三節車廂清車撿到的 M-1108 公事包千萬別隨便給人，有兩個乘客同時跑來認領！」',
        voice: 'v_wu_01', ms: 7200
      },
      {
        img: 'booth_confront.jpg', time: '00:36', loc: '詢問處窗口外',
        speaker: '林副理 · 深灰西裝乘客', roleClass: 'speaker-lin',
        text: '「站務員，M-1108 公事包是我的！我剛從國父紀念館站上車，在忠孝復興下車講電話忘了拿！」',
        voice: 'v_lin_01', ms: 7800
      },
      {
        img: 'booth_confront.jpg', time: '00:37', loc: '詢問處窗口外',
        speaker: '陳小姐 · 卡其風衣乘客', roleClass: 'speaker-ch',
        text: '「不要給他！那是我從市政府站帶去總部的標案文件！剛才靠窗打個瞌睡，醒來公事包就不見了！」',
        voice: 'v_ch_01', ms: 7400
      }
    ], '🗺️ 打開板南線路線圖・戳破謊言 →', () => 啟動機關1路線圖())
  }

  function 啟動機關1路線圖() {
    停語音()
    更新進度(1, '第一幕 · 板南線路線圖推演')
    document.querySelectorAll('#mrt-track .mrt-node').forEach((n) => n.classList.remove('selected', 'wrong'))
    找('p1-step2').hidden = true
    設定訊息('p1-feedback', '步驟 1：對照兩人口供與 00:18 閘門實測，點選「林副理實際刷卡尾隨進站的車站」！')
    切視圖('view-p1')
  }

  找('mrt-track').addEventListener('click', (e) => {
    const node = e.target.closest('.mrt-node')
    if (!node) return
    const st = node.dataset.station
    document.querySelectorAll('#mrt-track .mrt-node').forEach((n) => n.classList.remove('selected', 'wrong'))
    if (st === 'cityhall') {
      node.classList.add('selected')
      播音效('ding')
      設定訊息('p1-feedback', '✓ 鎖定正確！00:18 兩人同時在「市政府站 BL18」2 號閘門進站，林副理說從國父紀念館上車完全是假話！', 'ok')
      找('p1-step2').hidden = false
    } else {
      node.classList.add('wrong')
      播音效('error')
      設定訊息('p1-feedback', '再看一次閘門實測：兩人悠遊卡 00:18 都在同一座起點車站刷進閘門，是哪一站？', 'warn')
    }
  })

  找('btn-p1-hint').addEventListener('click', () => {
    播音效('click')
    設定訊息('p1-feedback', '💡 提示：陳小姐說從「市政府站」上車，而閘門紀錄兩人 00:18 在同一站刷卡——點最上方「BL18 市政府站」！', 'hint')
  })

  找('btn-p1-accuse-ch').addEventListener('click', () => {
    播音效('error')
    設定訊息('p1-feedback', '不對喔！陳小姐本來就說自己從市政府站上車，與閘門紀錄吻合；說謊的是自稱國父紀念館上車的人！', 'warn')
  })

  找('btn-p1-accuse-lin').addEventListener('click', () => {
    播音效('unlock')
    進第一幕戳破故事()
  })

  function 進第一幕戳破故事() {
    更新進度(1, '第一幕 · 戳破林副理謊言')
    播放劇本([
      {
        img: 'booth_confront.jpg', time: '00:40', loc: '詢問處窗口外',
        speaker: '林副理（神色慌張）', roleClass: 'speaker-lin',
        text: '「我只是加班太累記錯上車站名！就算從市政府站上車，也不能證明公事包不是我的！」',
        voice: 'v_lin_02', ms: 6200
      },
      {
        img: 'booth_confront.jpg', time: '00:41', loc: '詢問處窗口外',
        speaker: '陳小姐', roleClass: 'speaker-ch',
        text: '「他竟然跟我同秒進站尾隨上車！拜託調出第 3 節車廂的月台監控，一定拍到他動手腳！」',
        voice: 'v_ch_02', ms: 6000
      }
    ], '🔌 進入第二幕：修復監控機櫃四色訊號線 →', () => 啟動機關2A接線())
  }

  // ===== 5. 第二幕機關 A｜🔌 四色訊號線配對 =====
  const 顏色碼 = { red: '#ef4444', blue: '#38bdf8', yellow: '#facc15', green: '#34d399' }
  let 選中線色 = null
  const 已接線 = new Set()

  function 重繪接線SVG() {
    const svg = 找('wire-svg')
    const board = 找('wire-board').getBoundingClientRect()
    if (!board.width || !board.height) return
    svg.setAttribute('viewBox', `0 0 ${board.width} ${board.height}`)
    svg.innerHTML = ''
    已接線.forEach((color) => {
      const p = document.querySelector(`#wire-left .wire-plug[data-color="${color}"]`)
      const s = document.querySelector(`#wire-right .wire-socket[data-target="${color}"]`)
      if (!p || !s) return
      const pr = p.getBoundingClientRect()
      const sr = s.getBoundingClientRect()
      const x1 = pr.right - board.left
      const y1 = pr.top + pr.height / 2 - board.top
      const x2 = sr.left - board.left
      const y2 = sr.top + sr.height / 2 - board.top
      const cx = (x1 + x2) / 2
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.setAttribute('d', `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`)
      path.setAttribute('stroke', 顏色碼[color])
      path.setAttribute('stroke-width', '5')
      path.setAttribute('fill', 'none')
      path.setAttribute('stroke-linecap', 'round')
      svg.appendChild(path)
    })
  }

  function 啟動機關2A接線() {
    停語音()
    更新進度(2, '第二幕 · 監控機櫃四色接線')
    選中線色 = null
    已接線.clear()
    document.querySelectorAll('.wire-plug, .wire-socket').forEach((el) => el.classList.remove('active', 'connected'))
    找('wire-svg').innerHTML = ''
    設定訊息('p2a-feedback', '已接通 0 / 4 條訊號線。依上方腳位表，先點左側色線，再點右側對應插孔！')
    切視圖('view-p2a')
  }

  找('wire-left').addEventListener('click', (e) => {
    const btn = e.target.closest('.wire-plug')
    if (!btn) return
    const c = btn.dataset.color
    if (已接線.has(c)) return
    選中線色 = c
    document.querySelectorAll('.wire-plug').forEach((el) => el.classList.toggle('active', el.dataset.color === c))
    播音效('click')
    設定訊息('p2a-feedback', `已拿住「${btn.textContent.trim()}」，請點擊右側對應插孔！`)
  })

  找('wire-right').addEventListener('click', (e) => {
    const sock = e.target.closest('.wire-socket')
    if (!sock) return
    const t = sock.dataset.target
    if (已接線.has(t)) return
    if (!選中線色) {
      播音效('error')
      設定訊息('p2a-feedback', '請先點擊左側一條還沒接好的色線！', 'warn')
      return
    }
    if (選中線色 === t) {
      已接線.add(t)
      document.querySelector(`.wire-plug[data-color="${t}"]`).classList.remove('active')
      document.querySelector(`.wire-plug[data-color="${t}"]`).classList.add('connected')
      sock.classList.add('connected')
      選中線色 = null
      播音效('wire')
      重繪接線SVG()
      if (已接線.size === 4) {
        播音效('ding')
        設定訊息('p2a-feedback', '✓ 4 條訊號線全數接通！第 3 節車廂監控畫面恢復連線！', 'ok')
        setTimeout(() => 啟動機關2B調焦(), 650)
      } else {
        設定訊息('p2a-feedback', `✓ 接通成功！目前進度 ${已接線.size} / 4 條。`, 'ok')
      }
    } else {
      播音效('error')
      設定訊息('p2a-feedback', '接錯插孔囉！對照上方腳位表（紅→PWR、藍→CAM-3、黃→SYNC、綠→REC）再試一次。', 'warn')
    }
  })

  找('btn-p2a-hint').addEventListener('click', () => {
    播音效('click')
    設定訊息('p2a-feedback', '💡 提示：紅線→PWR 電源、藍線→CAM-3 影像、黃線→SYNC 時碼、綠線→REC 儲存，一條一條點對就好！', 'hint')
  })

  // ===== 6. 第二幕機關 B｜🎛️ 鏡頭旋鈕調焦 =====
  const TARGET_FOCUS = 72
  let focusVal = 15
  let focusSolved = false

  function 更新調焦畫面() {
    const diff = Math.abs(focusVal - TARGET_FOCUS)
    const blurPx = Math.max(0, (diff - 3) * 0.24)
    找('focus-img').style.filter = `blur(${blurPx.toFixed(1)}px) brightness(${diff <= 4 ? 1.08 : 0.88})`
    找('focus-range').value = String(focusVal)
    if (diff <= 4) {
      找('focus-val-chip').textContent = `焦距：${focusVal} mm（✓ 精準對焦）`
      找('focus-status-chip').textContent = '清晰鎖定'
      if (!focusSolved) {
        focusSolved = true
        播音效('ding')
        找('p2b-reveal').hidden = false
        設定訊息('p2b-feedback', '✓ 焦距鎖定清晰！夜間車窗倒影清清楚楚拍到林副理踢走公事包！', 'ok')
      }
    } else {
      const hintDir = focusVal < TARGET_FOCUS ? '焦距太近，往右（＋）調' : '調過頭了，往左（－）退回'
      找('focus-val-chip').textContent = `焦距：${focusVal} mm`
      找('focus-status-chip').textContent = diff <= 16 ? '快清楚了' : '失焦模糊'
      設定訊息('p2b-feedback', `畫面還模糊：${hintDir}！`)
    }
  }

  function 啟動機關2B調焦() {
    停語音()
    更新進度(2, '第二幕 · 車窗倒影鏡頭調焦')
    focusVal = 15
    focusSolved = false
    找('p2b-reveal').hidden = true
    切視圖('view-p2b')
    更新調焦畫面()
  }

  function 調整焦距(delta) {
    focusVal = Math.max(0, Math.min(100, focusVal + delta))
    播音效('tick')
    更新調焦畫面()
  }
  找('focus-range').addEventListener('input', (e) => { focusVal = Number(e.target.value); 更新調焦畫面() })
  找('focus-m15').addEventListener('click', () => 調整焦距(-15))
  找('focus-m5').addEventListener('click', () => 調整焦距(-5))
  找('focus-p5').addEventListener('click', () => 調整焦距(5))
  找('focus-p15').addEventListener('click', () => 調整焦距(15))
  找('btn-p2b-hint').addEventListener('click', () => {
    播音效('click')
    設定訊息('p2b-feedback', '💡 提示：把焦距一路往右調到「70～74 mm」附近，車窗倒影就會瞬間變清晰！', 'hint')
  })
  找('btn-p2b-next').addEventListener('click', () => { 播音效('click'); 進第三幕過場故事() })

  // ===== 7. 第三幕｜⭕ 三層同心圓盤符號鎖 =====
  const 圓盤選項 = [
    ['🚌 公車', '🚇 捷運', '🚕 計程車', '🚲 單車'],
    ['🔑 鑰匙', '💼 空包', '📄 標案', '📱 手機'],
    ['1️⃣ 一車', '2️⃣ 二車', '3️⃣ 三車', '4️⃣ 四車']
  ]
  const 圓盤正解 = [1, 2, 2] // 🚇 捷運, 📄 標案, 3️⃣ 三車
  const 圓盤狀態 = [0, 0, 0]

  function 進第三幕過場故事() {
    更新進度(3, '第三幕 · 站長趕到當面開箱')
    播放劇本([
      {
        img: 'booth_confront.jpg', time: '00:46', loc: '忠孝復興站 · 詢問處',
        speaker: '林副理（臉色鐵青）', roleClass: 'speaker-lin',
        text: '「這倒影這麼暗你們怎麼能咬定是我！除非你們打開公事包驗裡面的文件！」',
        voice: 'v_lin_03', ms: 6000
      },
      {
        img: 'booth_confront.jpg', time: '00:47', loc: '忠孝復興站 · 詢問處',
        speaker: '陳小姐', roleClass: 'speaker-ch',
        text: '「裡面有我們公司蓋好大小章的標案正本！老闆把鎖設成三層符號圓盤，我馬上告訴你口訣！」',
        voice: 'v_ch_03', ms: 6200
      },
      {
        img: 'chief_wu.jpg', time: '00:48', loc: '忠孝復興站 · 公事包檢驗台',
        speaker: '站長老吳', roleClass: 'speaker-wu',
        text: '「好，我來作證！立刻把這三層符號圓盤轉對位置，當場開箱驗明物主！」',
        voice: 'v_wu_03', ms: 5800
      }
    ], '⭕ 進入第三幕：旋轉三層同心圓盤開箱 →', () => 啟動機關3圓盤鎖())
  }

  function 更新圓盤畫面() {
    for (let i = 0; i < 3; i++) {
      找(`ring-val-${i}`).textContent = 圓盤選項[i][圓盤狀態[i]]
      const row = document.querySelector(`.ring-row[data-ring="${i}"]`)
      if (row) row.classList.toggle('matched', 圓盤狀態[i] === 圓盤正解[i])
    }
  }

  function 啟動機關3圓盤鎖() {
    停語音()
    更新進度(3, '第三幕 · 三層同心圓盤符號鎖')
    圓盤狀態[0] = 0; 圓盤狀態[1] = 0; 圓盤狀態[2] = 0
    更新圓盤畫面()
    設定訊息('p3-feedback', '依陳小姐口訣旋轉三層符號圓盤，對齊金色指針後按下開箱！')
    切視圖('view-p3')
  }

  document.querySelectorAll('.ring-turn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const r = Number(btn.dataset.ring)
      const dir = Number(btn.dataset.dir)
      const len = 圓盤選項[r].length
      圓盤狀態[r] = (圓盤狀態[r] + dir + len) % len
      播音效('tick')
      更新圓盤畫面()
    })
  })

  找('btn-p3-hint').addEventListener('click', () => {
    播音效('click')
    設定訊息('p3-feedback', '💡 提示：外圈轉到「🚇 捷運」、中圈轉到「📄 標案」、內圈轉到「3️⃣ 三車」，再按金色按鈕開箱！', 'hint')
  })

  找('btn-p3-unlock').addEventListener('click', () => {
    if (圓盤狀態[0] === 圓盤正解[0] && 圓盤狀態[1] === 圓盤正解[1] && 圓盤狀態[2] === 圓盤正解[2]) {
      播音效('unlock')
      進開箱破案故事()
    } else {
      播音效('error')
      設定訊息('p3-feedback', '圓盤符號還沒全部對齊！請核對「外圈 🚇 捷運、中圈 📄 標案、內圈 3️⃣ 三車」。', 'warn')
    }
  })

  function 進開箱破案故事() {
    更新進度(3, '第三幕 · 開箱驗證物主')
    播放劇本([
      {
        img: 'briefcase_lock.jpg', time: '00:51', loc: '忠孝復興站 · 檢驗台',
        speaker: '你 · 咔嗒彈開公事包（當場揭穿）', roleClass: 'speaker-you',
        text: '「打開了！站長你看——裡面整齊疊著陳小姐公司的投標正本跟工作證！林副理，人贓俱獲，你剛才說的每一句都是謊言！」',
        voice: 'v_you_briefcase', sfx: 'ding', ms: 12000
      },
      {
        img: 'chief_wu.jpg', time: '00:53', loc: '忠孝復興站 · 站務詢問處',
        speaker: '站長老吳', roleClass: 'speaker-wu',
        text: '「幹得好！證據確鑿，商業竊密跑不掉了。今晚這件案子，你覺得要怎麼處置最妥當？」',
        voice: 'v_wu_04', ms: 5800
      }
    ], '⚖️ 做出最終站務處置 →', () => { 停語音(); 切視圖('view-choice') })
  }

  // ===== 8. 雙結局＋PNG 圖卡＋1～3 幕選關器 =====
  let 當前結局 = null
  const 結局資料 = {
    truth: {
      kicker: '真結局 · 案件完美偵破',
      title: '末班車正義守門人',
      subtitle: '「每一趟末班車的最後一件遺失物，都值得被認真對待。」',
      photo: 'chief_wu.jpg',
      epilogue: '你立刻通報捷運警察到場，將板南線路線紀錄與清晰車窗倒影完整移交。陳小姐深深鞠躬道謝，保住了整間公司的關鍵標案。老吳拍拍你的肩：「這班大夜，守得漂亮。」'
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
    停語音(); 播音效('ding')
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
    ctx.fillText('台灣深夜職場懸疑三部曲・第三案專屬機關通關', 90, 140)
    ctx.fillStyle = '#fff5e0'; ctx.font = 'bold 62px "Microsoft JhengHei",sans-serif'
    ctx.fillText('最後一班捷運', 90, 235)
    ctx.fillStyle = '#f5c451'; ctx.font = 'bold 38px "Microsoft JhengHei",sans-serif'
    ctx.fillText(當前結局.kicker, 90, 340)
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 76px "Microsoft JhengHei",sans-serif'
    ctx.fillText(當前結局.title, 90, 470)
    ctx.fillStyle = '#cbd5e1'; ctx.font = '32px "Microsoft JhengHei",sans-serif'
    ctx.fillText(當前結局.subtitle, 90, 560)
    ctx.fillStyle = '#70d8ff'; ctx.font = 'bold 28px "Microsoft JhengHei",sans-serif'
    ctx.fillText('散席・午夜・末班車｜專屬捷運機關版 v3', 90, 1240)
    const a = document.createElement('a')
    a.download = `結案稱號卡_最後一班捷運_${當前結局.title}.png`
    a.href = c.toDataURL('image/png'); a.click()
  })

  const 幕次清單 = [
    { num: 1, title: '第一幕｜🗺️ 板南線路線圖推演', desc: '對照 00:18 閘門紀錄戳破說謊者', go: () => 啟動機關1路線圖() },
    { num: 2, title: '第二幕｜🔌 四色接線 × 🎛️ 鏡頭調焦', desc: '修復監控斷線並調清夜間車窗倒影', go: () => 啟動機關2A接線() },
    { num: 3, title: '第三幕｜⭕ 三層同心圓盤符號鎖', desc: '旋轉內外三層圓盤對齊指針開箱', go: () => 啟動機關3圓盤鎖() }
  ]
  function 渲染選關(id) {
    const box = 找(id); box.innerHTML = ''
    幕次清單.forEach((ch) => {
      const btn = document.createElement('button')
      btn.type = 'button'; btn.className = 'chapter-btn'
      btn.innerHTML = `<strong>${ch.title}</strong><span>${ch.desc}</span>`
      btn.addEventListener('click', () => { 播音效('click'); 找('chapter-modal').hidden = true; ch.go() })
      box.appendChild(btn)
    })
  }
  渲染選關('modal-chapter-grid')
  渲染選關('ending-chapter-grid')

  找('btn-start').addEventListener('click', () => { 啟音(); 播音效('click'); 進第一幕開場故事() })
  找('btn-chapters').addEventListener('click', () => { 播音效('click'); 找('chapter-modal').hidden = false })
  找('btn-cover-chapters').addEventListener('click', () => { 啟音(); 播音效('click'); 找('chapter-modal').hidden = false })
  找('btn-close-chapters').addEventListener('click', () => { 播音效('click'); 找('chapter-modal').hidden = true })
  找('btn-mute').addEventListener('click', () => {
    靜音 = !靜音
    找('btn-mute').textContent = 靜音 ? '🔇 靜音' : '🔊 有聲'
    if (靜音) { try { 語音機.pause() } catch {}; 語音燈.hidden = true }
  })

  更新進度(0, '序章 · 準備大夜值班')
  切視圖('view-cover')
}
