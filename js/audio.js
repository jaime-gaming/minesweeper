
let ctx = null;
let master = null;
let musicGain = null;
let musicAnalyser = null;
let analyserBins = null;
let analyserWave = null;
let visualizadorBins = null;
let sfxGain = null;
let noiseBuf = null;
let roto = false;
let nivelMusica = 1;
const GANANCIA_MUSICA = 1.3;
const BANDAS_VISUALES = 32;
const lecturaMusica = { nivel: 0, graves: 0, medios: 0, agudos: 0, transiente: 0, espectro: null };
let rmsAnterior = 0;
let gravesAnterior = 0;

function limite01(valor) {
  return Math.max(0, Math.min(1, valor));
}

function seguir(actual, objetivo, ataque = 0.42, salida = 0.12) {
  return actual + (objetivo - actual) * (objetivo > actual ? ataque : salida);
}

function build() {
  if (ctx) return ctx;
  if (roto) return null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      roto = true;
      return null;
    }

    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = audio.enabled ? 0.15 : 0;
    musicGain = ctx.createGain();
    musicGain.gain.value = GANANCIA_MUSICA * nivelMusica;
    musicAnalyser = ctx.createAnalyser();
    musicAnalyser.fftSize = 4096;
    musicAnalyser.smoothingTimeConstant = 0.55;
    musicAnalyser.minDecibels = -88;
    musicAnalyser.maxDecibels = -18;
    analyserBins = new Uint8Array(musicAnalyser.frequencyBinCount);
    analyserWave = new Uint8Array(musicAnalyser.fftSize);
    visualizadorBins = new Float32Array(BANDAS_VISUALES);
    lecturaMusica.espectro = visualizadorBins;
    rmsAnterior = 0;
    gravesAnterior = 0;
    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.9;

    musicAnalyser.connect(musicGain);
    musicGain.connect(master);
    sfxGain.connect(master);
    if (typeof ctx.createDynamicsCompressor === 'function') {
      const compresor = ctx.createDynamicsCompressor();
      compresor.threshold.value = -20;
      compresor.knee.value = 16;
      compresor.ratio.value = 4;
      compresor.attack.value = 0.004;
      compresor.release.value = 0.16;
      master.connect(compresor).connect(ctx.destination);
    } else {
      master.connect(ctx.destination);
    }

    const len = Math.floor(ctx.sampleRate * 2);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    precargarEfectos();
    return ctx;
  } catch (err) {

    roto = true;
    ctx = null;
    master = null;
    return null;
  }
}

function tono(freq, dur, opts = {}) {
  const c = build();
  if (!c || !(freq > 0) || !(dur > 0)) return;

  const t0 = c.currentTime + (opts.delay || 0);
  const ataque = Math.min(0.012, dur * 0.24);
  const salida = Math.min(opts.release || 0.04, dur * 0.44);
  const volumen = Math.max(0.0001, opts.vol ?? 0.2);
  const osc = c.createOscillator();
  const gan = c.createGain();

  osc.type = opts.tipo || 'square';
  osc.frequency.setValueAtTime(freq, t0);
  if (opts.fin > 0) osc.frequency.exponentialRampToValueAtTime(opts.fin, t0 + dur);

  gan.gain.setValueAtTime(0.0001, t0);
  gan.gain.exponentialRampToValueAtTime(volumen, t0 + ataque);
  gan.gain.setValueAtTime(volumen, t0 + dur - salida);
  gan.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(gan).connect(sfxGain || master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function ruido(dur, opts = {}) {
  const c = build();
  if (!c || !noiseBuf || !(dur > 0)) return;

  const t0 = c.currentTime + (opts.delay || 0);
  const src = c.createBufferSource();
  const filtro = c.createBiquadFilter();
  const gan = c.createGain();
  const volumen = Math.max(0.0001, opts.vol ?? 0.28);
  const ataque = Math.max(0.001, opts.ataque ?? Math.min(0.008, dur * 0.2));

  src.buffer = noiseBuf;
  filtro.type = 'lowpass';
  filtro.frequency.setValueAtTime(opts.desde || 2400, t0);
  filtro.frequency.exponentialRampToValueAtTime(opts.hasta || 120, t0 + dur);
  gan.gain.setValueAtTime(0.0001, t0);
  gan.gain.exponentialRampToValueAtTime(volumen, t0 + ataque);
  gan.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(filtro).connect(gan).connect(sfxGain || master);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

function boomSintetico() {

    ruido(1.7, { desde: 1050, hasta: 52, vol: 0.5, ataque: 0.002 });

    tono(57, 1.25, { tipo: 'sine', vol: 0.42, fin: 29, release: 0.6 });

    tono(150, 0.2, { tipo: 'sawtooth', vol: 0.28, fin: 58 });
    tono(320, 0.09, { tipo: 'square', vol: 0.12, fin: 180, delay: 0.012 });

    ruido(0.42, { desde: 3400, hasta: 640, vol: 0.17, delay: 0.085, ataque: 0.004 });

    ruido(1.15, { desde: 320, hasta: 58, vol: 0.2, delay: 0.27 });
    tono(41, 0.9, { tipo: 'triangle', vol: 0.15, fin: 26, delay: 0.22, release: 0.5 });
}

const MUSICA = {
  ambience: { url: 'audio/Ambience.mp3', bucle: true, vol: 0.32 },
  win: { url: 'audio/Win.mp3', bucle: false, vol: 1 },
  death: { url: 'audio/Death.mp3', bucle: false, vol: 1 },
  introMod: { url: 'audio/IntroMod.ogg', bucle: false, vol: 1 },
  hardMod: { url: 'audio/HardMod.ogg', bucle: true, vol: 0.68, fundidoBucle: 1.45 },
  winMod: { url: 'audio/WinMod.ogg', bucle: false, vol: 1.15 },
  deathMod: { url: 'audio/DeathMod.ogg', bucle: false, vol: 1.7 },
};

const EFECTOS = {
  boom: 'audio/Boom.mp3',
};

const buffersFx = new Map();
const fxListos = new Map();

function precargarEfectos() {
  if (!ctx || typeof fetch !== 'function') return;
  for (const nombre of Object.keys(EFECTOS)) {
    if (buffersFx.has(nombre)) continue;
    const peticion = fetch(EFECTOS[nombre])
      .then((r) => {
        if (!r.ok) throw new Error(`audio ${r.status}`);
        return r.arrayBuffer();
      })
      .then((ab) => ctx.decodeAudioData(ab))
      .then((buf) => {
        fxListos.set(nombre, buf);
        return buf;
      });
    buffersFx.set(nombre, peticion);
    peticion.catch(() => buffersFx.delete(nombre));
  }
}

const buffersMusica = new Map();
const iniciosBucle = new Map();

function prepararBucleSuave(buffer, duracionFundido) {
  const muestras = Math.max(1, Math.min(Math.floor(duracionFundido * buffer.sampleRate), Math.floor(buffer.length / 8)));
  for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) {
    const datos = buffer.getChannelData(canal);
    const inicio = buffer.length - muestras;
    for (let i = 0; i < muestras; i += 1) {
      const p = i / Math.max(1, muestras - 1);
      const mezclaInicio = Math.sin(p * Math.PI / 2);
      const mezclaFinal = Math.cos(p * Math.PI / 2);
      const final = inicio + i;
      datos[final] = datos[final] * mezclaFinal + datos[i] * mezclaInicio;
    }
  }
  return muestras / buffer.sampleRate;
}

let actual = null;
let solicitada = null;
let generacion = 0;

function cargarMusica(nombre) {
  if (buffersMusica.has(nombre)) return buffersMusica.get(nombre);
  const c = build();
  if (!c || typeof fetch !== 'function') return Promise.reject(new Error('audio listo'));
  const promesa = fetch(MUSICA[nombre].url)
    .then((r) => {
      if (!r.ok) throw new Error(`audio ${r.status}`);
      return r.arrayBuffer();
    })
    .then((ab) => c.decodeAudioData(ab))
    .then((buf) => {
      const fundidoBucle = MUSICA[nombre].fundidoBucle;
      if (fundidoBucle) iniciosBucle.set(nombre, prepararBucleSuave(buf, fundidoBucle));
      return buf;
    });
  buffersMusica.set(nombre, promesa);
  promesa.catch(() => buffersMusica.delete(nombre));
  return promesa;
}

function detenerMusicaActual(fade = 0.35) {
  generacion += 1;
  solicitada = null;
  const c = ctx;
  const corriente = actual;
  actual = null;
  if (!c || !corriente) return;
  const { src, gan } = corriente;
  try {
    const t = c.currentTime;
    gan.gain.cancelScheduledValues(t);
    if (!(fade > 0)) {
      gan.gain.setValueAtTime(0.0001, t);
      src.stop(t + 0.03);
      return;
    }
    gan.gain.setValueAtTime(Math.max(0.0001, gan.gain.value), t);
    gan.gain.setTargetAtTime(0.0001, t, fade / 4);
    src.stop(t + fade + 0.25);
  } catch (err) {
    try { src.stop(); } catch (err2) {  }
  }
}

let precargaHecha = false;
let precargaModHecha = false;
function precargarTodo() {
  if (precargaHecha) return;
  const c = build();
  if (!c || typeof fetch !== 'function') return;
  precargaHecha = true;
  for (const nombre of Object.keys(MUSICA).filter((n) => !n.endsWith('Mod'))) cargarMusica(nombre);
  precargarEfectos();
}

function precargarModificadores() {
  if (precargaModHecha) return;
  const c = build();
  if (!c || typeof fetch !== 'function') return;
  precargaModHecha = true;
  for (const nombre of Object.keys(MUSICA).filter((n) => n.endsWith('Mod'))) cargarMusica(nombre);
}

const SONIDOS = {
  start() {
    tono(260, 0.085, { tipo: 'triangle', vol: 0.2, fin: 430 });
    tono(620, 0.08, { tipo: 'sine', vol: 0.1, delay: 0.045, fin: 760 });
  },

  reveal({ size = 1 } = {}) {
    const n = Math.min(8, Math.max(1, size | 0));
    const base = 300 + n * 25;
    tono(base, 0.055, { tipo: 'triangle', vol: 0.075, fin: base * 0.82, release: 0.03 });
    tono(base * 1.98, 0.026, { tipo: 'sine', vol: 0.025, delay: 0.008 });
    if (n >= 4) tono(base * 1.5, 0.045, { tipo: 'sine', vol: 0.035, delay: 0.025, fin: base * 1.25 });
  },
  chord() {
    tono(392, 0.065, { tipo: 'triangle', vol: 0.07, fin: 440 });
    tono(587, 0.07, { tipo: 'sine', vol: 0.045, delay: 0.045 });
  },
  flag() {
    tono(190, 0.085, { tipo: 'triangle', vol: 0.13, fin: 118, release: 0.05 });
    tono(840, 0.045, { tipo: 'sine', vol: 0.035, delay: 0.018, fin: 1040 });
  },
  unflag() {
    tono(330, 0.07, { tipo: 'triangle', vol: 0.08, fin: 210, release: 0.05 });
  },
  boom() {
    const c = ctx;
    const buf = fxListos.get('boom');
    if (c && buf) {
      try {
        const src = c.createBufferSource();
        const gan = c.createGain();
        gan.gain.value = 1.25;
        src.buffer = buf;
        src.connect(gan).connect(sfxGain || master);
        src.start(c.currentTime + 0.001);
        return;
      } catch (err) {
        
      }
    }
    boomSintetico();
  },
  ui() {
    tono(440, 0.035, { tipo: 'sine', vol: 0.035, fin: 520 });
  },
  dialog() {
    tono(520, 0.075, { tipo: 'sine', vol: 0.045, fin: 620 });
    tono(780, 0.06, { tipo: 'triangle', vol: 0.018, delay: 0.025 });
  },
  locked() {
    tono(120, 0.075, { tipo: 'triangle', vol: 0.12, fin: 95 });
  },
};

export const audio = {
  enabled: true,

  unlock() {
    try {
      const c = build();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    } catch (err) {
      
    }
    precargarTodo();
  },

  set(on) {
    this.enabled = !!on;
    if (!master || !ctx) return;
    const valor = this.enabled ? 0.15 : 0;
    try {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(valor, ctx.currentTime, 0.025);
    } catch (err) {
      master.gain.value = valor;
    }
  },

  toggle() {
    this.set(!this.enabled);
    return this.enabled;
  },

  setVolumen(porcentaje) {
    const v = Math.max(0, Math.min(100, Math.round(Number(porcentaje) || 0)));
    nivelMusica = v / 100;
    if (!musicGain || !ctx) return;
    try {
      musicGain.gain.cancelScheduledValues(ctx.currentTime);
      musicGain.gain.setTargetAtTime(GANANCIA_MUSICA * nivelMusica, ctx.currentTime, 0.05);
    } catch (err) {
      musicGain.gain.value = GANANCIA_MUSICA * nivelMusica;
    }
  },

  precargar: precargarTodo,
  precargarModificadores,

  musica(nombre, retardoMs = 0, fundido = 1.2, alTerminar = null) {
    if (!this.enabled || !MUSICA[nombre]) return Promise.resolve(null);
    if (actual && actual.nombre === nombre) return Promise.resolve(actual.inicio);
    if (solicitada === nombre) return Promise.resolve(null);
    const c = build();
    if (!c) return Promise.resolve(null);
    detenerMusicaActual(0.85);
    const gen = generacion;
    solicitada = nombre;
    const cfg = MUSICA[nombre];
    return cargarMusica(nombre).then((buf) => {
      if (gen !== generacion) return null;
      if (!this.enabled) {
        if (solicitada === nombre) solicitada = null;
        return null;
      }
      const gan = c.createGain();
      gan.gain.setValueAtTime(0.0001, c.currentTime);
      gan.gain.exponentialRampToValueAtTime(Math.max(0.02, cfg.vol ?? 1), c.currentTime + Math.max(0.05, fundido));
      const src = c.createBufferSource();
      const inicio = c.currentTime + Math.max(0, retardoMs) / 1000;
      src.buffer = buf;
      src.loop = !!cfg.bucle;
      if (src.loop && iniciosBucle.has(nombre)) {
        src.loopStart = iniciosBucle.get(nombre);
        src.loopEnd = buf.duration;
      }
      src.connect(gan).connect(musicAnalyser || musicGain);
      src.addEventListener('ended', () => {
        if (actual && actual.src === src) {
          actual = null;
          if (typeof alTerminar === 'function') alTerminar(nombre);
        }
      });
      src.start(inicio);
      solicitada = null;
      actual = { src, gan, nombre, inicio, duracion: buf.duration };
      return inicio;
    }).catch(() => {
      if (solicitada === nombre) solicitada = null;
      return null;
    });
  },

  duracionMusica(nombre) {
    if (!MUSICA[nombre]) return Promise.resolve(0);
    return cargarMusica(nombre).then((buf) => buf.duration).catch(() => 0);
  },

  tiempoMusica(nombre) {
    if (!ctx || !actual || actual.nombre !== nombre) return null;
    const elapsed = Math.max(0, ctx.currentTime - actual.inicio);
    if (!actual.src.loop || !(actual.duracion > 0)) return elapsed;
    if (elapsed < actual.duracion) return elapsed;
    const inicio = Math.max(0, Number(actual.src.loopStart) || 0);
    const vuelta = Math.max(0.01, actual.duracion - inicio);
    return inicio + ((elapsed - actual.duracion) % vuelta);
  },

  nivelMusica() {
    if (!musicAnalyser || !analyserBins || !analyserWave || !visualizadorBins) {
      lecturaMusica.nivel = 0;
      lecturaMusica.graves = 0;
      lecturaMusica.medios = 0;
      lecturaMusica.agudos = 0;
      lecturaMusica.transiente = 0;
      lecturaMusica.espectro = null;
      return lecturaMusica;
    }

    musicAnalyser.getByteFrequencyData(analyserBins);
    analyserWave.fill(128);
    musicAnalyser.getByteTimeDomainData(analyserWave);
    const anchoBin = ctx.sampleRate / musicAnalyser.fftSize;
    const energiaBanda = (desdeHz, hastaHz) => {
      const desde = Math.max(1, Math.floor(desdeHz / anchoBin));
      const hasta = Math.min(analyserBins.length, Math.ceil(hastaHz / anchoBin));
      let suma = 0;
      const rangoDb = musicAnalyser.maxDecibels - musicAnalyser.minDecibels;
      for (let i = desde; i < hasta; i += 1) {
        const db = musicAnalyser.minDecibels + (analyserBins[i] / 255) * rangoDb;
        const amplitud = 10 ** (db / 20);
        suma += amplitud * amplitud;
      }
      return hasta > desde ? Math.sqrt(suma / (hasta - desde)) : 0;
    };

    let sumaWave = 0;
    for (let i = 0; i < analyserWave.length; i += 1) {
      const muestra = (analyserWave[i] - 128) / 128;
      sumaWave += muestra * muestra;
    }
    const rms = Math.sqrt(sumaWave / analyserWave.length);
    const gravesRaw = energiaBanda(38, 170);
    const mediosRaw = energiaBanda(170, 2200);
    const agudosRaw = energiaBanda(2200, 10000);
    const nivelRaw = limite01(Math.max(rms * 2.6, (gravesRaw * 1.25 + mediosRaw + agudosRaw * 0.75) * 2.15));

    let flujo = 0;
    const minHz = 35;
    const maxHz = Math.min(12000, ctx.sampleRate * 0.45);
    for (let banda = 0; banda < BANDAS_VISUALES; banda += 1) {
      const p0 = banda / BANDAS_VISUALES;
      const p1 = (banda + 1) / BANDAS_VISUALES;
      const desde = Math.max(1, Math.floor((minHz * (maxHz / minHz) ** p0) / anchoBin));
      const hasta = Math.min(analyserBins.length, Math.max(desde + 1, Math.ceil((minHz * (maxHz / minHz) ** p1) / anchoBin)));
      let energia = 0;
      for (let i = desde; i < hasta; i += 1) {
        const muestra = analyserBins[i] / 255;
        energia += muestra * muestra;
      }
      const nivel = limite01(Math.sqrt(energia / Math.max(1, hasta - desde)) * 3.2);
      flujo += Math.max(0, nivel - visualizadorBins[banda]);
      visualizadorBins[banda] = seguir(visualizadorBins[banda], nivel, 0.62, 0.16);
    }

    const transienteRaw = limite01(flujo * 1.35 + Math.max(0, gravesRaw - gravesAnterior) * 4.2 + Math.max(0, rms - rmsAnterior) * 2.0);
    lecturaMusica.nivel = seguir(lecturaMusica.nivel, nivelRaw, 0.38, 0.1);
    lecturaMusica.graves = seguir(lecturaMusica.graves, limite01(gravesRaw * 3.2), 0.5, 0.13);
    lecturaMusica.medios = seguir(lecturaMusica.medios, limite01(mediosRaw * 3.0), 0.42, 0.12);
    lecturaMusica.agudos = seguir(lecturaMusica.agudos, limite01(agudosRaw * 3.6), 0.52, 0.16);
    lecturaMusica.transiente = seguir(lecturaMusica.transiente, transienteRaw, 0.72, 0.18);
    lecturaMusica.espectro = visualizadorBins;
    rmsAnterior = rms;
    gravesAnterior = gravesRaw;
    return lecturaMusica;
  },

  pararMusica(fade = 0.9) {
    detenerMusicaActual(fade);
  },

  pararAmbiente(fade = 0.8) {
    const enMarcha = Boolean(actual && actual.nombre === 'ambience');
    const arrancando = solicitada === 'ambience';
    if (enMarcha || arrancando) detenerMusicaActual(fade);
  },

  pulsoHard(intensidad = 1) {
    if (!this.enabled) return;
    try {
      const fuerza = Math.max(0.35, Math.min(1, Number(intensidad) || 0.35));
      tono(52, 0.34, { tipo: 'sine', vol: 0.28 * fuerza, fin: 34, release: 0.26 });
      tono(104, 0.16, { tipo: 'triangle', vol: 0.1 * fuerza, fin: 68, delay: 0.018, release: 0.12 });
    } catch {
      return;
    }
  },

  retornoHard() {
    if (!this.enabled) return;
    try {
      ruido(0.9, { desde: 2600, hasta: 72, vol: 0.36, ataque: 0.001 });
      tono(42, 1.45, { tipo: 'sine', vol: 0.42, fin: 29, release: 0.7 });
      tono(118, 0.62, { tipo: 'sawtooth', vol: 0.18, fin: 46, delay: 0.025, release: 0.48 });
      tono(740, 0.68, { tipo: 'triangle', vol: 0.075, fin: 370, delay: 0.045, release: 0.52 });
      tono(1110, 0.38, { tipo: 'sine', vol: 0.05, fin: 555, delay: 0.09, release: 0.28 });
    } catch {
      return;
    }
  },

  play(nombre, datos) {
    if (!this.enabled) return;
    try {
      if (!build()) return;
      const fn = SONIDOS[nombre];
      if (fn) fn(datos || {});
    } catch (err) {
      
    }
  },
};

precargarTodo();
