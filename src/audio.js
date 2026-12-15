// 全程序化音频：不依赖任何外部音频文件。
export class TrainAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.7;
    this.muted = false;
    this.started = false;
    this.tunnel = 0;
    this.hornOn = false;
    this.lastAlert = 0;
    this.overspeedBeep = false;
    this.rainLevel = 0;
    this.musicVolume = 0.55;
    this.voiceVolume = 0.9;
    this.musicGain = null;
    this.musicTimer = null;
    this.musicSource = null;
    this.musicChannel = null;
    this.musicBuffers = new Map();
    this.musicTrack = null;
    this.desiredMusicTrack = 'menu';
    this.musicLoadToken = 0;
    this.cueAudio = null;
    this.lastCue = null;
    this.musicDuck = 1;
    this.musicDuckTimer = null;
    this.voices = [];
    this.speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
    if (this.speechSupported) {
      const loadVoices = () => { this.voices = window.speechSynthesis.getVoices?.() ?? []; };
      loadVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    }
  }

  start() {
    if (this.started) {
      this.ctx?.resume?.().catch(() => {});
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.started = true;
    this.ctx.resume?.().catch(() => {});

    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 20;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    // 环境音乐总线：程序化和弦垫，不依赖外部音频
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this.musicVolume * 0.5;
    this.musicGain.connect(this.master);
    this.playMusicTrack(this.desiredMusicTrack ?? 'menu');

    // 2 秒白噪声
    const length = Math.floor(ctx.sampleRate * 2);
    this.noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

    // 牵引变流器
    this.tractionFilter = ctx.createBiquadFilter();
    this.tractionFilter.type = 'lowpass';
    this.tractionFilter.frequency.value = 1400;
    this.tractionFilter.Q.value = 0.8;
    this.tractionGain = ctx.createGain();
    this.tractionGain.gain.value = 0;
    this.tractionFilter.connect(this.tractionGain);
    this.tractionGain.connect(this.master);

    this.whineOsc = ctx.createOscillator();
    this.whineOsc.type = 'triangle';
    this.whineOsc.frequency.value = 220;
    const whineGain = ctx.createGain();
    whineGain.gain.value = 0.22;
    this.whineOsc.connect(whineGain);
    whineGain.connect(this.tractionFilter);

    this.whineOsc2 = ctx.createOscillator();
    this.whineOsc2.type = 'sine';
    this.whineOsc2.frequency.value = 440;
    const whineGain2 = ctx.createGain();
    whineGain2.gain.value = 0.12;
    this.whineOsc2.connect(whineGain2);
    whineGain2.connect(this.tractionFilter);

    this.humOsc = ctx.createOscillator();
    this.humOsc.type = 'sine';
    this.humOsc.frequency.value = 62;
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    this.humOsc.connect(this.humGain);
    this.humGain.connect(this.master);

    this.whineOsc.start();
    this.whineOsc2.start();
    this.humOsc.start();

    // 轮轨噪声
    this.rollingSource = ctx.createBufferSource();
    this.rollingSource.buffer = this.noiseBuffer;
    this.rollingSource.loop = true;
    this.rollingFilter = ctx.createBiquadFilter();
    this.rollingFilter.type = 'bandpass';
    this.rollingFilter.frequency.value = 520;
    this.rollingFilter.Q.value = 0.55;
    this.rollingGain = ctx.createGain();
    this.rollingGain.gain.value = 0;
    this.rollingSource.connect(this.rollingFilter);
    this.rollingFilter.connect(this.rollingGain);
    this.rollingGain.connect(this.master);
    this.rollingSource.start();

    // 低频轮轨隆隆声
    this.rumbleSource = ctx.createBufferSource();
    this.rumbleSource.buffer = this.noiseBuffer;
    this.rumbleSource.loop = true;
    this.rumbleFilter = ctx.createBiquadFilter();
    this.rumbleFilter.type = 'lowpass';
    this.rumbleFilter.frequency.value = 130;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0;
    this.rumbleSource.connect(this.rumbleFilter);
    this.rumbleFilter.connect(this.rumbleGain);
    this.rumbleGain.connect(this.master);
    this.rumbleSource.start();

    // 风噪
    this.windSource = ctx.createBufferSource();
    this.windSource.buffer = this.noiseBuffer;
    this.windSource.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'highpass';
    this.windFilter.frequency.value = 1400;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.windSource.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    this.windSource.start();

    // 雨声
    this.rainSource = ctx.createBufferSource();
    this.rainSource.buffer = this.noiseBuffer;
    this.rainSource.loop = true;
    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.value = 1400;
    this.rainFilter.Q.value = 0.4;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = this.rainLevel * 0.11;
    this.rainSource.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.master);
    this.rainSource.start();

    // 车厢乘客环境声：只在车厢视角按载客量渐入。
    this.crowdSource = ctx.createBufferSource();
    this.crowdSource.buffer = this.noiseBuffer;
    this.crowdSource.loop = true;
    this.crowdFilter = ctx.createBiquadFilter();
    this.crowdFilter.type = 'bandpass';
    this.crowdFilter.frequency.value = 520;
    this.crowdFilter.Q.value = 0.55;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0;
    this.crowdSource.connect(this.crowdFilter);
    this.crowdFilter.connect(this.crowdGain);
    this.crowdGain.connect(this.master);
    this.crowdSource.start();

    // 制动风排/嘶声
    this.brakeSource = ctx.createBufferSource();
    this.brakeSource.buffer = this.noiseBuffer;
    this.brakeSource.loop = true;
    this.brakeFilter = ctx.createBiquadFilter();
    this.brakeFilter.type = 'bandpass';
    this.brakeFilter.frequency.value = 2400;
    this.brakeFilter.Q.value = 0.7;
    this.brakeGain = ctx.createGain();
    this.brakeGain.gain.value = 0;
    this.brakeSource.connect(this.brakeFilter);
    this.brakeFilter.connect(this.brakeGain);
    this.brakeGain.connect(this.master);
    this.brakeSource.start();

    // 制动尖叫
    this.squealOsc = ctx.createOscillator();
    this.squealOsc.type = 'sine';
    this.squealOsc.frequency.value = 2300;
    this.squealGain = ctx.createGain();
    this.squealGain.gain.value = 0;
    this.squealOsc.connect(this.squealGain);
    this.squealGain.connect(this.master);
    this.squealOsc.start();

    // 鸣笛
    this.hornGain = ctx.createGain();
    this.hornGain.gain.value = 0;
    const hornFilter = ctx.createBiquadFilter();
    hornFilter.type = 'lowpass';
    hornFilter.frequency.value = 1900;
    this.hornFilter = hornFilter;
    this.hornGain.connect(this.master);
    hornFilter.connect(this.hornGain);
    this.hornOsc1 = ctx.createOscillator();
    this.hornOsc1.type = 'sawtooth';
    this.hornOsc1.frequency.value = 311;
    this.hornOsc2 = ctx.createOscillator();
    this.hornOsc2.type = 'sawtooth';
    this.hornOsc2.frequency.value = 392;
    const hg1 = ctx.createGain();
    hg1.gain.value = 0.24;
    const hg2 = ctx.createGain();
    hg2.gain.value = 0.2;
    this.hornOsc1.connect(hg1);
    this.hornOsc2.connect(hg2);
    hg1.connect(hornFilter);
    hg2.connect(hornFilter);
    this.hornOsc1.start();
    this.hornOsc2.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    if (muted) { this.stopAnnouncement(); this.stopCue(); }
  }

  static MUSIC_FILES = {
    menu: 'akiyama_menu.mp3',
    day: 'akiyama_ambient.mp3',
    night: 'akiyama_night.mp3',
    shunt: 'akiyama_shunt.mp3',
    rain: 'akiyama_rain.mp3',
    fog: 'akiyama_fog.mp3',
  };

  setMusicTrack(name) {
    this.desiredMusicTrack = name || 'day';
    if (this.ctx && this.started) this.playMusicTrack(this.desiredMusicTrack);
  }

  loadMusicBuffer(name) {
    if (this.musicBuffers.has(name)) return Promise.resolve(this.musicBuffers.get(name));
    const file = TrainAudio.MUSIC_FILES[name] ?? TrainAudio.MUSIC_FILES.day;
    return fetch(`./assets/audio/${file}`)
      .then((response) => {
        if (!response.ok) throw new Error(`music ${name} ${response.status}`);
        return response.arrayBuffer();
      })
      .then((bytes) => this.ctx.decodeAudioData(bytes))
      .then((buffer) => {
        this.musicBuffers.set(name, buffer);
        return buffer;
      });
  }

  playMusicTrack(name, fadeSec = 1.5) {
    if (!this.ctx || !this.musicGain) return;
    const target = TrainAudio.MUSIC_FILES[name] ? name : 'day';
    if (this.musicTrack === target && this.musicSource) return;
    const token = ++this.musicLoadToken;
    this.loadMusicBuffer(target)
      .then((buffer) => {
        if (!this.ctx || token !== this.musicLoadToken) return;
        const ctx = this.ctx;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const channel = ctx.createGain();
        channel.gain.value = 0;
        source.connect(channel);
        channel.connect(this.musicGain);
        source.start();
        const now = ctx.currentTime;
        channel.gain.linearRampToValueAtTime(1, now + fadeSec);
        const oldChannel = this.musicChannel;
        const oldSource = this.musicSource;
        if (oldChannel) oldChannel.gain.setTargetAtTime(0, now, fadeSec / 3);
        if (oldSource) {
          try { oldSource.stop(now + fadeSec + 0.2); } catch { /* already stopped */ }
        }
        this.musicSource = source;
        this.musicChannel = channel;
        this.musicTrack = target;
      })
      .catch(() => {
        if (target !== 'day') this.playMusicTrack('day', fadeSec);
        else this.startAmbientMusic();
      });
  }

  playCue(file) {
    if (this.muted) return false;
    try {
      this.stopCue();
      const audio = new Audio(`./assets/audio/${file}`);
      audio.volume = Math.min(1, (this.volume ?? 0.7) * 0.9);
      audio.play().catch(() => {});
      this.cueAudio = audio;
      this.lastCue = file;
      this.duckMusic(0.35, 7000);
      return true;
    } catch {
      return false;
    }
  }

  stopCue() {
    if (this.cueAudio) {
      this.cueAudio.pause();
      this.cueAudio.currentTime = 0;
    }
  }

  duckMusic(mult = 0.28, durationMs = 7500) {
    if (!this.ctx || !this.musicGain) return;
    this.musicDuck = mult;
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.5 * mult, this.ctx.currentTime, 0.18);
    if (this.musicDuckTimer) clearTimeout(this.musicDuckTimer);
    this.musicDuckTimer = setTimeout(() => {
      if (!this.ctx || !this.musicGain) return;
      this.musicDuck = 1;
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.5, this.ctx.currentTime, 0.8);
    }, durationMs);
  }

  playAnnouncement(file, fallbackText) {
    if (this.muted || this.voiceVolume <= 0) return false;
    try {
      if (this.paAudio) {
        this.paAudio.pause();
        this.paAudio.currentTime = 0;
      }
      const audio = new Audio(`./assets/audio/${file}.mp3`);
      audio.volume = Math.min(1, this.voiceVolume);
      this.duckMusic(0.28, 8000);
      audio.play().catch(() => this.speak(fallbackText));
      this.paAudio = audio;
      return true;
    } catch {
      return this.speak(fallbackText);
    }
  }

  stopAnnouncement() {
    if (this.paAudio) {
      this.paAudio.pause();
      this.paAudio.currentTime = 0;
    }
    this.stopSpeech();
  }

  startAmbientMusic() {
    if (!this.ctx || !this.musicGain || this.musicTimer) return;
    const ctx = this.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 820;
    filter.Q.value = 0.45;
    filter.connect(this.musicGain);
    const chords = [
      [110.0, 164.81, 220.0, 329.63],
      [87.31, 130.81, 174.61, 261.63],
      [98.0, 146.83, 196.0, 293.66],
      [82.41, 123.47, 164.81, 246.94],
    ];
    const voices = [];
    for (let i = 0; i < 4; i++) {
      const osc = ctx.createOscillator();
      osc.type = i < 2 ? 'sine' : 'triangle';
      osc.frequency.value = chords[0][i];
      const gain = ctx.createGain();
      gain.gain.value = i === 0 ? 0.22 : i === 1 ? 0.16 : 0.09;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.045 + i * 0.017;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = i === 0 ? 0.07 : 0.045;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
      lfo.start();
      voices.push(osc);
    }
    let chordIndex = 0;
    const setChord = () => {
      chordIndex = (chordIndex + 1) % chords.length;
      const chord = chords[chordIndex];
      const now = ctx.currentTime;
      voices.forEach((osc, i) => osc.frequency.setTargetAtTime(chord[i], now, 1.6));
    };
    this.musicTimer = setInterval(setChord, 9000);
  }

  setMusicVolume(level) {
    this.musicVolume = Math.max(0, Math.min(1, level));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.5 * (this.musicDuck ?? 1), this.ctx.currentTime, 0.12);
    }
  }

  setVoiceVolume(level) {
    this.voiceVolume = Math.max(0, Math.min(1, level));
    if (this.paAudio) this.paAudio.volume = Math.min(1, this.voiceVolume);
    if (this.voiceVolume <= 0) this.stopAnnouncement();
  }

  speak(text, { interrupt = true } = {}) {
    if (!this.speechSupported || this.muted || this.voiceVolume <= 0 || !text) return false;
    const synth = window.speechSynthesis;
    try {
      if (interrupt) synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      utter.rate = 0.96;
      utter.pitch = 0.92;
      utter.volume = Math.min(1, this.voiceVolume);
      const voice = this.voices.find((v) => /^zh(-|_)?CN/i.test(v.lang))
        ?? this.voices.find((v) => /^zh/i.test(v.lang))
        ?? this.voices.find((v) => /Chinese|中文|普通话/i.test(v.name));
      if (voice) utter.voice = voice;
      this.duckMusic(0.28, 6500);
      synth.speak(utter);
      return true;
    } catch {
      return false;
    }
  }

  stopSpeech() {
    if (!this.speechSupported) return;
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
  }

  setRain(level) {
    this.rainLevel = level;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(level * 0.11, this.ctx.currentTime, 0.6);
    }
  }

  playThunder(power = 1) {
    if (!this.ctx || !this.noiseBuffer || !this.master) return;
    const t = this.ctx.currentTime;
    this.duckMusic?.(0.55, 1800);
    const rumble = this.ctx.createBufferSource();
    rumble.buffer = this.noiseBuffer;
    rumble.loop = true;
    const low = this.ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.setValueAtTime(260, t);
    low.frequency.exponentialRampToValueAtTime(90, t + 2.6);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.3 * power, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 3.8);
    rumble.connect(low);
    low.connect(gain);
    gain.connect(this.master);
    rumble.start(t);
    rumble.stop(t + 3.9);

    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const high = this.ctx.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 1800;
    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.12 * power, t);
    crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    crack.connect(high);
    high.connect(crackGain);
    crackGain.connect(this.master);
    crack.start(t);
    crack.stop(t + 0.6);
  }

  setCrowd(level) {
    this.crowdLevel = level;
    if (this.crowdGain && this.ctx) {
      this.crowdGain.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.045, this.ctx.currentTime, 0.45);
    }
  }

  doorSound(open) {
    if (!this.ctx || !this.noiseBuffer || !this.master) return;
    const t = this.ctx.currentTime;
    const air = this.ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = open ? 1450 : 520;
    filter.Q.value = 0.7;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(open ? 0.06 : 0.045, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (open ? 0.42 : 0.3));
    air.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    air.start(t);
    air.stop(t + 0.5);
    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(open ? 380 : 96, t);
    thud.frequency.exponentialRampToValueAtTime(open ? 260 : 58, t + 0.22);
    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(open ? 0.025 : 0.055, t);
    thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    thud.connect(thudGain);
    thudGain.connect(this.master);
    thud.start(t);
    thud.stop(t + 0.3);
  }

  setVolume(v) {
    this.volume = v;
    if (this.master && !this.muted) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08);
  }

  horn(on) {
    this.hornOn = on;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.hornGain.gain.cancelScheduledValues(t);
    this.hornGain.gain.setTargetAtTime(on ? 0.42 : 0, t, on ? 0.02 : 0.09);
  }

  beep(freq = 880, duration = 0.16, gain = 0.12) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  chime() {
    if (!this.ctx || !this.master) return;
    this.beep(880, 0.35, 0.09);
    setTimeout(() => this.beep(659, 0.45, 0.08), 180);
  }

  emergencyHiss() {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 900;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 1.5);
  }

  railJoint(speed) {
    if (!this.ctx || !this.master || speed < 1) return;
    const t = this.ctx.currentTime;
    const level = Math.min(0.16, 0.015 + (speed / 40) * 0.11);
    for (let k = 0; k < 2; k++) {
      const when = t + k * 0.105;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = false;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900 + k * 250;
      filter.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(level * (k === 0 ? 1 : 0.7), when + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.07);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(when, Math.random() * 1.2, 0.09);
    }
  }

  alertBeep() {
    const now = performance.now();
    if (now - this.lastAlert < 700) return;
    this.lastAlert = now;
    this.beep(1180, 0.11, 0.1);
  }

  update(dt, tel) {
    if (!this.ctx || !this.started) return;
    const t = this.ctx.currentTime;
    const speed = Math.max(0, tel.speedKmh);
    const notch = tel.tractionNotch / 8;
    const brake = tel.emergency ? 1 : tel.brakeNotch / 7;
    const effort = Math.min(1, Math.abs(tel.tractiveForce) / 190000);
    const tunnel = tel.tunnelFactor ?? 0;
    this.tunnel += (tunnel - this.tunnel) * Math.min(1, dt * 2.2);

    const whineFreq = 160 + speed * 12.5 + notch * 260 + effort * 90;
    this.whineOsc.frequency.setTargetAtTime(whineFreq, t, 0.08);
    this.whineOsc2.frequency.setTargetAtTime(whineFreq * 1.51, t, 0.08);
    this.tractionFilter.frequency.setTargetAtTime(800 + speed * 9 + effort * 1200, t, 0.1);
    const tractionLevel = (notch * 0.03 + effort * 0.035) * (1 - this.tunnel * 0.25);
    this.tractionGain.gain.setTargetAtTime(tractionLevel, t, 0.12);
    this.humGain.gain.setTargetAtTime((notch * 0.05 + effort * 0.04) * (1 + this.tunnel * 0.5), t, 0.15);
    this.humOsc.frequency.setTargetAtTime(52 + speed * 0.35, t, 0.2);

    const rolling = Math.min(1, speed / 110);
    this.rollingGain.gain.setTargetAtTime(rolling * 0.075 * (1 - this.tunnel * 0.35), t, 0.1);
    this.rollingFilter.frequency.setTargetAtTime(300 + speed * 9, t, 0.15);
    this.rumbleGain.gain.setTargetAtTime(rolling * 0.12 * (1 + this.tunnel * 0.9), t, 0.12);
    this.rumbleFilter.frequency.setTargetAtTime(90 + speed * 1.2, t, 0.2);
    this.windGain.gain.setTargetAtTime(rolling * 0.012 * (1 - this.tunnel * 0.8), t, 0.2);
    this.windFilter.frequency.setTargetAtTime(1600 + speed * 14, t, 0.2);

    const brakeHiss = brake * Math.min(1, speed / 40) * 0.055;
    this.brakeGain.gain.setTargetAtTime(brakeHiss, t, 0.08);
    this.brakeFilter.frequency.setTargetAtTime(2200 + speed * 8, t, 0.15);
    const squeal = brake > 0.2 && speed < 16 && speed > 0.5 ? Math.min(1, (16 - speed) / 12) * brake * 0.012 : 0;
    this.squealGain.gain.setTargetAtTime(squeal, t, 0.12);
    this.squealOsc.frequency.setTargetAtTime(2100 + speed * 14, t, 0.2);

    // 鸣笛受隧道影响略闷
    this.hornFilter.frequency.setTargetAtTime(1900 - this.tunnel * 700, t, 0.1);
  }
}
