// 第十三版｜全三幕統一寫實電影互動完整版（第一幕消失頭獎＋第二幕借卡人＋第三幕時光信箱與終局簽名）
document.addEventListener('DOMContentLoaded', 啟動完整版)

function 啟動完整版() {
  const 找 = id => document.getElementById(id)
  const 框 = 找('panel')
  const 熱點區 = 找('hotspots')
  const 影像 = 找('film')
  const 軸 = 找('seek')
  const 鏡頭組 = {
    room: 找('img-room'),
    laochen: 找('img-laochen'),
    stage_happy: 找('img-stage-happy'),
    stage_empty: 找('img-stage-empty'),
    jialing: 找('img-jialing'),
    drawer: 找('img-drawer'),
    booth: 找('img-booth'),
    reflection: 找('img-reflection'),
    mailbox: 找('img-mailbox'),
    goldbar: 找('img-goldbar')
  }

  // 兩段真實動態監控／錄影素材
  const 走廊圖 = new Image(); 走廊圖.src = 'hallway_cctv.jpg'
  const 反光圖 = new Image(); 反光圖.src = 'stage2_reflection.jpg'
  const 亭圖 = new Image(); 亭圖.src = 'stage2_booth.jpg'

  let 階段 = '封面'
  let 劇情索引 = 0
  let 劇情計時 = null
  let 重看 = false
  let 看過簽記 = false
  let 回看秒 = 5
  let 師父 = false
  let 當眾 = false
  let 澄清 = false
  let 守原則 = true
  let 答覆 = ''
  let 校差 = 0
  let 秒 = 0
  let 放映 = false
  let 影片模式 = 'corridor' // 'corridor' (第一幕後門) 或 'booth' (第二幕錄影亭反光)
  let 上幀時間 = 0

  // ===== 多層環境音＋自動壓低＋擬音＋角色配音引擎 =====
  let 靜音 = false, 音境 = null, 底噪增益 = null, 上次語音 = '', 語音機 = new Audio(), 鐘計時 = 0
  語音機.preload = 'auto'
  function 調底噪(目標) {
    if (底噪增益 && 音境) 底噪增益.gain.setTargetAtTime(靜音 ? 0 : 目標, 音境.currentTime, 0.12)
  }
  語音機.onplay = () => 調底噪(0.013)
  語音機.onpause = () => 調底噪(0.03)

  function 啟音() {
    if (音境) { if (音境.state === 'suspended') 音境.resume(); return }
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    音境 = new AC()
    const 長 = 音境.sampleRate * 2, 緩 = 音境.createBuffer(1, 長, 音境.sampleRate), 資 = 緩.getChannelData(0)
    let 舊 = 0
    for (let i = 0; i < 長; i++) { const 白 = Math.random() * 2 - 1; 舊 = (舊 + 0.035 * 白) / 1.035; 資[i] = 舊 * 2.1 }
    const 源 = 音境.createBufferSource(); 源.buffer = 緩; 源.loop = true
    const 濾 = 音境.createBiquadFilter(); 濾.type = 'lowpass'; 濾.frequency.value = 195
    底噪增益 = 音境.createGain(); 底噪增益.gain.value = 靜音 ? 0 : 0.03
    源.connect(濾); 濾.connect(底噪增益); 底噪增益.connect(音境.destination); 源.start()
  }

  function 播音(型) {
    if (靜音) return
    啟音()
    if (!音境) return
    const t = 音境.currentTime
    if (型 === 'paper' || 型 === 'drawer') {
      const len = 型 === 'drawer' ? 0.36 : 0.17
      const 長 = Math.floor(音境.sampleRate * len), 緩 = 音境.createBuffer(1, 長, 音境.sampleRate), 資 = 緩.getChannelData(0)
      for (let i = 0; i < 長; i++) 資[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / 長)
      const 源 = 音境.createBufferSource(); 源.buffer = 緩
      const 濾 = 音境.createBiquadFilter()
      濾.type = 型 === 'drawer' ? 'lowpass' : 'bandpass'
      濾.frequency.value = 型 === 'drawer' ? 520 : 1750
      const 增 = 音境.createGain(); 增.gain.setValueAtTime(0.15, t); 增.gain.exponentialRampToValueAtTime(0.001, t + len)
      源.connect(濾); 濾.connect(增); 增.connect(音境.destination); 源.start(t)
    } else if (型 === 'radio') {
      const 長 = Math.floor(音境.sampleRate * 0.11), 緩 = 音境.createBuffer(1, 長, 音境.sampleRate), 資 = 緩.getChannelData(0)
      for (let i = 0; i < 長; i++) 資[i] = (Math.random() * 2 - 1) * (1 - i / 長)
      const 噪 = 音境.createBufferSource(); 噪.buffer = 緩
      const 濾 = 音境.createBiquadFilter(); 濾.type = 'bandpass'; 濾.frequency.value = 2300
      const 噪增 = 音境.createGain(); 噪增.gain.setValueAtTime(0.08, t); 噪增.gain.exponentialRampToValueAtTime(0.001, t + 0.11)
      噪.connect(濾); 濾.connect(噪增); 噪增.connect(音境.destination); 噪.start(t)
      ;[1320, 1760].forEach((f, i) => {
        const 振 = 音境.createOscillator(), 增 = 音境.createGain()
        振.type = 'sine'; 振.frequency.setValueAtTime(f, t + 0.05 + i * 0.085)
        增.gain.setValueAtTime(0.06, t + 0.05 + i * 0.085); 增.gain.exponentialRampToValueAtTime(0.001, t + 0.13 + i * 0.085)
        振.connect(增); 增.connect(音境.destination); 振.start(t + 0.05 + i * 0.085); 振.stop(t + 0.14 + i * 0.085)
      })
    } else if (型 === 'click' || 型 === 'tick' || 型 === 'clock_tick') {
      const 振 = 音境.createOscillator(), 增 = 音境.createGain()
      振.type = 'triangle'
      振.frequency.setValueAtTime(型 === 'clock_tick' ? 1480 : 型 === 'tick' ? 540 : 920, t)
      增.gain.setValueAtTime(型 === 'clock_tick' ? 0.013 : 型 === 'tick' ? 0.035 : 0.055, t)
      增.gain.exponentialRampToValueAtTime(0.0008, t + (型 === 'clock_tick' ? 0.018 : 0.04))
      振.connect(增); 增.connect(音境.destination); 振.start(t); 振.stop(t + 0.045)
    } else if (型 === 'align') {
      [523.25, 659.25, 783.99].forEach((f, i) => {
        const 振 = 音境.createOscillator(), 增 = 音境.createGain()
        振.type = 'sine'; 振.frequency.setValueAtTime(f, t + i * 0.07)
        增.gain.setValueAtTime(0.08, t + i * 0.07); 增.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.32)
        振.connect(增); 增.connect(音境.destination); 振.start(t + i * 0.07); 振.stop(t + i * 0.07 + 0.34)
      })
    } else if (型 === 'sting') {
      const 振 = 音境.createOscillator(), 增 = 音境.createGain()
      振.type = 'sawtooth'; 振.frequency.setValueAtTime(96, t); 振.frequency.exponentialRampToValueAtTime(40, t + 1.4)
      const 濾 = 音境.createBiquadFilter(); 濾.type = 'lowpass'; 濾.frequency.setValueAtTime(320, t); 濾.frequency.exponentialRampToValueAtTime(90, t + 1.4)
      增.gain.setValueAtTime(0.15, t); 增.gain.exponentialRampToValueAtTime(0.001, t + 1.5)
      振.connect(濾); 濾.connect(增); 增.connect(音境.destination); 振.start(t); 振.stop(t + 1.55)
    }
  }

  let 演出序號 = 0, 語音播畢回呼 = null, 當前演出狀態 = null
  語音機.onended = () => {
    調底噪(0.03)
    const cb = 語音播畢回呼
    語音播畢回呼 = null
    if (typeof cb === 'function') cb('ended')
  }
  語音機.onerror = () => {
    調底噪(0.03)
    const cb = 語音播畢回呼
    語音播畢回呼 = null
    if (typeof cb === 'function') cb('error')
  }
  function 念(檔, 強制 = false, 播畢回呼 = null) {
    語音播畢回呼 = null
    if (!檔) { try { 語音機.pause() } catch {} 上次語音 = ''; 調底噪(0.03); return false }
    if (!強制 && 上次語音 === 檔) return false
    上次語音 = 檔
    if (靜音) return false
    語音播畢回呼 = 播畢回呼
    try { 語音機.pause() } catch {}
    語音機.src = 檔 + '.mp3'
    const p = 語音機.play()
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        const cb = 語音播畢回呼
        語音播畢回呼 = null
        if (typeof cb === 'function') cb('rejected')
      })
    }
    return true
  }

  找('mute').onclick = () => {
    靜音 = !靜音
    找('mute').textContent = 靜音 ? '🔇 靜音' : '🔊 有聲'
    調底噪(語音機.paused ? 0.03 : 0.013)
    if (靜音) {
      語音播畢回呼 = null
      try { 語音機.pause() } catch {}
      if (當前演出狀態 && (階段 === '交班' || 階段 === '開獎')) {
        const { 序號, 幕秒, 前進 } = 當前演出狀態
        clearTimeout(劇情計時)
        劇情計時 = setTimeout(() => { if (序號 === 演出序號) 前進() }, Math.max(幕秒, 2.5) * 1000)
      }
    }
  }

  function 切鏡頭(名, 推進 = false) {
    Object.entries(鏡頭組).forEach(([k, el]) => {
      if (!el) return
      el.classList.toggle('active', k === 名)
      el.classList.toggle('zoom-in', k === 名 && 推進)
    })
  }

  window.addEventListener('pointermove', e => {
    if (階段 === '封面' || 框.open) return
    const px = ((e.clientX / innerWidth) - 0.5) * -14
    const py = ((e.clientY / innerHeight) - 0.5) * -9
    鏡頭組.room.style.setProperty('--px', px.toFixed(1) + 'px')
    鏡頭組.room.style.setProperty('--py', py.toFixed(1) + 'px')
  })

  function 說(誰, 話) {
    找('caption').hidden = !話
    找('who').textContent = 誰
    找('line').textContent = 話
  }

  const 指引 = {
    探索: ['簿', '老陳要你留好八點的簽記。點桌上的晚班值班簿。', '翻值班簿'],
    預告: ['台', '第八桌有人站起來了。點牆上的宴會廳轉播。', '觀看開獎'],
    來電: ['機', '主委轉過身去。桌上的對講機正在閃紅燈。', '接聽主委'],
    查案: ['錄', '秀琴說送盒的人嫌它輕。點後門監視器查送件人。', '調後門錄影'],
    詢問: ['機', '四十二號正要上車。點對講機請老陳幫你聯絡她。', '聯絡大門'],
    比對: ['簿', '她說盒子很輕。翻值班簿比對空盒重量與磅單。', '查驗收單'],
    校時: ['錄', '老陳留了試音紀錄。點監視器主機核對兩台時鐘。', '核對時鐘'],
    回報: ['機', '老陳在等你的回報。哪句話有證據，能簽進值班簿？', '回報老陳'],
    第二幕: ['簿', '老陳攔住了你。繼續調查第二層抽屜的借卡單。', '繼續第二幕'],
    終局: ['機', '完整三幕已破案。可重溫結局或重新選擇分支。', '重看結局']
  }
  const 任務 = () => 指引[階段]?.[1] || '開獎前一分鐘，老陳正在交班。'
  const 現在看 = () => 指引[階段]?.[0] || '台'

  function 更新熱點() {
    const 顯示 = !['封面', '交班', '開獎', '接聽'].includes(階段)
    熱點區.hidden = !顯示
    const 目 = 現在看()
    熱點區.querySelectorAll('.hotspot').forEach(btn => {
      const obj = btn.dataset.obj
      btn.classList.toggle('target', obj === 目 && 階段 !== '來電')
      btn.classList.toggle('ringing', obj === '機' && 階段 === '來電')
    })
  }

  function 改段(下段) {
    clearTimeout(劇情計時)
    階段 = 下段
    const 演出中 = ['交班', '開獎'].includes(階段)
    找('skip').hidden = !演出中
    找('next-line').hidden = !演出中
    找('foot').hidden = ['封面', '交班', '開獎', '接聽'].includes(階段)
    if (指引[階段]) {
      找('hint').textContent = 任務()
      找('act').textContent = 指引[階段][2]
      找('act').hidden = false
    }
    更新熱點()
  }

  function 前進(段, 時間, 地點) {
    切鏡頭('room')
    改段(段)
    說('', '')
    if (時間) 找('time').textContent = 時間
    if (地點) 找('loc').textContent = 地點
  }

  function 對話(來源, 標題, 內容, 選項) {
    for (const id of ['video', 'sync', 'receipt']) 找(id).hidden = true
    框.classList.remove('wide', 'call', 'still', 'statement')
    if (/主委|老陳|許佳玲|林佑安|周柏翰|保全頻道|大門|玻璃展示櫃反光|第三幕|第八場/.test(來源) && !/筆跡|主卡|監視器/.test(來源)) {
      框.classList.add('call')
    }
    找('source').textContent = 來源
    找('title').textContent = 標題
    找('detail').textContent = 內容
    找('actions').replaceChildren(...選項.map(([文字, 動作]) => {
      const 鍵 = document.createElement('button')
      鍵.type = 'button'
      鍵.textContent = 文字
      鍵.onclick = () => { 念(''); 框.close(); 動作?.() }
      return 鍵
    }))
    框.showModal()
    框.scrollTop = 0
  }

  // ===== 第一幕：開場交班與開獎（圖文情緒 100% 同步，零提早暴雷） =====
  const 交班腳本 = [
    { 鏡: 'laochen', 誰: '老陳　／　帶你入行的師父', 話: '欸，筆要掉了。', 秒: 2.3, 音: 'v_laochen_01' },
    { 鏡: 'room',    誰: '你　／　拿起「寫給明年的我」', 話: '陳先生，您有一封來自去年的信。內容是空的。', 秒: 6.4, 音: 'v_you_01' },
    { 鏡: 'laochen', 誰: '老陳', 話: '我月底就退休了。明年誰拿給我？', 秒: 3.4, 音: 'v_laochen_02' },
    { 鏡: 'room',    誰: '你', 話: '我拿去給你啊。', 秒: 1.8, 音: 'v_you_02' },
    { 鏡: 'room',    誰: '老陳　／　指著螢幕', 話: '投信那個是場控周柏翰。他還問我，退休要不要去幫他搬音響。', 秒: 5.5, 音: 'v_laochen_03' },
    { 鏡: 'room',    誰: '大門　／　無線電', 話: '陳大哥，兩台遊覽車卡住了！', 秒: 3.6, 音: 'v_gate_01', 效: 'radio' },
    { 鏡: 'laochen', 誰: '老陳', 話: '等一下主委來拿單，一定會問你八點金條在不在。', 秒: 4.1, 音: 'v_laochen_04' },
    { 鏡: 'laochen', 誰: '你', 話: '我看他把盒子放上去，六百二十八克。裡面我沒看到。', 秒: 6.3, 音: 'v_you_03' },
    { 鏡: 'laochen', 誰: '老陳　／　點著值班簿', 話: '對。你看見什麼，就簽什麼。', 秒: 3.0, 音: 'v_laochen_05' },
    { 鏡: 'room',    誰: '老陳　／　推門離開', 話: '我去大門顧車。幫我看著台上，頭獎快開了。', 秒: 4.3, 音: 'v_laochen_06' }
  ]

  // 開獎演出：先秀「未開盒喜慶舞台 (stage_happy)」，掀開空盒那一秒才切「空盒震驚 (stage_empty)」！
  const 開獎腳本 = [
    { 鏡: 'stage_happy', 誰: '主持人　／　松月廳舞台', 話: '恭喜第八桌！秀琴姐，兩隻手喔，這個很重！', 秒: 6.0, 音: 'v_host_02' },
    { 鏡: 'stage_happy', 誰: '秀琴　／　第八桌', 話: '幫我錄直的。我媽要看。', 秒: 3.6, 音: 'v_xiuqin_01' },
    { 鏡: 'stage_empty', 誰: '現場　／　紅盒掀開', 話: '（絲絨內襯空無一物。主委拇指僵住，台下安靜了一秒。）', 秒: 3.2, 推: true, 效: 'sting' },
    { 鏡: 'stage_empty', 誰: '主委　／　壓下盒蓋轉向場控', 話: '柏翰，先放影片。', 秒: 2.4, 推: true, 音: 'v_chair_01' }
  ]

  function 播劇本(清單, 完成動作) {
    clearTimeout(劇情計時)
    const 本句 = ++演出序號
    if (劇情索引 >= 清單.length) { 當前演出狀態 = null; 完成動作(); return }
    const 幕 = 清單[劇情索引]
    切鏡頭(幕.鏡, !!幕.推)
    說(幕.誰, 幕.話)
    if (幕.效) 播音(幕.效)
    const 前進下一句 = () => {
      if (本句 !== 演出序號) return
      clearTimeout(劇情計時)
      當前演出狀態 = null
      劇情索引++
      播劇本(清單, 完成動作)
    }
    當前演出狀態 = { 序號: 本句, 幕秒: 幕.秒, 前進: 前進下一句, 清單, 完成動作 }
    if (幕.音 && !靜音) {
      念(幕.音, true, (狀態) => {
        if (本句 !== 演出序號) return
        clearTimeout(劇情計時)
        const 等毫秒 = 狀態 === 'ended' ? 450 : Math.max(幕.秒, 2.5) * 1000
        劇情計時 = setTimeout(前進下一句, 等毫秒)
      })
      劇情計時 = setTimeout(前進下一句, Math.max(幕.秒 + 15, 25) * 1000)
    } else {
      念('')
      劇情計時 = setTimeout(前進下一句, 幕.秒 * 1000)
    }
  }

  function 結束交班() { 演出序號++; 當前演出狀態 = null; clearTimeout(劇情計時); 念(''); 切鏡頭('room'); 改段('探索'); 說('', '') }
  function 獎() {
    改段('開獎')
    if (!重看) 找('time').textContent = '20:28'
    找('loc').textContent = '主舞台直播'
    劇情索引 = 0
    播劇本(開獎腳本, 結束開獎)
  }
  function 結束開獎() {
    演出序號++; 當前演出狀態 = null; clearTimeout(劇情計時); 念(''); 切鏡頭('room')
    找('loc').textContent = '保全室'
    改段(重看 || '來電'); 重看 = false
    if (階段 === '來電') { 播音('radio'); 說('主委　／　對講機呼叫中', '保全室？聽得到嗎？'); 念('v_chair_02', true) }
    else 說('', '')
  }

  // ===== 雙用途動態錄影回放引擎（第一幕後門 42 號 ＋ 第二幕錄影亭玻璃反光） =====
  const 可辨走廊 = () => 秒 >= 3.75 && 秒 <= 6.4
  const 可辨反光 = () => 秒 >= 5.2 && 秒 <= 6.8 // 對應 20:09:12
  function 走廊時間() { return '20:13:0' + Math.floor(回看秒 + 1) }

  function 顯影() {
    const ctx = 影像.getContext('2d')
    const W = 影像.width, H = 影像.height
    ctx.fillStyle = '#071215'; ctx.fillRect(0, 0, W, H)

    if (影片模式 === 'corridor') {
      if (走廊圖.complete && 走廊圖.naturalWidth > 0) {
        const 特寫 = !放映 && 可辨走廊()
        const 進度 = (秒 - 4.8) / 4.8
        ctx.save()
        if (特寫) {
          ctx.translate(W / 2, H / 2); ctx.scale(1.95, 1.95); ctx.translate(-W * 0.455, -H * 0.46)
        } else {
          ctx.translate(W / 2 - 進度 * 64, H / 2 + (放映 ? Math.sin(秒 * 10) * 2 : 0)); ctx.scale(1.16, 1.16); ctx.translate(-W / 2, -H / 2)
        }
        ctx.drawImage(走廊圖, 0, 0, W, H)
        ctx.restore()
        if (!特寫 && (秒 < 2.2 || 秒 > 7.1)) { ctx.fillStyle = 'rgba(4,12,15,.44)'; ctx.fillRect(0, 0, W, H) }
      }
      找('stamp').textContent = '20:13:' + String(Math.floor(秒 + 1)).padStart(2, '0')
    } else {
      // 第二幕：林佑安錄影亭主卡（20:08:50 ~ 20:09:30），停在 20:09:12 彎腰瞬間露出左側玻璃反光
      const 是反光幀 = 秒 >= 4.8
      const 圖 = 是反光幀 ? 反光圖 : 亭圖
      if (圖.complete && 圖.naturalWidth > 0) {
        const 放大反光 = !放映 && 可辨反光()
        ctx.save()
        if (放大反光) {
          ctx.translate(W / 2, H / 2); ctx.scale(1.85, 1.85); ctx.translate(-W * 0.30, -H * 0.48)
        }
        ctx.drawImage(圖, 0, 0, W, H)
        ctx.restore()
      }
      const 總秒 = Math.floor(8 * 3600 + 8 * 60 + 50 + 秒 * 4) // 20:08:50 ~ 20:09:22
      const mm = String(Math.floor((總秒 % 3600) / 60)).padStart(2, '0')
      const ss = String(總秒 % 60).padStart(2, '0')
      找('stamp').textContent = `20:${mm}:${ss}`
    }
    軸.value = 秒
    找('toggle').textContent = 放映 ? '暫停' : '播放'
  }

  function 錄影(回秤 = false, 回簽 = false) {
    影片模式 = 'corridor'
    const 查 = 階段 === '查案'
    對話('監視器　02　／　後台出口', '誰抱著紅盒？', '拖動時間軸，自己找到能辨識胸牌的畫面並停格。', [
      [查 ? '確認這張畫面，報給老陳' : 回秤 ? '接著校時' : 回簽 ? '回到待簽紀錄' : '返回保全室',查 ? 辨認 : 回秤 ? 校準 : 回簽 ? 判斷 : null],
      ...(查 ? [['先回房間']] : [])
    ])
    找('video').hidden = false; 框.classList.add('wide')
    秒 = 查 ? 0 : 回看秒; 放映 =查; 顯影(); 提示錄影()
  }

  function 提示錄影() {
    const 文 = 找('detail')
    if (影片模式 === 'corridor') {
      if (放映) 文.textContent = '觀察走過後門的人。可點畫面暫停，或手動拖動時間軸找清楚的一格。'
      else if (可辨走廊()) 文.textContent = '已停格拉近。若確認看清胸牌號碼，按下方按鈕報給老陳。'
      else 文.textContent = 秒 < 3.75 ? '還沒走到鏡頭前。試著往右拖動時間軸。' : '已經走遠了。試著往左拖回剛出門的區段。'
    } else {
      if (放映) 文.textContent = '對照門禁「20:09:12 由內開門」，留意林佑安彎腰時左側玻璃展示櫃的反光。'
      else if (可辨反光()) 文.textContent = '20:09:12！左側玻璃反光清楚照出獎品間門口走出的人。'
      else 文.textContent = '這個時間點他的身體擋住了玻璃反光，拖到門禁紀錄「20:09:12」附近看看。'
    }
  }

  軸.oninput = () => { 秒 = Number(軸.value); 放映 = false; 播音('tick'); 顯影(); 提示錄影() }
  找('toggle').onclick = () => { if (秒 >= 8) 秒 = 0; 放映 = !放映; 播音('click'); 顯影(); 提示錄影() }
  影像.onclick = () => {
    if (框.classList.contains('still')) return
    if (影片模式 === 'corridor' && !放映 && 可辨走廊() && 階段 === '查案') { 念(''); 框.close(); 辨認(); return }
    if (影片模式 === 'booth' && !放映 && 可辨反光()) { 念(''); 框.close(); 發現周柏翰(); return }
    找('toggle').click()
  }

  function 辨認() {
    if (!可辨走廊()) { const 原秒 = 秒; 錄影(); 秒 = 原秒; 放映 = false; 顯影(); 提示錄影(); return }
    回看秒 = 秒; 前進('詢問', '20:30'); 問佳玲()
  }

  // ===== 第一幕主線對話 =====
  const 紙條 = '19:58　金條 428 克　＋　空盒 200 克\n編號末四碼　0716\n20:00　含盒 628 克　　　核對人　你'
  const 磅單 = '20:12:20　　628 → 200 克\n20:16:40　　200 → 0 克'

  function 接電話(答過 = false) {
    播音('radio'); 切鏡頭('stage_empty')
    if (!看過簽記) {
      看過簽記 = true; 念('v_chair_04', true)
      對話('主委　／　通話中', '「你八點簽名時有開盒嗎？」', '你低頭翻到那一頁。主委把闔著的紅盒放上展示台，你隔著螢幕看見秤的數字，沒有看見裡面。', [['「沒開。我只看過重量。」', () => 接電話(true)]])
      找('receipt').hidden = false; 找('receipt').textContent = 紙條; return
    }
    念('v_chair_03', true)
    對話('主委　／　擴音已開', '「我手上這盒是空的。」', (答過 ? '「好，我知道你沒開。」' : '「你八點簽名的時候，有打開看嗎？」你說沒有。') + '\n\n話筒裡有人催他快點。\n\n「董事長就在旁邊。你就跟我說，八點金條還在，對吧？」', [
      ['請老陳當著大家的面作證', () => 答話(true)],
      ['自己回答「我只能保證秤上是 628 克」', () => 答話(false)]
    ])
  }

  function 答話(求助) {
    師父 = 求助
    切鏡頭(師父 ? 'laochen' : 'stage_empty')
    念(師父 ? 'v_laochen_07' : 'v_chair_05', true)
    對話(師父 ? '老陳　／　大門' : '主委　／　關掉擴音', 師父 ? '「要問，先問我。」' : '「是我沒讓他開。」',
      (師父 ? '「規矩我教的。那張單只記重量。」\n倒車警示燈還在閃，那頭沒人再催你。' : '主委轉向董事長，替你把話說完。') +
      '\n\n秀琴湊近話筒。\n「剛剛送來的妹妹呢？她說這個很輕，叫我一隻手拿就好。」\n\n場控周柏翰說她剛報完工時，正要去搭車。', [
        ['調出後門錄影', () => { 前進('查案', '20:29'); 錄影() }],
        ['先回房間自己找', () => 前進('查案', '20:29')]
      ])
  }

  // 修正圖文時序：決定「怎麼叫她」前先留在保全室背景，點了才切到接駁車邊許佳玲接電話！
  function 問佳玲() {
    播音('radio'); 切鏡頭('room'); 念('v_laochen_08', true)
    對話('老陳　／　大門　·　停格 ' + 走廊時間(), '「四十二號？她就在車門邊。」', '你把胸牌報給老陳。他在名冊上找到許佳玲。車上坐滿了她的同事。\n「你要我怎麼叫她？」', [
      ['請她到旁邊接電話，別喊名字', () => 談話(false)],
      ['當眾叫住她，讓車等一下', () => 談話(true)],
      ['先別喊，我再看一遍', () => { 前進('查案'); 錄影() }]
    ])
    框.classList.add('still'); 找('video').hidden = false; 影片模式 = 'corridor'; 秒 = 回看秒; 放映 = false; 顯影()
  }

  function 談話(公開) {
    切鏡頭('jialing'); 當眾 = 公開
    if (公開) {
      念('v_jialing_01', true)
      答覆 = '「整車的人都在拍我。我拿起來的時候就很輕。你們自己查。」'
      對話('許佳玲　／　車門邊', '「你一定要這樣叫我嗎？」', 答覆 + '\n\n她掛了電話。老陳傳訊息說，她不願意進保全室。', [['回桌邊查空盒重量', () => { 前進('比對', '20:31'); 查簿() }]])
    } else {
      念('v_jialing_02', true)
      對話('許佳玲　／　大門外', '「喂？對不起。」', '你還沒開口，她就接著說。\n\n「我知道要兩個人去領。我有等，可是耳機一直叫，說主委改了，先送台側，簽名回來補。」', [
        ['「是誰在耳機裡叫妳？」', () => 證詞(true)],
        ['「妳拿起來的時候，有什麼不對？」', () => 證詞(false)]
      ])
    }
  }

  function 證詞(來源) {
    切鏡頭('jialing'); 念(來源 ? 'v_jialing_03' : 'v_jialing_04', true)
    答覆 = (來源 ? '「主持、場控、道具都在那條線。你要我猜，我一定會猜錯。」\n\n' : '「輕得嚇人。我本來還怕自己搬不動。」\n\n') + '「我兩手去捧，差點撞到下巴。我還問柏翰哥是不是兌換券。他說，妳總算聰明一次。」'
    對話('許佳玲　／　接駁車開走了', '「你們不會真的放金條吧？」', 答覆, [
      ['「先別掛，我查一下驗收單。」', () => { 前進('比對', '20:31'); 查簿() }],
      ['「等一下，我自己翻簿子。」', () => 前進('比對', '20:31')]
    ])
  }

  function 查簿() {
    播音('paper'); 切鏡頭('room'); 看過簽記 = true
    if (階段 === '回報') return 回查()
    if (階段 === '第二幕') return 進入第二幕()
    const 查 = 階段 === '比對'
    const 前 = ['探索', '預告', '來電', '查案', '詢問'].includes(階段)
    const 選項 = [['放回桌上']]
    if (查) 選項.unshift(['我沒看出來，請老陳提醒我', () => { 查簿(); 找('detail').textContent = '老陳「她 ' + 走廊時間() + ' 已抱盒出門。那為什麼到 20:16:40，秤才歸零？」' }])
    if (階段 === '探索') 選項.unshift(['夾好秤單，抬頭看開獎', () => 獎()])
    if (查) {
      選項.unshift(['掀起磅單，看看背面', () => {
        對話('老陳的筆跡', '「這台又快了。」', '「聽整點前的試音。」\n\n你想起主機留有大廳試音時的畫面。要是兩台設備時間不同，得先對準才知道誰先誰後。', [
          ['調出那段試音', () => { 前進('校時', '20:33'); 校準() }],
          ['自己去找主機', () => 前進('校時', '20:33')]
        ])
      }])
    }
    對話('松月廳　／　晚班值班簿', 查 ? '「你看一下，她幾點出來的？」' : '你簽的是重量',前 ? '主委把闔著的盒子放上展示台。你沒有看見裡面。' : '走廊錄影　' + 走廊時間() + '　佳玲已抱盒出門。' + (查 ? '\n你把走廊畫面和秤單並排放好。' : ''), 選項)
    找('receipt').hidden = false
    找('receipt').textContent = 紙條 + (前 ? '' : '\n─────────────\n磅秤本機紀錄\n' + 磅單)
  }

  function 時刻(秒數) { return '20:' + String(Math.floor(秒數 / 60)).padStart(2, '0') + ':' + String(秒數 % 60).padStart(2, '0') }
  function 更新秤() {
    const d = Number(找('offset').value)
    if (d === 260 && 校差 !== 260) 播音('align'); else if (d !== 校差) 播音('tick')
    校差 = d
    找('check').textContent = d === 260 ? '兩台時鐘已對齊。' : d < 260 ? '磅秤還快，往右調。' : '磅秤慢了，往左調。'
    找('sync').classList.toggle('aligned', d === 260)
    const s = 19 * 3600 + 54 * 60 + 20 - d
    找('clock').textContent = new Date(s * 1000).toISOString().slice(11, 19)
    找('delta').textContent = '往前調 ' + Math.floor(d / 60) + ' 分 ' + (d % 60) + ' 秒'
    找('result').textContent = 時刻(740 - d) + '　628 → 200 克\n' + 時刻(1000 - d) + '　200 → 0 克'
  }
  找('offset').oninput = 更新秤

  function 校準() {
    切鏡頭('room')
    對話('設備試音　／　兩台時鐘', '把兩個時間對齊', '大廳報時的同一刻，秤上顯示 19:54:20。拖動滑桿，比對同一刻的兩個讀數。', [
      ['確認校時', () => { 校差 = Number(找('offset').value); if (校差 !== 260) { 校準(); 找('offset').focus(); return } 前進('回報', '20:35'); 判斷() }],
      ['回查走廊影像', () => 錄影(true)],
      ['回到保全室']
    ])
    找('sync').hidden = false; 找('offset').value = 校差; 更新秤()
  }

  const 報告句 = [
    ['八點零八分，秤上少了四百二十八克。', 回應],
    ['八點零八分，盒裡的金條被人取走了。', () => { 念('v_laochen_10', true); 追問('「你在畫面裡，看到誰打開盒子了？」', '秤能分得出金條和同樣重的東西嗎？') }],
    ['八點零八分，佳玲還沒進過獎品間。', () => { 念('v_laochen_11', true); 追問('「八點零八分，她人在哪裡？」', '那段走廊錄影只拍到她後來抱盒出門。之前的行蹤，你手上有紀錄嗎？') }]
  ]
  for (let i = 報告句.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [報告句[i], 報告句[j]] = [報告句[j], 報告句[i]] }

  function 時間對照() { return '20:08:00　628 → 200 克\n20:12:20　200 → 0 克\n' + 走廊時間() + '　佳玲抱盒經過後門' }

  function 判斷() {
    切鏡頭('laochen'); 念('v_laochen_09', true)
    對話('老陳　／　值班紀錄・待簽', '「這三句，你敢簽哪一句？」', '「主委在等。明天人家問起來，你拿得出證據嗎？」', [
      ...報告句,
      ['回查證據', 回查],
      ['請老陳提示', () => { 念('v_laochen_12', true); 追問('「還記得交班時，我怎麼說的？」', '你看見什麼，就簽什麼。把那句話念一遍，每個字都有證據嗎？') }],
      ['回保全室', () => 切鏡頭('room')]
    ])
    框.classList.add('statement'); 找('receipt').hidden = false
    找('receipt').textContent = '大廳時間　／　已校正　　金條 428 克・空盒 200 克\n' + 時間對照()
  }

  function 回查() {
    切鏡頭('room')
    對話('松月廳　／　原始資料', '八點簽名時，紅盒是闔著的。', '你隔著螢幕看秤，沒有看見盒子裡面。', [
      ['回到待簽紀錄', 判斷], ['重看走廊影像', () => 錄影(false, true)], ['再校一次時鐘', () => { 前進('校時'); 校準() }]
    ])
    找('receipt').hidden = false
    找('receipt').textContent = 紙條 + '\n\n磅秤本機　／　快 4 分 20 秒\n' + 磅單 + '\n\n大廳時間　／　已校正\n' + 時間對照()
  }

  function 追問(話, 文字) { 切鏡頭('laochen'); 對話('老陳　／　尚未簽名', 話, 文字, [['重新選一句', 判斷], ['回查證據', 回查]]) }

  function 回應() {
    if (當眾) {
      切鏡頭('jialing'); 念('v_laochen_13', true)
      對話('老陳　／　車門旁', '「剛剛有好幾個人在拍她。」', '「你簽的是重量。那段錄影沒拍到她拿金條。車上的人，知道這件事嗎？」', [
        ['開擴音，為當眾攔人道歉，請大家更正', () => { 澄清 = true; 第一幕結尾() }],
        ['只寫進值班簿', 第一幕結尾]
      ])
    } else 第一幕結尾()
  }

  function 第一幕結尾() {
    前進('第二幕', '20:36', '保全室'); 切鏡頭('laochen'); 念('v_laochen_14', true)
    const 反應 = 當眾 ? (澄清 ? '佳玲傳來訊息。「我看到群組更正了。等一下我把撤場的對話傳給你。」' : '車開走了。工作群組裡，那段她被攔下的影片又被轉傳了一次。') : '你告訴佳玲，走廊錄影只拍到她送盒子。\n「那你可以跟陳大哥說一下嗎？我怕他也誤會我。」'
    對話('第一幕完成　／　已簽入值班簿', '20:08　秤上少了 428 克', 反應 + '\n\n你「少掉的是什麼，秤沒告訴我。陳哥，我想查那一分鐘誰進過獎品間。」\n' + (師父 ? '剛才替你作證的老陳，這次沉默了很久。' : '老陳停了一下。') + '\n「抽屜第二層。借卡單在下面。還有……你先看最下面，誰核的。」', [
      ['拉開第二層抽屜（進入第二幕）', 進入第二幕]
    ])
  }

  // ===== 第二幕〈那張卡借了三個人〉（第五～六場完整實作） =====
  const 門禁表 = '臨時卡六號｜領用人：36 號周柏翰（限本人使用）\n核章：老陳\n─────────────\n20:06:51　六號卡刷入\n20:09:12　由內開門\n20:11:54　六號卡刷入\n20:12:29　由內開門'

  function 進入第二幕() {
    切鏡頭('drawer', true); 播音('drawer'); setTimeout(() => 播音('sting'), 320); 念('v_s2_laochen_01', true)
    對話('第二幕　／　那張卡借了三個人', '「先別畫。那張卡，三個人輪著拿。」', '最下面是老陳的章，領用欄只有三十六號周柏翰。\n你正要拿筆畫線，門框響了兩下，老陳帶佳玲進來把筆抽走。\n\n「林佑安七點半進去拍獎品，第一個拿的就是他。我叫柏翰用完掛回台側，別帶走。」', [
      ['問佳玲 20:08 在哪裡', 查佳玲與群組]
    ])
    找('receipt').hidden = false; 找('receipt').textContent = 門禁表
  }

  function 查佳玲與群組() {
    切鏡頭('room'); 念('v_s2_jialing_01', true)
    對話('許佳玲　／　保全室', '「八點零八分我在台上頒十年獎！」', '轉播回放裡，20:08 佳玲正踮腳替高個子別胸花。鏡頭拉遠，台下有個空腳架。\n\n老陳指著它：「十七號攝影師林佑安人咧？」', [
      ['查工作群組訊息', 群組警報]
    ])
  }

  function 群組警報() {
    切鏡頭('room'); 播音('radio'); 念('v_s2_jialing_02', true)
    對話('工作群組　／　17 號林佑安', '「拍到的都要清掉對吧？」', '佳玲臉色一變，把手機轉給你：\n\n19:56 林佑安：「幫我把後門那台車留著，散席前我得先把一件很貴的東西載走。」\n20:37 林佑安：「車來了。我先拆，拍到的都要清掉對吧？」\n\n「等一下！他要清的那台，拍得到獎品間那扇門！」', [
      ['立刻衝去後廊錄影亭攔人', 錄影亭對質]
    ])
  }

  function 錄影亭對質() {
    找('time').textContent = '20:39'; 找('loc').textContent = '後廊錄影亭'
    切鏡頭('booth'); 念('v_s2_lin_01', true)
    對話('林佑安　／　17 號攝影師', '「我清租來的備用機副本啦！」', '「公司的主卡在我腰包裡。八點零八分我全程在錄影亭測試三分鐘，根本沒進獎品間。」\n\n他從腰包抽出主卡插進轉接器。20:06:40 到 20:09:40，他確實一直在畫面裡。', [
      ['調出主卡畫面，尋找獎品間破綻', 檢視反光錄影]
    ])
  }

  function 檢視反光錄影() {
    切鏡頭('booth'); 念('v_s2_jialing_03', true)
    影片模式 = 'booth'
    對話('林佑安主卡　／　寫給明年的我錄影亭', '找出 20:09:12 的關鍵反光', '佳玲指著螢幕最左邊的玻璃展示櫃：「反光裡照得到獎品間的門！拖動時間軸到 20:09:12 附近看看。」', [
      ['確認反光裡的人與證物', 確認反光],
      ['再聽一次佳玲提醒', () => { 檢視反光錄影() }]
    ])
    找('video').hidden = false; 框.classList.add('wide')
    秒 = 0; 放映 = true; 顯影(); 提示錄影()
  }

  function 確認反光() {
    if (!可辨反光()) { const 原秒 = 秒; 檢視反光錄影(); 秒 = 原秒; 放映 = false; 顯影(); 提示錄影(); return }
    切鏡頭('reflection', true); 播音('sting')
    const layer = 找('spot-layer'), msg = 找('spot-msg')
    layer.hidden = false; msg.hidden = true
    layer.onclick = e => {
      if (e.target.id === 'spot-target') {
        layer.hidden = true; 播音('align'); 發現周柏翰()
      } else {
        播音('tick'); msg.textContent = '這裡沒有異常——把視線移到左側玻璃門縫的反光處看看！'; msg.hidden = false
      }
    }
  }

  function 發現周柏翰() {
    切鏡頭('reflection', true); 播音('sting')
    對話('玻璃展示櫃反光　／　20:09:12', '反光裡走出獎品間的是誰？', '林佑安彎腰捂臉的那一秒，左側玻璃展示櫃反光清楚照出獎品間開了門。\n根據你查過的門禁紀錄與現場線索，指出反光裡的身影是誰：', [
      ['36 號場控周柏翰', 指認周柏翰],
      ['17 號攝影師林佑安', () => 對話('玻璃展示櫃反光　／　再核對一次', '林佑安此刻就在鏡頭前彎腰', '畫面右側彎腰捂臉的人正是 17 號林佑安，他不可能同時出現在獎品間門口。再想想誰領了臨時卡六號？', [['重新指認', 發現周柏翰]])],
      ['42 號許佳玲', () => 對話('玻璃展示櫃反光　／　再核對一次', '佳玲 20:08 在台上頒十年獎', '轉播回放已經證明 20:08～20:09 佳玲都在台上替高個子別胸花。再看看門禁卡領用人是誰？', [['重新指認', 發現周柏翰]])]
    ])
  }

  function 指認周柏翰() {
    切鏡頭('reflection'); 念('v_s2_jialing_04', true)
    對話('玻璃展示櫃反光　／　許佳玲', '「是柏翰哥。」', '沒錯！穿深色外套的三十六號場控周柏翰走出獎品間，拿牙齒撕開雙面膠，把一只鼓起來的牛皮信封封死。\n\n就在此刻，大廳廣播突然響起——', [
      ['聽大廳廣播，推測那封信藏去哪了', 推測藏匿處]
    ])
  }

  function 推測藏匿處() {
    播音('radio'); 念('v_s2_host_03', true)
    對話('主持人廣播　／　全場封箱倒數', '「還有人沒投信嗎？我們要封箱囉！」', '佳玲臉色發白：「那種牛皮信封，今晚四百個人每人一個！」\n\n周柏翰把 428 克的金條封進鼓起來的牛皮信封，最有可能藏在哪裡運出飯店？', [
      ['舞台旁的金色「時光信箱」郵筒', 舞台攔截周柏翰],
      ['塞回紅絲絨禮盒底下', () => 對話('再想一下', '紅盒已經在舞台上被打開過了', '剛才主委當眾打開紅盒裡面全空，而且周柏翰拿的是「牛皮信封」。回想開場時他在螢幕前蹲著看哪個箱子？', [['重新判斷', 推測藏匿處]])],
      ['放在林佑安的攝影機箱裡', () => 對話('再想一下', '林佑安當時背對走廊', '周柏翰是獨自走出獎品間、把東西封進「牛皮信封」的。今晚有四百個一模一樣的牛皮信封會集中在哪裡？', [['重新判斷', 推測藏匿處]])]
    ])
  }

  // ===== 第三幕〈誰帶它回家・還有一格〉（第七～九場大結局） =====
  function 舞台攔截周柏翰() {
    找('time').textContent = '20:44'; 找('loc').textContent = '舞台右側'
    切鏡頭('mailbox', true); 念('v_s2_zhou_01', true)
    對話('第三幕　／　誰帶它回家', '「四百個人的信，你們要一封一封拆嗎？」', '你和佳玲趕到台側，周柏翰正把金色「時光信箱」傾到推車上——底板傳來一聲沉重的「咚」。\n\n佳玲抽出郵筒旁的撤場單：原本的「主辦單位自取」早在 19:40 就被劃掉改成「周車」。\n主委也衝進來，周柏翰冷冷盯著你。', [
      ['請老陳帶小秤來，挑出最重的那一封', 老陳破局]
    ])
  }

  function 老陳破局(秤過結果 = '') {
    切鏡頭('mailbox')
    if (!秤過結果) 念('v_s2_laochen_02', true)
    const 說明 = 秤過結果 || '老陳把獎品間帶來的電子小秤放到推車上：「柏翰，還記得我怎麼教你挑壞掉的麥克風嗎？」\n周柏翰臉色一沉，蹲下解開郵筒側門。你從最底層挑出三封最可疑的牛皮信封，輪流放上小秤：'
    對話('老陳　／　電子小秤實測', 秤過結果 ? '電子小秤讀數出爐' : '「裝了電池的，拿起來比較重。」', 說明, [
      ['秤「信封 A：寄給明年的第八桌秀琴姐」', () => { 播音('tick'); 老陳破局('【秤重讀數：28 克】\n普通牛皮信封加上一張寫滿字的信紙，重量完全正常。') }],
      ['秤「信封 B：寄給明年的主持人（附相片）」', () => { 播音('tick'); 老陳破局('【秤重讀數：46 克】\n裡面多夾了一張拍立得相片，但距離 428 克金條差得遠了。') }],
      ['秤「信封 C：寄給一年後的周柏翰（雙面膠封死）」', () => {
        播音('align')
        對話('老陳　／　電子小秤實測', '讀數跳上：452 克！', '比普通信封重了超過 420 克——正好吻合 428 克金條加上牛皮信封的重量！封口處還黏著兩條透明雙面膠。', [
          ['當眾撕開這封 452 克的鼓信封', 真相揭曉]
        ])
      }]
    ])
  }

  function 真相揭曉() {
    找('time').textContent = '20:47'; 找('loc').textContent = '布幕後'
    切鏡頭('goldbar', true); 播音('align'); 念('v_s3_zhou_02', true)
    對話('第八場　／　收件人：一年後的周柏翰', '金條末四碼：0、7、1、6', '紅絨布的細毛還黏在金條邊上。你在取回時間欄寫下 20:47，飯店經理請主委封存並報警。\n\n周柏翰低頭說出實情：「上一場賠的錢我先去補了，明天十點十二個人要領薪水。我本來跟主委談好拿兌換券，開場前董事長才改要真品……是我用耳機叫佳玲去拿的。」\n\n佳玲摘下耳機放在他手機上：「把我幾點下班寫好。我自己拍一張。」', [
      ['回到保全室，結束今晚的值班', 終局還有一格]
    ])
  }

  function 終局還有一格() {
    找('time').textContent = '20:56'; 找('loc').textContent = '保全室'
    切鏡頭('laochen'); 念('v_s3_laochen_03', true)
    對話('最終場　／　還有一格', '「經理要你簽交班時看到的名單。」', '桌上兩杯熱茶。老陳把那張借卡單攤在你面前——周柏翰底下多了兩個名字：林佑安、許佳玲。都是老陳剛剛補的字。\n\n他把原子筆筆尾遞給你。你接過筆，他的手還沒放。\n\n這一次，你怎麼簽？', [
      ['「陳哥，我交班時沒看過這張。剛才開抽屜，只有一個名字。」', () => { 守原則 = true; 結局總結() }],
      ['替師父簽下去，讓退休前最後一班平安落幕', () => { 守原則 = false; 結局總結() }]
    ])
  }

  function 下載稱號圖卡(稱號, 副標, 摘要) {
    const c = document.createElement('canvas'); c.width = 900; c.height = 1200
    const ctx = c.getContext('2d')
    const g = ctx.createLinearGradient(0, 0, 900, 1200)
    g.addColorStop(0, '#091519'); g.addColorStop(1, '#040a0d')
    ctx.fillStyle = g; ctx.fillRect(0, 0, 900, 1200)
    ctx.strokeStyle = 'rgba(255,207,128,.45)'; ctx.lineWidth = 4; ctx.strokeRect(36, 36, 828, 1128)
    ctx.fillStyle = '#86ecd8'; ctx.font = 'bold 24px "Microsoft JhengHei",sans-serif'
    ctx.fillText('台灣深夜職場懸疑三部曲・第一案結案紀錄', 72, 118)
    ctx.fillStyle = '#fff4db'; ctx.font = 'bold 50px "PMingLiU",serif'
    ctx.fillText('散席之前：消失的尾牙頭獎', 72, 198)
    ctx.strokeStyle = 'rgba(255,207,128,.3)'; ctx.beginPath(); ctx.moveTo(72, 236); ctx.lineTo(828, 236); ctx.stroke()
    ctx.save(); ctx.translate(450, 460); ctx.rotate(-0.08)
    ctx.strokeStyle = '#ff6352'; ctx.lineWidth = 8; ctx.strokeRect(-290, -86, 580, 172)
    ctx.fillStyle = 'rgba(255,99,82,.12)'; ctx.fillRect(-290, -86, 580, 172)
    ctx.fillStyle = '#ff7b6b'; ctx.font = 'bold 22px "Microsoft JhengHei",sans-serif'; ctx.textAlign = 'center'
    ctx.fillText('值班道德評定稱號', 0, -34)
    ctx.fillStyle = '#fff5e0'; ctx.font = 'bold 54px "Microsoft JhengHei",sans-serif'
    ctx.fillText(稱號, 0, 38)
    ctx.restore()
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffcf80'; ctx.font = 'bold 28px "Microsoft JhengHei",sans-serif'
    ctx.fillText(副標, 72, 650)
    ctx.fillStyle = '#dcece8'; ctx.font = '25px "Microsoft JhengHei",sans-serif'
    摘要.forEach((line, i) => ctx.fillText(line, 72, 720 + i * 54))
    ctx.fillStyle = '#86ecd8'; ctx.font = 'bold 26px "Microsoft JhengHei",sans-serif'
    ctx.fillText('「如果是你，最後一格會怎麼簽？」', 72, 1080)
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '20px "Microsoft JhengHei",sans-serif'
    ctx.fillText('散席・午夜・末班車｜無劇透結案分享卡', 72, 1126)
    const a = document.createElement('a')
    a.download = '結案稱號卡_散席之前.png'; a.href = c.toDataURL('image/png'); a.click()
  }

  function 結局總結() {
    前進('終局', '21:00', '保全室')
    切鏡頭('room')
    try { const k='tw_midnight_trilogy_v1'; const d=JSON.parse(localStorage.getItem(k)||'{}'); d.banquet=true; localStorage.setItem(k,JSON.stringify(d)) } catch {}
    const 稱號 = 守原則 ? '鐵面無私守門人' : '人情世故老江湖'
    const 尾聲 = 守原則
      ? '老陳看著你，把手收了回去。他從口袋掏出那張「寫給明年的我」，用筆背在借卡單角落寫下「20:56 補記」，笑了一聲：「嗯。出師了。」'
      : '你落筆簽了名。老陳盯著那個簽名很久，把筆帽蓋上，輕聲說：「以後別這樣簽了。這行靠的不是人情。」'
    const 摘要 = [
      '・主委施壓：' + (師父 ? '請老陳出面作證' : '自己扛下 628 克事實'),
      '・對待許佳玲：' + (!當眾 ? '私下保護她的名譽' : 澄清 ? '當眾攔人後公開道歉更正' : '當眾攔人未公開澄清'),
      '・最終簽名抉擇：' + (守原則 ? '★ 守住「看見什麼，就簽什麼」原則' : '人情妥協結局')
    ]
    const 紀錄 = ['【你的今晚值班檔案｜稱號：' + 稱號 + '】', ...摘要].join('\n')
    對話('《散席之前：消失的尾牙頭獎》全三幕通關', (守原則 ? '真結局：你看見什麼，就簽什麼' : '結局：未竟的簽名'), 尾聲, [
      ['📸 下載結案稱號圖卡（發限動／Threads）', () => { 下載稱號圖卡(稱號, 守原則 ? '真結局：你看見什麼，就簽什麼' : '妥協結局：未竟的簽名', 摘要); 結局總結() }],
      ['重新開始，體驗不同選擇', () => location.reload()],
      ['留在保全室回味', () => 切鏡頭('room')]
    ])
    找('receipt').hidden = false; 找('receipt').textContent = 紀錄
  }

  function 操作(物) {
    if (!物 || 框.open || 找('foot').hidden) return
    if (物 === '簿') return 查簿()
    if (物 === '台') {
      if (階段 === '探索' && !看過簽記) {
        return 對話('松月廳　／　台側準備中', '「第八桌，請稍等一下！」', '燈光還沒轉過去。桌上那張秤單，老陳說等一下主委會來拿。', [
          ['趁現在看看我簽了什麼', 查簿], ['繼續盯著台上', 獎], ['先看看別處']
        ])
      }
      if (階段 === '探索' || 階段 === '預告') return 獎()
      重看 = 階段; return 獎()
    }
    if (物 === '機') {
      if (階段 === '來電') {
        clearTimeout(劇情計時)
        const 本句 = ++演出序號
        改段('接聽'); 切鏡頭('stage_empty'); 說('主委　／　壓低聲音', '我手上這盒……是空的。')
        const 進電話 = () => { if (本句 !== 演出序號) return; clearTimeout(劇情計時); 前進('來電'); 接電話() }
        if (!靜音) {
          念('v_chair_03', true, (狀態) => {
            if (本句 !== 演出序號) return
            clearTimeout(劇情計時)
            劇情計時 = setTimeout(進電話, 狀態 === 'ended' ? 450 : 2500)
          })
          劇情計時 = setTimeout(進電話, 12000)
        } else {
          劇情計時 = setTimeout(進電話, 2400)
        }
        return
      }
      if (階段 === '詢問') return 問佳玲()
      if (階段 === '回報') return 判斷()
      if (階段 === '第二幕') return 進入第二幕()
      if (階段 === '終局') return 結局總結()
      return 對話('保全頻道', 答覆 ? '佳玲的證詞' : '老陳的交代', 答覆 || '你看見什麼，就簽什麼。', [['放下對講機']])
    }
    if (物 === '錄') {
      if (階段 === '回報') return 回查()
      if (階段 === '校時') return 校準()
      if (['查案', '詢問', '比對', '第二幕', '終局'].includes(階段)) return 錄影()
      return 對話('錄影索引', '後門　／　展示台', '老陳留了便條。「送獎品的人走後門。設備試音的片子先別清。」', [['返回']])
    }
  }

  // ===== 按鈕事件綁定 =====
  找('start').onclick = () => {
    啟音(); 找('cover').hidden = true; 找('pause').hidden = false
    改段('交班'); 劇情索引 = 0; 播劇本(交班腳本, 結束交班)
  }
  找('next-line').onclick = () => {
    劇情索引++
    if (階段 === '交班') 播劇本(交班腳本, 結束交班)
    else if (階段 === '開獎') 播劇本(開獎腳本, 結束開獎)
  }
  找('skip').onclick = () => { if (階段 === '交班') 結束交班(); else if (階段 === '開獎') 結束開獎() }
  找('pause').onclick = () => {
    const 暫存演出 = 當前演出狀態
    演出序號++; clearTimeout(劇情計時); 念('')
    對話('值勤中　／　暫停', '松月廳保全室', '點畫面上的物品標記（值班簿、對講機、監視器）即可調查，或按下方金色按鈕前往目前目標。\n\n' + 任務(), [
      ['繼續值班', () => { if (暫存演出 && (階段 === '交班' || 階段 === '開獎')) 播劇本(暫存演出.清單, 暫存演出.完成動作) }],
      ['從頭開始', () => location.reload()]
    ])
  }
  找('act').onclick = () => 操作(現在看())
  找('guide').onclick = () => {
    const btn = 熱點區.querySelector(`.hotspot[data-obj="${現在看()}"]`)
    if (btn) btn.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.22)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 480 })
  }
  熱點區.querySelectorAll('.hotspot').forEach(btn => { btn.onclick = () => 操作(btn.dataset.obj) })
  框.oncancel = e => e.preventDefault()

  function 迴圈(時間) {
    requestAnimationFrame(迴圈)
    const dt = Math.min(0.09, (時間 - 上幀時間) / 1000)
    上幀時間 = 時間
    if (框.open && !找('video').hidden && 放映) {
      秒 = Math.min(8, 秒 + dt)
      if (秒 >= 8) { 放映 = false; 提示錄影() }
      顯影()
    }
    if (!找('foot').hidden && !框.open) {
      鐘計時 += dt
      if (鐘計時 >= 1) { 鐘計時 = 0; 播音('clock_tick') }
    }
  }
  requestAnimationFrame(迴圈)
}
