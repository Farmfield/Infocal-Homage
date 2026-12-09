// Classic watch-face API intentionally uses runtime 1.0.0.
const WHITE = 0xf4f6f5
const ORANGE = 0xff6b2c
const chars = ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.:%-'
const pad = n => ('0' + n).slice(-2)
const font = prefix => Array.from({length: 10}, (_, i) => prefix + i + '.png')
const polar = (r, a) => ({x: 240 + r * Math.sin(a * Math.PI / 180), y: 240 - r * Math.cos(a * Math.PI / 180)})
function formatDailyDistance(metres) {
  if (typeof metres !== 'number' || !isFinite(metres) || metres < 0) return 'DST -- KM'
  return 'DST ' + (metres / 1000).toFixed(1) + ' KM'
}
// Personal display scale: six equal bands spanning 50–130 bpm.
// Readings outside that range stay on the nearest end segment.
function heartZone(hr) {
  return Math.max(0, Math.min(5, Math.floor((hr - 50) * 6 / 80)))
}

// Current US Eastern rules: second Sunday in March / first Sunday in November.
// Used only when firmware does not expose the configured world-clock entry.
function washingtonTime(utc) {
  if (!(utc > 0) || !isFinite(utc)) return null
  const year = new Date(utc).getUTCFullYear()
  const marchSunday = 1 + (7 - new Date(Date.UTC(year, 2, 1)).getUTCDay()) % 7 + 7
  const novemberSunday = 1 + (7 - new Date(Date.UTC(year, 10, 1)).getUTCDay()) % 7
  const dst = utc >= Date.UTC(year, 2, marchSunday, 7) && utc < Date.UTC(year, 10, novemberSunday, 6)
  const local = new Date(utc + (dst ? -4 : -5) * 3600000)
  return {hour: local.getUTCHours(), minute: local.getUTCMinutes()}
}
function readWorldClock(world, utc) {
  const methods = ['getWorldClockCountInfo', 'getWorldClockInfo']
  for (let i = 0; i < methods.length; i++) {
    try {
      if (typeof world[methods[i]] !== 'function') continue
      const clock = world[methods[i]](0)
      if (clock && typeof clock.hour === 'number' && typeof clock.minute === 'number' && clock.hour >= 0 && clock.hour < 24 && clock.minute >= 0 && clock.minute < 60) return clock
    } catch (_) {}
  }
  return washingtonTime(utc)
}

WatchFace({
  build() {
    this.listeners = []
    this.sensors = {}
    const sensor = name => this.sensors[name] = hmSensor.createSensor(hmSensor.id[name])
    const time = sensor('TIME'), battery = sensor('BATTERY'), step = sensor('STEP')
    const distance = sensor('DISTANCE'), heart = sensor('HEART'), weather = sensor('WEATHER')
    const world = sensor('WORLD_CLOCK')
    world.init()
    hmUI.createWidget(hmUI.widget.IMG, {x: 0, y: 0, src: 'background.png', show_level: hmUI.show_level.ONLY_NORMAL})
    const makeText = (x, y, w, h, size, color) => hmUI.createWidget(hmUI.widget.TEXT, {x, y, w, h, text: '--', text_size: size, color, align_h: hmUI.align.CENTER_H, align_v: hmUI.align.CENTER_V, show_level: hmUI.show_level.ONLY_NORMAL})
    // Each glyph is rotated around the dial centre so the data follows the rim.
    const rim = (centre, bottom) => {
      const widgets = []
      let previous = ''
      return value => {
        if (value === previous) return
        previous = value
        const text = value.slice(0, 13)
        for (let i = 0; i < Math.max(widgets.length, text.length); i++) {
          if (i >= text.length) { widgets[i].setProperty(hmUI.prop.VISIBLE, false); continue }
          const angle = centre + (i - (text.length - 1) / 2) * (bottom ? -4.8 : 4.8)
          const p = polar(211, angle)
          const c = Math.max(0, chars.indexOf(text[i]))
          const props = {x: Math.round(p.x - 16), y: Math.round(p.y - 16), w: 32, h: 32, center_x: 16, center_y: 16, angle: bottom ? angle - 180 : angle, src: 'glyph/' + c + '.png'}
          if (!widgets[i]) widgets[i] = hmUI.createWidget(hmUI.widget.IMG, Object.assign({show_level: hmUI.show_level.ONLY_NORMAL}, props))
          else { widgets[i].setProperty(hmUI.prop.MORE, props); widgets[i].setProperty(hmUI.prop.VISIBLE, true) }
        }
      }
    }
    const fields = [rim(0, false), rim(60, false), rim(120, true), rim(180, true), rim(240, true), rim(300, false)]
    // Proportional, explicitly positioned digits avoid firmware IMG_TIME spacing.
    const digits = [0,1,2,3].map(i => hmUI.createWidget(hmUI.widget.IMG, {x:0,y:176,src:(i<2?'hour/':'minute/')+'0.png',show_level:hmUI.show_level.ONLY_NORMAL}))
    const updateTime = () => {
      const value = pad(time.hour) + pad(time.minute)
      const widths = value.split('').map(c => c==='1'?60:76)
      const gaps = [5,8,5]
      let x = Math.round((480 - widths.reduce((a,b)=>a+b,0) - 18)/2)
      digits.forEach((widget,i) => {
        widget.setProperty(hmUI.prop.MORE,{x,y:176,src:(i<2?'hour/':'minute/')+value[i]+'.png'})
        x += widths[i] + (gaps[i] || 0)
      })
    }
    hmUI.createWidget(hmUI.widget.TEXT_IMG, {x: 187, y: 145, w: 106, h: 30, font_array: font('small/'), type: hmUI.data_type.WEATHER_CURRENT, negative_image: 'minus.png', unit_en: 'degree.png', unit_sc: 'degree.png', unit_tc: 'degree.png', align_h: hmUI.align.CENTER_H, show_level: hmUI.show_level.ONLY_NORMAL})
    const icon = hmUI.createWidget(hmUI.widget.IMG, {x: 211, y: 85, src: 'weather/25.png', show_level: hmUI.show_level.ONLY_NORMAL})
    const hrText = makeText(170, 313, 140, 32, 24, WHITE)
    const activeZone = hmUI.createWidget(hmUI.widget.IMG, {x: 0, y: 0, src: 'zone/0.png', show_level: hmUI.show_level.ONLY_NORMAL})
    const marker = hmUI.createWidget(hmUI.widget.IMG, {x: 0, y: 0, w: 480, h: 480, pos_x: 234, pos_y: 371, center_x: 240, center_y: 240, angle: 50, src: 'marker.png', show_level: hmUI.show_level.ONLY_NORMAL})
    const updateHeart = () => {
      // CURRENT can be a stale continuous-measurement cache. LAST is the
      // newest successful measurement, including normal automatic monitoring.
      const hr = Number(heart.last)
      hrText.setProperty(hmUI.prop.TEXT, 'HR ' + (hr > 0 ? hr : '--'))
      marker.setProperty(hmUI.prop.VISIBLE, hr > 0)
      const zone = heartZone(hr)
      activeZone.setProperty(hmUI.prop.VISIBLE, hr > 0)
      activeZone.setProperty(hmUI.prop.SRC, 'zone/' + zone + '.png')
      marker.setProperty(hmUI.prop.ANGLE, 50 - zone * 20)
    }
    const update = () => {
      updateTime()
      fields[0](['MON','TUE','WED','THU','FRI','SAT','SUN'][time.week - 1] + ' ' + pad(time.day) + ' ' + ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][time.month - 1])
      const clock = readWorldClock(world, time.utc)
      fields[1]('EST. ' + (clock ? pad(clock.hour) + ':' + pad(clock.minute) : '--:--'))
      fields[2](formatDailyDistance(distance.current))
      fields[3]('BATT ' + battery.current + '%')
      fields[4]('STP ' + step.current)
      try {
        const data = weather.getForecastWeather()
        const today = data.forecastData && data.forecastData.data[0]
        const index = today && today.index >= 0 && today.index <= 28 ? today.index : 25
        icon.setProperty(hmUI.prop.SRC, 'weather/' + index + '.png')
        const tides = data.tideData && data.tideData.data
        const now = time.hour * 60 + time.minute
        const candidates = []
        ;(tides || []).slice(0, 2).forEach((day, d) => {
          ;['sunrise','sunset'].forEach(kind => {
            const v = day[kind]
            if (v && v.hour >= 0 && v.hour < 24 && v.minute >= 0 && v.minute < 60) candidates.push({at: d * 1440 + v.hour * 60 + v.minute, text: (kind === 'sunrise' ? 'RISE ' : 'SET ') + pad(v.hour) + ':' + pad(v.minute)})
          })
        })
        candidates.sort((a,b) => a.at - b.at)
        const next = candidates.filter(v => v.at > now)[0]
        fields[5](next ? next.text : 'SUN --:--')
      } catch (_) { fields[5]('SUN --:--') }
      updateHeart()
    }
    const listen = (s, event, cb) => { if (event !== undefined) { s.addEventListener(event, cb); this.listeners.push([s,event,cb]) } }
    listen(time, hmSensor.event.MINUTEEND, update)
    ;[battery, step, distance].forEach(s => listen(s, hmSensor.event.CHANGE, update))
    const lastEvent = heart.event && heart.event.LAST !== undefined ? heart.event.LAST : hmSensor.event.LAST
    listen(heart, lastEvent, updateHeart)
    update()
    // AOD is deliberately sparse, using native time updates with no contours.
    hmUI.createWidget(hmUI.widget.IMG_TIME, {hour_startX: 110, hour_startY: 202, hour_array: font('aod/'), hour_space: 2, hour_zero: 1, minute_startX: 245, minute_startY: 202, minute_array: font('aod/'), minute_space: 2, minute_zero: 1, minute_follow: 0, show_level: hmUI.show_level.ONLY_AOD})
    // Last-created transparent hit target sits above the weather widgets.
    // Native data-type navigation opens the watch's built-in Weather app.
    hmUI.createWidget(hmUI.widget.IMG_CLICK, {
      x: 184, y: 80, w: 112, h: 96,
      src: 'weather-tap.png',
      type: hmUI.data_type.WEATHER_CURRENT,
      show_level: hmUI.show_level.ONLY_NORMAL
    })
  },
  onDestroy() {
    ;(this.listeners || []).forEach(item => item[0].removeEventListener(item[1], item[2]))
    if (this.sensors && this.sensors.WORLD_CLOCK) this.sensors.WORLD_CLOCK.uninit()
  }
})
