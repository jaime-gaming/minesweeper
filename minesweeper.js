(function () {
'use strict';
const modulos = { board: {}, presets: {}, audio: {}, input: {}, engine: {}, i18n: {}, campaign: {}, main: {} };

(function (modulo) {
'use strict';

class Tablero {

  constructor(cfg, rng = Math.random) {
    const filas = Math.floor(Number(cfg && cfg.filas));
    const columnas = Math.floor(Number(cfg && cfg.columnas));
    const minas = Math.floor(Number(cfg && cfg.minas));
    if (!Number.isFinite(filas) || filas < 2) throw new Error('filas inválidas');
    if (!Number.isFinite(columnas) || columnas < 2) throw new Error('columnas inválidas');
    const total = filas * columnas;
    if (!Number.isFinite(minas) || minas < 1) throw new Error('minas inválidas');
    if (minas > total - 1) throw new Error('demasiadas minas');

    this.filas = filas;
    this.columnas = columnas;
    this.total = total;
    this.minas = minas;
    this.rng = typeof rng === 'function' ? rng : Math.random;
    this.sinProteccion = Boolean(cfg && cfg.sinProteccion);

    this.celdas = Array.from({ length: total }, () => ({
      mina: false,
      adj: 0,
      revelada: false,
      bandera: false,
    }));

    this.sembradas = false;
    this.estado = 'jugando';
    this.reveladas = 0;
    this.banderas = 0;
    this.explosionIndice = -1;
  }

  indice(x, y) {
    return y * this.columnas + x;
  }

  dentro(x, y) {
    return x >= 0 && y >= 0 && x < this.columnas && y < this.filas;
  }

  vecinos(indice) {
    const x = indice % this.columnas;
    const y = Math.floor(indice / this.columnas);
    const out = [];
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (this.dentro(nx, ny)) out.push(this.indice(nx, ny));
      }
    }
    return out;
  }

  sembrar(indiceSeguro) {
    if (this.sembradas) return;
    const zonaSegura = this.sinProteccion ? new Set() : new Set([indiceSeguro, ...this.vecinos(indiceSeguro)]);

    let candidatas = [];
    for (let i = 0; i < this.total; i += 1) {
      if (!zonaSegura.has(i)) candidatas.push(i);
    }
    if (candidatas.length < this.minas) {

      candidatas = [];
      for (let i = 0; i < this.total; i += 1) {
        if (i !== indiceSeguro) candidatas.push(i);
      }
    }

    for (let i = candidatas.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1));
      const tmp = candidatas[i];
      candidatas[i] = candidatas[j];
      candidatas[j] = tmp;
    }
    for (let i = 0; i < this.minas; i += 1) {
      this.celdas[candidatas[i]].mina = true;
    }

    for (let i = 0; i < this.total; i += 1) {
      if (this.celdas[i].mina) continue;
      let n = 0;
      for (const v of this.vecinos(i)) {
        if (this.celdas[v].mina) n += 1;
      }
      this.celdas[i].adj = n;
    }
    this.sembradas = true;
  }

  _revelarZona(indice, cosecha, distanciaBase = 0) {
    const inicio = this.celdas[indice];
    if (inicio.revelada || inicio.bandera) return;

    const cola = [{ i: indice, distancia: distanciaBase }];
    const visto = new Set([indice]);
    let cabeza = 0;
    while (cabeza < cola.length) {
      const { i, distancia } = cola[cabeza];
      cabeza += 1;
      const celda = this.celdas[i];
      if (celda.revelada || celda.bandera) continue;
      celda.revelada = true;
      this.reveladas += 1;
      cosecha.push({ indice: i, distancia });
      if (celda.adj !== 0) continue;
      for (const v of this.vecinos(i)) {
        if (visto.has(v)) continue;
        const vecina = this.celdas[v];
        if (vecina.mina || vecina.revelada || vecina.bandera) continue;
        visto.add(v);
        cola.push({ i: v, distancia: distancia + 1 });
      }
    }
  }

  _comprobarVictoria() {
    if (this.estado !== 'jugando') return false;
    if (this.reveladas === this.total - this.minas) {
      this.estado = 'ganado';

      for (const celda of this.celdas) {
        if (celda.mina) celda.bandera = true;
      }
      this.banderas = this.minas;
      return true;
    }
    return false;
  }

  revelar(indice) {
    const vacio = { reveladas: [], explosion: -1 };
    if (this.estado !== 'jugando') return vacio;
    if (!Number.isInteger(indice) || indice < 0 || indice >= this.total) return vacio;
    const celda = this.celdas[indice];
    if (celda.revelada || celda.bandera) return vacio;

    if (!this.sembradas) this.sembrar(indice);

    if (celda.mina) {
      celda.revelada = true;
      this.reveladas += 1;
      this.estado = 'perdido';
      this.explosionIndice = indice;
      return { reveladas: [{ indice, distancia: 0 }], explosion: indice };
    }

    const cosecha = [];
    this._revelarZona(indice, cosecha, 0);
    const gano = this._comprobarVictoria();
    if (gano) {
      return { reveladas: cosecha, explosion: -1, victoria: true };
    }
    return { reveladas: cosecha, explosion: -1 };
  }

  pulsar(indice) {
    const celda = Number.isInteger(indice) && this.celdas[indice];
    if (celda && celda.revelada) return this.acorde(indice);
    return this.revelar(indice);
  }

  acorde(indice) {
    const vacio = { reveladas: [], explosion: -1 };
    if (this.estado !== 'jugando') return vacio;
    if (!Number.isInteger(indice) || indice < 0 || indice >= this.total) return vacio;
    const celda = this.celdas[indice];
    if (!celda.revelada || celda.adj === 0) return vacio;

    const vs = this.vecinos(indice);
    const banderas = vs.reduce((acc, v) => acc + (this.celdas[v].bandera ? 1 : 0), 0);
    if (banderas !== celda.adj) return vacio;

    const cosecha = [];
    let explosion = -1;
    for (const v of vs) {
      const vecina = this.celdas[v];
      if (vecina.bandera || vecina.revelada) continue;
      if (vecina.mina) {
        vecina.revelada = true;
        this.reveladas += 1;
        cosecha.push({ indice: v, distancia: 0 });
        if (explosion === -1) explosion = v;
        continue;
      }
      this._revelarZona(v, cosecha, 0);
    }

    if (explosion !== -1) {
      this.estado = 'perdido';
      this.explosionIndice = explosion;
      return { reveladas: cosecha, explosion };
    }

    const gano = this._comprobarVictoria();
    return { reveladas: cosecha, explosion: -1, victoria: gano };
  }

  revelarTodo() {
    this.despejadasPorJugador = this.celdas.filter((c) => c.revelada && !c.mina).length;
    for (const celda of this.celdas) {
      celda.revelada = true;
    }
  }

  alternarBandera(indice) {
    if (this.estado !== 'jugando') return null;
    if (!Number.isInteger(indice) || indice < 0 || indice >= this.total) return null;
    const celda = this.celdas[indice];
    if (celda.revelada) return null;
    celda.bandera = !celda.bandera;
    this.banderas += celda.bandera ? 1 : -1;
    return celda.bandera ? 'bandera' : 'sin-bandera';
  }

  contarBanderas() {
    return this.banderas;
  }

  restantesMinas() {
    return this.minas - this.banderas;
  }

  minasOcultas() {
    const out = [];
    for (let i = 0; i < this.total; i += 1) {
      if (this.celdas[i].mina && !this.celdas[i].bandera) out.push(i);
    }
    return out;
  }

  banderasErroneas() {
    const out = [];
    for (let i = 0; i < this.total; i += 1) {
      if (this.celdas[i].bandera && !this.celdas[i].mina) out.push(i);
    }
    return out;
  }
}

  Object.assign(modulo, { Tablero });
})(modulos['board']);

(function (modulo) {
'use strict';

const DIFICULTADES = [
  { id: 'beginner', filas: 9, columnas: 9, minas: 10 },
  { id: 'intermediate', filas: 16, columnas: 16, minas: 40 },
  { id: 'expert', filas: 16, columnas: 30, minas: 99 },
  { id: 'master', filas: 20, columnas: 30, minas: 150 },
  { id: 'nightmare', filas: 24, columnas: 30, minas: 210 },
];

const DIFICULTAD_POR_DEFECTO = 'beginner';

const LIMITES_PERSONALIZADA = {
  filasMin: 5,
  filasMax: 24,
  columnasMin: 5,
  columnasMax: 30,
  minasMin: 1,

  densidadMax: 0.85,
};

function limitesMinas(filas, columnas) {
  const total = Math.max(1, Math.floor(filas) * Math.floor(columnas));
  return {
    min: LIMITES_PERSONALIZADA.minasMin,
    max: Math.max(LIMITES_PERSONALIZADA.minasMin, Math.floor(total * LIMITES_PERSONALIZADA.densidadMax)),
  };
}

function normalizarPersonalizada(cfg) {
  const L = LIMITES_PERSONALIZADA;
  const filas = clampEntero(cfg && cfg.filas, L.filasMin, L.filasMax, 9);
  const columnas = clampEntero(cfg && cfg.columnas, L.columnasMin, L.columnasMax, 9);
  const { min, max } = limitesMinas(filas, columnas);
  const minas = clampEntero(cfg && cfg.minas, min, max, Math.min(max, 10));
  return { filas, columnas, minas };
}

function clampEntero(valor, min, max, defecto) {
  const n = Math.floor(Number(valor));
  if (!Number.isFinite(n)) return defecto;
  return Math.min(max, Math.max(min, n));
}

function dificultadPorId(id) {
  return DIFICULTADES.find((d) => d.id === id) || null;
}

function esDificultadFija(id) {
  return DIFICULTADES.some((d) => d.id === id);
}

  Object.assign(modulo, { DIFICULTADES, DIFICULTAD_POR_DEFECTO, LIMITES_PERSONALIZADA, limitesMinas, normalizarPersonalizada, dificultadPorId, esDificultadFija });
})(modulos['presets']);

(function (modulo) {
'use strict';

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

const audio = {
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

  Object.assign(modulo, { audio });
})(modulos['audio']);

(function (modulo) {
'use strict';

const TECLAS = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  Enter: 'confirm',
  NumpadEnter: 'confirm',
  Space: 'confirm',
  KeyF: 'flag',
  KeyX: 'chord',
  KeyP: 'pause',
  KeyR: 'restart',
  KeyM: 'mute',
  Escape: 'back',
  PageUp: 'scrollUp',
  PageDown: 'scrollDown',
  Home: 'scrollTop',
  End: 'scrollBottom',
};

const BOTONES = { 12: 'up', 13: 'down', 14: 'left', 15: 'right', 0: 'confirm', 1: 'flag', 2: 'chord', 3: 'restart', 9: 'pause' };

const RETARDO_PULSACION_LARGA = 450;

let conversorPunto = null;
function registrarConversorPunto(fn) {
  conversorPunto = typeof fn === 'function' ? fn : null;
}

function puntoACasilla(clientX, clientY) {
  return conversorPunto ? conversorPunto(clientX, clientY) : null;
}

const toque = { id: -1, x: 0, y: 0, activo: false, marcado: false, temporizador: 0 };

function attachInput({ stage, actions }) {
  const fire = (accion, repetido = false, datos) => actions(accion, repetido, datos);

  window.addEventListener('keydown', (e) => {
    if (e.target && typeof e.target.closest === 'function'
      && e.target.closest('input, select, textarea, [contenteditable="true"]')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const accion = TECLAS[e.code];
    if (!accion) return;
    if (e.code === 'Space' || e.code === 'Enter' || e.code.startsWith('Arrow')
      || e.code === 'PageUp' || e.code === 'PageDown' || e.code === 'Home' || e.code === 'End') e.preventDefault();

    const repetible = ['up', 'down', 'left', 'right', 'scrollUp', 'scrollDown', 'scrollTop', 'scrollBottom'].includes(accion);
    if (e.repeat && !repetible) return;
    fire(accion, e.repeat);
  });

  stage.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const celda = puntoACasilla(e.clientX, e.clientY);
    if (celda) fire('flag', false, { ...celda, puntero: true });
  });

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, #overlay')) return;

    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (typeof window.focus === 'function') window.focus();

    if (e.pointerType === 'mouse') {
      const celda = puntoACasilla(e.clientX, e.clientY);
      if (!celda) return;
      if (e.button === 0) fire('confirm', false, { ...celda, puntero: true });
      else if (e.button === 1) {
        e.preventDefault();
        fire('chord', false, { ...celda, puntero: true });
      }
      return;
    }

    toque.id = e.pointerId;
    toque.x = e.clientX;
    toque.y = e.clientY;
    toque.activo = true;
    toque.marcado = false;
    clearTimeout(toque.temporizador);
    toque.temporizador = setTimeout(() => {
      if (!toque.activo || toque.marcado) return;
      toque.marcado = true;
      const celda = puntoACasilla(toque.x, toque.y);
      if (celda) fire('flag', false, { ...celda, puntero: true });
      if (typeof navigator.vibrate === 'function') navigator.vibrate(12);
    }, RETARDO_PULSACION_LARGA);
  });

  stage.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse') return;
    if (!toque.activo || e.pointerId !== toque.id) return;
    toque.activo = false;
    clearTimeout(toque.temporizador);
    if (toque.marcado) return;
    const dx = e.clientX - toque.x;
    const dy = e.clientY - toque.y;
    if (Math.hypot(dx, dy) > 18) return;
    const celda = puntoACasilla(e.clientX, e.clientY);
    if (celda) fire('confirm', false, { ...celda, puntero: true });
  });

  stage.addEventListener('pointercancel', () => {
    toque.activo = false;
    clearTimeout(toque.temporizador);
  });

  let previo = {};
  let conectado = false;

  function leerMando() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    const actual = {};

    if (pad) {
      if (!conectado) {
        conectado = true;
        fire('padConectado');
      }
      const UMBRAL = 0.55;
      const ejeX = pad.axes[0] || 0;
      const ejeY = pad.axes[1] || 0;
      if (ejeX < -UMBRAL) actual.left = true;
      if (ejeX > UMBRAL) actual.right = true;
      if (ejeY < -UMBRAL) actual.up = true;
      if (ejeY > UMBRAL) actual.down = true;
      for (const [indice, nombre] of Object.entries(BOTONES)) {
        const boton = pad.buttons[indice];
        if (boton && (boton.pressed || boton.value > 0.5)) actual[nombre] = true;
      }
    } else if (conectado) {
      conectado = false;
    }

    for (const nombre of ['up', 'down', 'left', 'right', 'confirm', 'flag', 'chord', 'restart', 'pause']) {
      if (actual[nombre] && !previo[nombre]) fire(nombre);
    }

    previo = actual;
    requestAnimationFrame(leerMando);
  }

  if (navigator.getGamepads) requestAnimationFrame(leerMando);
}


  Object.assign(modulo, { registrarConversorPunto, attachInput });
})(modulos['input']);

(function (modulo) {
'use strict';

const { Tablero } = modulos['board'];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ACENTO = '#ff2b2b';
const FUENTE_MONO = 'ui-monospace, "SFMono-Regular", "SF Mono", "Roboto Mono", Menlo, Consolas, monospace';

const COLORES_NUMERO = ['', '#4aa3ff', '#35d07f', '#ff4d4d', '#8f7bff', '#ff7a1f', '#22c8c8', '#ffd60a', '#f2f2f2'];
const COLOR_NUMERO = (n) => COLORES_NUMERO[clamp(n, 1, 8)] || ACENTO;

class Game {
  constructor(cfg, onEvent = () => {}) {
    this.cfg = { ...cfg };
    this.tablero = new Tablero(this.cfg);
    this.onEvent = typeof onEvent === 'function' ? onEvent : () => {};

    this.estado = 'antes';
    this.pausado = false;
    this.tiempoMs = 0;
    this.reloj = 0;
    this.cuentaAtrasMs = Math.max(0, Number(this.cfg.cuentaAtrasMs) || 0);
    this.tiempoRestanteMs = this.cuentaAtrasMs;

    this.cursor = {
      x: Math.floor(this.cfg.columnas / 2),
      y: Math.floor(this.cfg.filas / 2),
    };
    this.cursorVisible = false;
    this.casillaArmada = null;
    this.hover = null;

    this.flashes = [];
    this.shake = 0;
    this.explosionT = -1;
    this.winT = -1;
  }

  emit(type, data) {
    this.onEvent(type, data);
  }

  get filas() { return this.tablero.filas; }
  get columnas() { return this.tablero.columnas; }
  get terminada() { return this.estado === 'ganado' || this.estado === 'perdido'; }
  get minasRestantes() { return this.tablero.restantesMinas(); }
  get tableroRevelado() {

    return this.estado === 'perdido' || this.estado === 'ganado';
  }

  indice(x, y) {
    return this.tablero.indice(x, y);
  }

  dentro(x, y) {
    return this.tablero.dentro(x, y);
  }

  moverCursor(dx, dy) {
    this.cursorVisible = true;
    this.cursor.x = clamp(this.cursor.x + dx, 0, this.columnas - 1);
    this.cursor.y = clamp(this.cursor.y + dy, 0, this.filas - 1);
  }

  _aplicarResultado(resultado, origen) {
    const ahora = this.reloj;
    if (resultado.reveladas && resultado.reveladas.length) {
      const oleada = new Map();
      for (const { indice, distancia } of resultado.reveladas) {
        oleada.set(indice, distancia);
        this.flashes.push({ indice, t0: ahora + distancia * 38 });
      }
      if (this.flashes.length > 900) this.flashes = this.flashes.slice(-500);
      if (origen === 'acorde') this.emit('chord', { size: resultado.reveladas.length });
      this.emit('reveal', { size: resultado.reveladas.length });
    }
    if (resultado.explosion >= 0) {
      this.estado = 'perdido';
      this.explosionT = ahora;
      this.shake = 16;
      this.tablero.revelarTodo();
      this.emit('boom', { indice: resultado.explosion });
      return;
    }
    if (resultado.victoria) {
      this.estado = 'ganado';
      this.winT = ahora;
      this.emit('win', { tiempoMs: this.tiempoMs });
      return;
    }
    if (this.estado === 'antes' && this.tablero.sembradas) this.estado = 'jugando';
  }

  pulsar(x, y) {
    if (this.pausado || this.terminada) return;
    if (!this.dentro(x, y)) return;
    const indice = this.indice(x, y);
    const celda = this.tablero.celdas[indice];
    if (celda.revelada) {
      if (this.cfg.sinAcordes) return;
      this._aplicarResultado(this.tablero.acorde(indice), 'acorde');
      return;
    }
    this._aplicarResultado(this.tablero.revelar(indice), 'revelar');
  }

  acordeEn(x, y) {
    if (this.cfg.sinAcordes || this.pausado || this.terminada) return;
    if (!this.dentro(x, y)) return;
    this._aplicarResultado(this.tablero.acorde(this.indice(x, y)), 'acorde');
  }

  alternarBanderaEn(x, y) {
    if (this.cfg.sinBanderas || this.pausado || this.terminada) return;
    if (!this.dentro(x, y)) return;
    const resultado = this.tablero.alternarBandera(this.indice(x, y));
    if (resultado === 'bandera') this.emit('flag', { on: true });
    else if (resultado === 'sin-bandera') this.emit('unflag', {});
  }

  confirmarCursor() {
    this.pulsar(this.cursor.x, this.cursor.y);
  }

  alternarBanderaCursor() {
    this.alternarBanderaEn(this.cursor.x, this.cursor.y);
  }

  acordeCursor() {
    this.acordeEn(this.cursor.x, this.cursor.y);
  }

  update(dt) {
    const paso = clamp(Number(dt) || 0, 0, 100);
    this.reloj += paso;
    if (this.estado === 'jugando' && !this.pausado) {
      this.tiempoMs += paso;
      if (this.cuentaAtrasMs > 0) {
        this.tiempoRestanteMs = Math.max(0, this.tiempoRestanteMs - paso);
        if (this.tiempoRestanteMs <= 0) {
          this.estado = 'perdido';
          this.explosionT = -1;
          this.tablero.revelarTodo();
          this.emit('timeout', { tiempoMs: this.tiempoMs });
        }
      }
    } else if (this.estado === 'antes' && !this.pausado && this.tablero.sembradas) this.tiempoMs += paso;
    this.shake = Math.max(0, this.shake - paso * 0.05);
    if (this.flashes.length) {
      const limite = this.reloj - 450;
      this.flashes = this.flashes.filter((f) => f.t0 > limite);
    }
  }

  draw(ctx, view) {
    const { cell, ox, oy, width, height, dpr } = view;
    const filas = this.filas;
    const columnas = this.columnas;
    const lado = Math.round(cell);
    const abrir = this.estado === 'ganado';
    const perdido = this.estado === 'perdido';

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    if (this.shake > 0.25) {
      ctx.translate(
        Math.round((Math.random() - 0.5) * this.shake),
        Math.round((Math.random() - 0.5) * this.shake),
      );
    }

    const px = (x) => Math.round(ox + x * cell);
    const py = (y) => Math.round(oy + y * cell);
    const gap = lado >= 17 ? 1 : 0;

    for (let y = 0; y < filas; y += 1) {
      for (let x = 0; x < columnas; x += 1) {
        const i = this.indice(x, y);
        const celda = this.tablero.celdas[i];
        const X = px(x);
        const Y = py(y);
        const esHover = this.hover && this.hover.x === x && this.hover.y === y
          && !celda.revelada && !this.terminada;

        if (celda.revelada) {
          this._celdaAbierta(ctx, X, Y, lado, gap, celda, i);
        } else if (perdido && celda.mina && !celda.bandera) {

          this._celdaAbierta(ctx, X, Y, lado, gap, { mina: true, adj: 0 }, i, true);
        } else {
          this._celdaCerrada(ctx, X, Y, lado, gap, esHover);
          if (celda.bandera) {
            const pop = abrir ? this._popVictoria(x, y) : 1;
            this._bandera(ctx, X, Y, lado, pop);
          }
        }

        if (perdido && celda.bandera && !celda.mina) {

          this._equisMala(ctx, X, Y, lado, gap);
        }
      }
    }

    if (perdido && this.explosionT >= 0 && this.tablero.explosionIndice >= 0) {
      const i = this.tablero.explosionIndice;
      const ex = i % columnas;
      const ey = Math.floor(i / columnas);
      const edad = this.reloj - this.explosionT;
      const X = px(ex);
      const Y = py(ey);
      ctx.fillStyle = ACENTO;
      ctx.fillRect(X, Y, lado, lado);
      this._mina(ctx, X, Y, lado, '#000');
      if (edad < 220) {
        ctx.fillStyle = `rgba(255,255,255,${(1 - edad / 220).toFixed(3)})`;
        ctx.fillRect(X, Y, lado, lado);
      }
    }

    if (abrir && this.winT >= 0) {
      const dur = 950;
      const t = clamp((this.reloj - this.winT - 120) / dur, 0, 1);
      if (t > 0 && t < 1) {
        const diag = Math.hypot(columnas * cell, filas * cell);
        const pasada = (t - 0.5) * (diag * 1.4);
        ctx.save();
        ctx.beginPath();
        ctx.rect(ox, oy, columnas * cell, filas * cell);
        ctx.clip();
        ctx.translate(ox + (columnas * cell) / 2, oy + (filas * cell) / 2);
        ctx.rotate(-Math.PI / 4);
        const ancho = diag * 0.36;
        const gradiente = ctx.createLinearGradient(pasada - ancho / 2, 0, pasada + ancho / 2, 0);
        gradiente.addColorStop(0, 'rgba(255,255,255,0)');
        gradiente.addColorStop(0.5, 'rgba(255,255,255,0.16)');
        gradiente.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradiente;
        ctx.fillRect(pasada - ancho / 2, -diag, ancho, diag * 2);
        ctx.restore();
      }
    }

    for (const f of this.flashes) {
      const edad = this.reloj - f.t0;
      if (edad < 0 || edad > 210) continue;
      const i = f.indice;
      const fx = i % columnas;
      const fy = Math.floor(i / columnas);
      const alfa = edad < 70 ? 0.75 * (1 - edad / 70) : 0;
      if (alfa > 0.01) {
        ctx.fillStyle = `rgba(255,255,255,${alfa.toFixed(3)})`;
        ctx.fillRect(px(fx), py(fy), lado, lado);
      }
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    const W = columnas * cell;
    const H = filas * cell;
    const tramo = Math.max(6, Math.round(cell * 0.7));
    const b = 2;
    ctx.beginPath();
    ctx.moveTo(ox + b, oy + b + tramo); ctx.lineTo(ox + b, oy + b); ctx.lineTo(ox + b + tramo, oy + b);
    ctx.moveTo(ox + W - b - tramo, oy + b); ctx.lineTo(ox + W - b, oy + b); ctx.lineTo(ox + W - b, oy + b + tramo);
    ctx.moveTo(ox + b, oy + H - b - tramo); ctx.lineTo(ox + b, oy + H - b); ctx.lineTo(ox + b + tramo, oy + H - b);
    ctx.moveTo(ox + W - b - tramo, oy + H - b); ctx.lineTo(ox + W - b, oy + H - b); ctx.lineTo(ox + W - b, oy + H - b - tramo);
    ctx.stroke();
    ctx.globalAlpha = 1;

    if (this.casillaArmada && !this.terminada) {
      this._marcas(ctx, px(this.casillaArmada.x), py(this.casillaArmada.y), cell, '#ff2b2b');
    }
    if (this.cursorVisible && !this.terminada) {
      this._marcas(ctx, px(this.cursor.x), py(this.cursor.y), cell, '#fff');
    }

    ctx.restore();
  }

  _marcas(ctx, X, Y, cell, estilo) {
    const c = Math.max(5, Math.round(cell * 0.34));
    const i = 2;
    ctx.strokeStyle = estilo;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(X + i, Y + i + c); ctx.lineTo(X + i, Y + i); ctx.lineTo(X + i + c, Y + i);
    ctx.moveTo(X + cell - i - c, Y + i); ctx.lineTo(X + cell - i, Y + i); ctx.lineTo(X + cell - i, Y + i + c);
    ctx.moveTo(X + i, Y + cell - i - c); ctx.lineTo(X + i, Y + cell - i); ctx.lineTo(X + i + c, Y + cell - i);
    ctx.moveTo(X + cell - i - c, Y + cell - i); ctx.lineTo(X + cell - i, Y + cell - i); ctx.lineTo(X + cell - i, Y + cell - i - c);
    ctx.stroke();
  }

  _celdaCerrada(ctx, X, Y, lado, gap, hover) {

    const ix = X + gap;
    const iy = Y + gap;
    const w = lado - gap * 2;
    ctx.fillStyle = hover ? '#1d1d1d' : '#111111';
    ctx.fillRect(ix, iy, w, w);
  }

  _celdaAbierta(ctx, X, Y, lado, gap, celda, i, forzada = false) {
    ctx.fillStyle = '#070707';
    ctx.fillRect(X + gap, Y + gap, lado - gap * 2, lado - gap * 2);

    if (celda.mina) {
      this._mina(ctx, X, Y, lado, '#f2f2f2');
      return;
    }
    const n = celda.adj;
    if (n > 0) {
      const fuente = Math.round(lado * 0.58);
      ctx.fillStyle = COLOR_NUMERO(n);
      ctx.font = `700 ${fuente}px ${FUENTE_MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), X + lado / 2, Y + lado / 2 + Math.round(lado * 0.05));
    }
  }

  _mina(ctx, X, Y, lado, color) {
    const u = Math.max(1, Math.round(lado / 16));
    const cx = X + lado / 2;
    const cy = Y + lado / 2;
    const tono = color === '#000' ? '#000' : null;

    ctx.fillStyle = tono || 'rgba(0,0,0,0.35)';
    ctx.fillRect(Math.round(cx - 4 * u), Math.round(cy - 2 * u) + 1, 8 * u, 5 * u);

    ctx.fillStyle = color;
    ctx.fillRect(Math.round(cx - 3 * u), Math.round(cy - 3 * u), 6 * u, 6 * u);
    ctx.fillRect(Math.round(cx - 4 * u), Math.round(cy - 2 * u), 8 * u, 4 * u);
    ctx.fillRect(Math.round(cx - 2 * u), Math.round(cy - 4 * u), 4 * u, 8 * u);

    ctx.fillRect(Math.round(cx - u), Math.round(cy - 6 * u), 2 * u, 2 * u);
    ctx.fillRect(Math.round(cx - u), Math.round(cy + 4 * u), 2 * u, 2 * u);
    ctx.fillRect(Math.round(cx - 6 * u), Math.round(cy - u), 2 * u, 2 * u);
    ctx.fillRect(Math.round(cx + 4 * u), Math.round(cy - u), 2 * u, 2 * u);

    ctx.fillRect(Math.round(cx - 5 * u), Math.round(cy - 5 * u), u + (u >> 1), u + (u >> 1));
    ctx.fillRect(Math.round(cx + 4 * u) - (u >> 1), Math.round(cy - 5 * u), u + (u >> 1), u + (u >> 1));
    ctx.fillRect(Math.round(cx - 5 * u), Math.round(cy + 4 * u) - (u >> 1), u + (u >> 1), u + (u >> 1));
    ctx.fillRect(Math.round(cx + 4 * u) - (u >> 1), Math.round(cy + 4 * u) - (u >> 1), u + (u >> 1), u + (u >> 1));
    if (!tono) {

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(cx - 2 * u), Math.round(cy - 2 * u), 2 * u, u);
      ctx.fillRect(Math.round(cx - 3 * u), Math.round(cy - u), u, u);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(Math.round(cx + u), Math.round(cy + u), 2 * u, 2 * u);
    }
  }

  _bandera(ctx, X, Y, lado, escala = 1) {
    if (escala <= 0.02) return;
    const u = Math.max(1, Math.round(lado / 16));
    const cx = Math.round(X + lado / 2);
    const base = Math.round(Y + lado - 3 * u);
    const cima = Math.round(Y + 3.5 * u);
    ctx.save();
    if (escala < 1) {
      ctx.translate(cx, (base + cima) / 2);
      ctx.scale(escala, escala);
      ctx.translate(-cx, -(base + cima) / 2);
    }

    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(cx - u, cima, 2 * u, base - cima);
    ctx.fillStyle = '#8f8f8f';
    ctx.fillRect(cx + u - 1, cima, 1, base - cima);

    ctx.fillStyle = '#f2f2f2';
    ctx.fillRect(cx - u, cima - u, 2 * u, u);

    const px = cx + u;
    ctx.fillStyle = ACENTO;
    ctx.fillRect(px, cima + u, 5 * u, u);
    ctx.fillRect(px, cima + 2 * u, 6 * u, u);
    ctx.fillRect(px, cima + 3 * u, 5 * u, u);

    ctx.fillStyle = '#ff7a7a';
    ctx.fillRect(px, cima + u, 5 * u, 1);
    ctx.fillRect(px, cima + 2 * u, 6 * u, 1);

    ctx.fillStyle = '#a31212';
    ctx.fillRect(px, cima + 3 * u, 5 * u, 1);
    ctx.fillRect(px + 4 * u, cima + 2 * u, 2 * u, u);

    ctx.fillStyle = '#070707';
    ctx.fillRect(px + 5 * u, cima + 2 * u, u, u);

    ctx.fillStyle = '#d8d8d8';
    ctx.fillRect(cx - 3 * u, base, 6 * u, u);
    ctx.fillStyle = '#4a4a4a';
    ctx.fillRect(cx - 3 * u, base + u - 1, 6 * u, 1);
    ctx.restore();
  }

  _equisMala(ctx, X, Y, lado, gap) {
    const m = Math.round(lado * 0.22);
    ctx.strokeStyle = ACENTO;
    ctx.lineWidth = Math.max(2, Math.round(lado * 0.09));
    ctx.beginPath();
    ctx.moveTo(X + m, Y + m);
    ctx.lineTo(X + lado - m, Y + lado - m);
    ctx.moveTo(X + lado - m, Y + m);
    ctx.lineTo(X + m, Y + lado - m);
    ctx.stroke();
  }

  _popVictoria(x, y) {
    if (this.winT < 0) return 1;
    const retraso = (x + y) * 24;
    const t = clamp((this.reloj - this.winT - retraso) / 150, 0, 1);

    if (t <= 0) return 0;
    const s = t < 0.6 ? 1.35 * (t / 0.6) : 1.35 - 0.35 * ((t - 0.6) / 0.4);
    return s;
  }
}

  Object.assign(modulo, { Game });
})(modulos['engine']);

(function (modulo) {
'use strict';

const KEY = 'minesweeper.language';
const STRINGS = {
  es: {
    documentTitle: 'minesweeper.',
    description: 'Buscaminas de bloques en blanco y negro: seis dificultades, modificadores, banderas y récords locales.',
    language: 'Idioma',
    brandTagline: 'treinta campos entre tú y tu casa.',
    sound: 'sonido',
    soundOn: 'activado',
    soundOff: 'silenciado',
    board: 'tablero',
    flag: 'bandera',
    flagMode: 'poner banderas al tocar',
    startSignal: 'despeja el campo',
    focusHint: 'toca el tablero para despertar el teclado',
    fatalTitle: 'el juego no ha arrancado',
    fatalReload: 'recargar limpio',
    noScript: 'este juego necesita su motor en marcha.',
    missingPieces: 'faltan piezas del tablero ({pieces}). vuelve a barajar.',

    play: 'jugar',
    playTag: 'seis dificultades y una personalizada',
    modifiers: 'modificadores',
    modifierChooseBeforeStart: 'elige antes de empezar',
    hardModName: 'hard',
    noFlagsModName: 'sin banderas',
    countdownModName: 'cuenta atrás',
    denseModName: 'campo denso',
    ironModName: 'hierro',
    overloadModName: 'sobrecarga',
    firstClickName: 'primer clic',
    noChordName: 'sin acordes',
    noFlagsRule: 'sin banderas · despeja sin marcar',
    countdownRule: '8 minutos · al llegar a cero, pierdes',
    firstClickRule: 'el primer clic puede ser una mina',
    noChordRule: 'abre cada casilla por separado',
    denseRule: 'más minas · sin acordes',
    ironRule: 'primer clic sin protección · sin banderas',
    overloadRule: '5 minutos · sin acordes',
    modifierUnlock: 'supera {difficulty} en clásico',
    hardModTag: 'el inicio de un gran final',
    hardModNote: 'sin red, sin marcas y contra el reloj: todo se decide en un campo cargado. HardMod acompaña la partida.',
    hardCountdownRule: 'el reloj vence a los cinco minutos',
    runPreviewKicker: 'preparación',
    runPreviewTitle: 'antes del campo',
    previewClassicNote: 'un campo a tu medida. sin modificadores, conserva récords clásicos.',
    previewModifiedNote: 'configuración alterada. esta partida no cambiará récords clásicos.',
    previewModifiersTitle: 'aplica modificadores',
    previewModifiersHint: 'combina reglas para esta partida',
    previewSelected: 'incluido por el modificador elegido',
    previewAllRules: 'siete reglas activas, sin excepciones',
    modifiedRunTag: 'reglas modificadas · sin récord clásico',
    timeLimit: 'límite',
    mines: 'minas',
    hintRunPreview: 'ajusta las reglas o empieza · Esc vuelve',
    modifierIntroTitle: 'umbral',
    modifierModeTag: 'campo especial',
    settingModifierAnimation: 'intro animada de modificadores',
    settingModifierAnimationTag: 'portal sincronizado con IntroMod al entrar en Hard',
    profile: 'perfil',
    profileTag: 'récords, partidas y tasa de victorias',
    settings: 'ajustes',
    menuAria: 'menú principal',
    backToHub: 'volver al hub',

    difficulty: 'dificultad',
    diffBeginner: 'principiante',
    diffBeginnerTag: '9 × 9 · 10 minas',
    diffIntermediate: 'intermedio',
    diffIntermediateTag: '16 × 16 · 40 minas',
    diffExpert: 'experto',
    diffExpertTag: '30 × 16 · 99 minas',
    diffMaster: 'maestro',
    diffMasterTag: '30 × 20 · 150 minas',
    diffNightmare: 'pesadilla',
    diffNightmareTag: '30 × 24 · 210 minas',
    diffCustom: 'personalizada',
    customTagCard: '{columns} × {rows} · {mines} minas',
    classicModes: 'dificultades',
    diffCustomTag: '{filas} × {columnas} · {minas} {unit}',
    best: 'mejor {time}',
    noRecord: 'sin récord',

    custom: 'personalizada',
    customIntro: 'elige una base y dale forma a tu campo.',
    customDecrease: 'reducir {field}',
    customIncrease: 'aumentar {field}',
    customMinReached: 'límite mínimo alcanzado · bloqueado',
    customMaxReached: 'límite máximo alcanzado · bloqueado',
    customPresets: 'plantillas de campo',
    modePreviewTitle: 'campo en marcha',
    modePreviewNote: '{name} · {columns} × {rows} · {mines} minas',
    previewLive: 'en juego',
    customPresetCompact: 'compacto',
    customPresetBalanced: 'equilibrado',
    customPresetWide: 'panorámico',
    customShape: 'tamaño del campo',
    customFieldPreview: 'así se verá',
    customMineOutput: '{mines} minas · {pct} %',
    customRows: 'filas',
    customColumns: 'columnas',
    customMines: 'minas',
    density: 'densidad {pct} %',
    start: 'empezar',

    record: 'récord',

    pause: 'en pausa',
    resume: 'seguir',
    restart: 'reiniciar',
    quitToMenu: 'menú principal',

    youWon: 'despejado.',
    youLost: 'boom.',
    clearedTag: 'despejada',
    winWhisper: 'el campo queda en silencio.',
    deathWhisper: 'el campo no devuelve a nadie.',
    parcelTag: 'parcela',
    clearedIn: 'despejado en {time}',
    newRecord: 'nuevo récord',
    yourRecord: 'tu récord: {time}',
    again: 'otra vez',
    menu: 'menú',
    minesExploded: 'las minas eran {count}',

    profileTitle: 'PERFIL',
    statsGames: 'partidas',
    statsWins: 'victorias',
    statsWinRate: 'tasa de victorias',
    statsBestStreak: 'mejor racha',
    statsBeginner: 'mejor · principiante',
    statsIntermediate: 'mejor · intermedio',
    statsExpert: 'mejor · experto',
    resetProgress: 'borrar progreso',
    resetProgressTag: 'récords, estadísticas y ajustes',
    resetDone: 'progreso borrado',
    confirmResetTitle: 'borrar progreso',
    confirmResetBody: 'se borran los récords, las partidas y los ajustes. no hay vuelta atrás.',
    confirmResetYes: 'borrar todo',
    cancel: 'cancelar',

    settingsTitle: 'AJUSTES',
    settingSound: 'sonido',
    settingTrama: 'trama de fósforo',
    settingTramaTag: 'las líneas horizontales de la pantalla',
    settingDouble: 'doble clic para confirmar',
    settingDoubleTag: 'el primer clic arma la casilla; el segundo la destapa',
    on: 'sí',
    off: 'no',
    back: 'volver',

    hintHome: 'elige una ruta · M silencia',
    hintModes: 'elige dificultad · Esc vuelve',
    hintCustom: '− + ajustan · Enter empieza',
    hintGame: 'flechas mueven · espacio destapa · F bandera · X acorde · R reinicia',
    hintGameTouch: 'toca para destapar · mantén pulsado para la bandera',
    hintPaused: 'sigue la partida con P o Esc',
    hintDead: 'R reintenta · Esc vuelve al menú',
    hintWon: 'R otra vez · Esc vuelve al menú',
    hintProfile: 'récords y estadísticas · Esc vuelve',
    hintSettings: 'M silencia · Esc vuelve',
    hintCampaign: 'las flechas eligen · ↵ abre · Esc vuelve',
    hintStory: '↵ marchar · Esc vuelve',

    campaign: 'campaña',
    campaignTag: 'la treinta · una historia en treinta campos',
    campaignLocked: 'cierra primero el nivel anterior',
    campaignNext: 'siguiente capítulo',
    campaignHud: 'nivel {n} · {name}',
    campaignTagShort: 'op. treinta',
    campaignPrologue: 'la guerra empezó lejos y despacio. ahora ha llamado a tu puerta: una carta con tu nombre y un número de expediente. nadie recuerda haberse ofrecido. nadie pregunta. treinta campos te separan de la vuelta a casa; esta es la historia de los que caminaron antes que tú.',
    actLabel: 'acto {n} · {name}',
    levelCell: 'nivel {n}',
    descend: 'marchar',
    storyDossier: 'exp. nº 0042-a',
    storyContinue: 'seguir',
    storySceneLabel: 'escena de campaña',
    storyProgress: 'diálogo {current} de {total}',
    storySkip: 'saltar al campo',
    casualtyTag: 'baja',
    statTime: 'tiempo',
    statCleared: 'despejadas',
    statBest: 'mejor',
    statMines: 'minas',
    campaignHere: 'tu posición en la operación',
    campaignComplete: 'operación completada. descanse el que la cruzó.',
    descendAgain: 'volver a marchar',
    epilogueKicker: 'el final del campo',
    epilogueTitle: 'has vuelto.',
    epilogueText: 'el último campo es el más silencioso. nadie aplaude; alguien anota tu nombre en un parte que nadie leerá. en algún sitio suena un tren, y esta vez es para ti. treinta campos quedan atrás; una parte de ti se queda en ellos. bienvenido a casa.',
    epilogueCta: 'volver a la puerta',
    statsCampaign: 'campaña',
    statsCampaignTag: 'niveles despejados',
    statsCampaignTotal: 'suma de mejores tiempos',
    statsFieldTime: 'tiempo en el campo',
    groupAudio: 'audio',
    groupImage: 'imagen',
    groupGame: 'juego',
    groupData: 'datos',
    settingVolume: 'volumen de la música',
    settingVolumeTag: 'el ambiente del campo y las piezas de final; los efectos van aparte',
    mapStamp: 'no pisar',
    mapScroll: 'el mapa se desplaza a lo ancho',
    campaignHereShort: 'tu posición',
    lockedShort: 'cerrada',
    preview: 'vista previa',
    previewNote: 'jugando: nivel {n} · {name}',
    routePlay: 'jugar',
    routeCampaign: 'campaña',
    routeModifiers: 'modificadores',
    routeModifierHard: 'hard',
    routeSettings: 'ajustes',
    routeProfile: 'perfil',
    routeBeginner: 'principiante',
    routeIntermediate: 'intermedio',
    routeExpert: 'experto',
    routeCustom: 'personalizada',
  },
  en: {
    documentTitle: 'minesweeper.',
    description: 'A black-and-white block minesweeper: six difficulties, modifiers, flags and local records.',
    language: 'Language',
    brandTagline: 'thirty fields between you and home.',
    sound: 'sound',
    soundOn: 'on',
    soundOff: 'muted',
    board: 'board',
    flag: 'flag',
    flagMode: 'tap to place flags',
    startSignal: 'clear the field',
    focusHint: 'tap the board to wake the keyboard',
    fatalTitle: 'the game did not boot',
    fatalReload: 'reload clean',
    noScript: 'this game needs its engine running.',
    missingPieces: 'board pieces are missing ({pieces}). reload.',

    play: 'play',
    playTag: 'six difficulties and a custom board',
    modifiers: 'modifiers',
    modifierChooseBeforeStart: 'choose before starting',
    hardModName: 'hard',
    noFlagsModName: 'no flags',
    countdownModName: 'countdown',
    denseModName: 'dense field',
    ironModName: 'iron',
    overloadModName: 'overload',
    firstClickName: 'first click',
    noChordName: 'no chords',
    noFlagsRule: 'no flags · clear without marking',
    countdownRule: '8 minutes · run out of time and you lose',
    firstClickRule: 'your first click can hit a mine',
    noChordRule: 'open each cell individually',
    denseRule: 'higher mine density · no chords',
    ironRule: 'no first-click safety · no flags',
    overloadRule: '5 minutes · no chords',
    modifierUnlock: 'clear {difficulty} in classic mode',
    hardModTag: 'the beginning of a grand finale',
    hardModNote: 'no safety net, no flags, and the clock is running: everything comes down to one crowded field. HardMod carries the run.',
    hardCountdownRule: 'the clock runs out after five minutes',
    runPreviewKicker: 'prepare',
    runPreviewTitle: 'before the field',
    previewClassicNote: 'a clean run. without modifiers, classic records count.',
    previewModifiedNote: 'modified setup. this run will not change classic records.',
    previewModifiersTitle: 'apply modifiers',
    previewModifiersHint: 'combine rules for this run',
    previewSelected: 'included by selected modifier',
    previewAllRules: 'seven rules active, no exceptions',
    modifiedRunTag: 'modified rules · no classic record',
    timeLimit: 'time limit',
    mines: 'mines',
    hintRunPreview: 'adjust the rules or start · Esc goes back',
    modifierIntroTitle: 'threshold',
    modifierModeTag: 'special field',
    settingModifierAnimation: 'animated modifiers intro',
    settingModifierAnimationTag: 'portal synced to IntroMod when entering Hard',
    profile: 'profile',
    profileTag: 'records, games and win rate',
    settings: 'settings',
    menuAria: 'main menu',
    backToHub: 'back to hub',

    difficulty: 'DIFFICULTY',
    diffBeginner: 'beginner',
    diffBeginnerTag: '9 × 9 · 10 mines',
    diffIntermediate: 'intermediate',
    diffIntermediateTag: '16 × 16 · 40 mines',
    diffExpert: 'expert',
    diffExpertTag: '30 × 16 · 99 mines',
    diffMaster: 'master',
    diffMasterTag: '30 × 20 · 150 mines',
    diffNightmare: 'nightmare',
    diffNightmareTag: '30 × 24 · 210 mines',
    diffCustom: 'custom',
    customTagCard: '{columns} × {rows} · {mines} mines',
    classicModes: 'difficulties',
    diffCustomTag: '{filas} × {columnas} · {minas} {unit}',
    best: 'best {time}',
    noRecord: 'no record',

    custom: 'custom',
    customIntro: 'pick a starting point, then shape the field your way.',
    customDecrease: 'decrease {field}',
    customIncrease: 'increase {field}',
    customMinReached: 'minimum reached · locked',
    customMaxReached: 'maximum reached · locked',
    customPresets: 'field presets',
    modePreviewTitle: 'field in play',
    modePreviewNote: '{name} · {columns} × {rows} · {mines} mines',
    previewLive: 'live',
    customPresetCompact: 'compact',
    customPresetBalanced: 'balanced',
    customPresetWide: 'wide',
    customShape: 'field size',
    customFieldPreview: 'field preview',
    customMineOutput: '{mines} mines · {pct}%',
    customRows: 'rows',
    customColumns: 'columns',
    customMines: 'mines',
    density: 'density {pct}%',
    start: 'start',

    record: 'best',

    pause: 'paused',
    resume: 'resume',
    restart: 'restart',
    quitToMenu: 'main menu',

    youWon: 'cleared.',
    youLost: 'boom.',
    clearedTag: 'cleared',
    winWhisper: 'the field goes quiet.',
    deathWhisper: 'the field gives no one back.',
    parcelTag: 'parcel',
    clearedIn: 'cleared in {time}',
    newRecord: 'new record',
    yourRecord: 'your record: {time}',
    again: 'again',
    menu: 'menu',
    minesExploded: 'there were {count} mines',

    profileTitle: 'PROFILE',
    statsGames: 'games',
    statsWins: 'wins',
    statsWinRate: 'win rate',
    statsBestStreak: 'best streak',
    statsBeginner: 'best · beginner',
    statsIntermediate: 'best · intermediate',
    statsExpert: 'best · expert',
    resetProgress: 'reset progress',
    resetProgressTag: 'records, stats and settings',
    resetDone: 'progress wiped',
    confirmResetTitle: 'reset progress',
    confirmResetBody: 'records, games and settings will be wiped. there is no undo.',
    confirmResetYes: 'wipe everything',
    cancel: 'cancel',

    settingsTitle: 'SETTINGS',
    settingSound: 'sound',
    settingTrama: 'phosphor scanlines',
    settingTramaTag: 'the horizontal lines on screen',
    settingDouble: 'double-click to confirm',
    settingDoubleTag: 'first click arms the cell; second one reveals it',
    on: 'on',
    off: 'off',
    back: 'back',

    hintHome: 'pick a route · M mutes',
    hintModes: 'pick a difficulty · Esc goes back',
    hintCustom: '− + adjust · Enter starts',
    hintGame: 'arrows move · space reveals · F flag · X chord · R restart',
    hintGameTouch: 'tap to reveal · hold to flag',
    hintPaused: 'resume with P or Esc',
    hintDead: 'R retries · Esc back to menu',
    hintWon: 'R again · Esc back to menu',
    hintProfile: 'records and stats · Esc goes back',
    hintSettings: 'M mutes · Esc goes back',
    hintCampaign: 'arrows pick · ↵ opens · Esc goes back',
    hintStory: '↵ march · Esc goes back',

    campaign: 'campaign',
    campaignTag: 'the thirty · a story in thirty fields',
    campaignLocked: 'beat the previous level first',
    campaignNext: 'next chapter',
    campaignHud: 'level {n} · {name}',
    campaignTagShort: 'op. thirty',
    campaignPrologue: 'the war began far away and slowly. now it has knocked on your door: a letter with your name and a file number. nobody remembers volunteering. nobody asks. thirty fields stand between you and home; this is the story of those who walked before you.',
    actLabel: 'act {n} · {name}',
    levelCell: 'level {n}',
    descend: 'march',
    storyDossier: 'file № 0042-a',
    storyContinue: 'continue',
    storySceneLabel: 'campaign scene',
    storyProgress: 'dialogue {current} of {total}',
    storySkip: 'skip to field',
    casualtyTag: 'casualty',
    statTime: 'time',
    statCleared: 'cleared',
    statBest: 'best',
    statMines: 'mines',
    campaignHere: 'your position in the operation',
    campaignComplete: 'operation complete. rest to those who crossed it.',
    descendAgain: 'march again',
    epilogueKicker: 'the end of the field',
    epilogueTitle: 'you made it home.',
    epilogueText: 'the last field is the quietest. nobody applauds; someone writes your name in a report nobody will read. somewhere a train sounds, and this time it is for you. thirty fields lie behind you; a part of you stays in them. welcome home.',
    epilogueCta: 'back to the doorway',
    statsCampaign: 'campaign',
    statsCampaignTag: 'levels cleared',
    statsCampaignTotal: 'sum of best times',
    statsFieldTime: 'time in the field',
    groupAudio: 'audio',
    groupImage: 'image',
    groupGame: 'game',
    groupData: 'data',
    settingVolume: 'music volume',
    settingVolumeTag: 'the field ambience and the end pieces; the effects stay as they are',
    mapStamp: 'do not step',
    mapScroll: 'the map scrolls sideways',
    campaignHereShort: 'your position',
    lockedShort: 'locked',
    preview: 'preview',
    previewNote: 'playing: level {n} · {name}',
    routePlay: 'play',
    routeCampaign: 'campaign',
    routeModifiers: 'modifiers',
    routeModifierHard: 'hard',
    routeSettings: 'settings',
    routeProfile: 'profile',
    routeBeginner: 'beginner',
    routeIntermediate: 'intermediate',
    routeExpert: 'expert',
    routeCustom: 'custom',
  },
};

let language = 'es';

try {
  const stored = localStorage.getItem(KEY);
  if (stored === 'es' || stored === 'en') language = stored;
} catch (error) {

}

function getLanguage() {
  return language;
}

function setLanguage(value) {
  language = value === 'en' ? 'en' : 'es';
  try {
    localStorage.setItem(KEY, language);
  } catch (error) {

  }
  return language;
}

function t(key, values = {}) {
  let text = STRINGS[language][key] ?? STRINGS.es[key] ?? key;
  if (typeof text !== 'string') return text;
  return text.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match,
  );
}

function unitMinas(count) {
  const n = Number(count);
  if (language === 'en') return n === 1 ? 'mine' : 'mines';
  return n === 1 ? 'mina' : 'minas';
}

function __testClaves() {
  return {
    es: Object.keys(STRINGS.es),
    en: Object.keys(STRINGS.en),
    esValores: STRINGS.es,
    enValores: STRINGS.en,
  };
}

function routeSlug(name) {
  const key = `route${name[0].toUpperCase()}${name.slice(1)}`;
  return t(key);
}

function routeWords() {
  return {
    play: [STRINGS.es.routePlay, STRINGS.en.routePlay],
    campaign: [STRINGS.es.routeCampaign, STRINGS.en.routeCampaign],
    modifiers: [STRINGS.es.routeModifiers, STRINGS.en.routeModifiers],
    modifierHard: [STRINGS.es.routeModifierHard, STRINGS.en.routeModifierHard],
    settings: [STRINGS.es.routeSettings, STRINGS.en.routeSettings],
    profile: [STRINGS.es.routeProfile, STRINGS.en.routeProfile],
    beginner: [STRINGS.es.routeBeginner, STRINGS.en.routeBeginner],
    intermediate: [STRINGS.es.routeIntermediate, STRINGS.en.routeIntermediate],
    expert: [STRINGS.es.routeExpert, STRINGS.en.routeExpert],
    custom: [STRINGS.es.routeCustom, STRINGS.en.routeCustom],
  };
}

  Object.assign(modulo, { getLanguage, setLanguage, t, unitMinas, __testClaves, routeSlug, routeWords });
})(modulos['i18n']);

(function (modulo) {
'use strict';

const ACTOS = [
  { id: 1, inicio: 0, nombreEs: 'alistamiento', nombreEn: 'enlistment', subEs: 'la carta y el juramento', subEn: 'the letter and the oath' },
  { id: 2, inicio: 6, nombreEs: 'el frente', nombreEn: 'the front', subEs: 'la zona minada', subEn: 'the mined zone' },
  { id: 3, inicio: 12, nombreEs: 'la operación', nombreEn: 'the operation', subEs: 'operación puente', subEn: 'operation bridge' },
  { id: 4, inicio: 18, nombreEs: 'el final del campo', nombreEn: 'the end of the field', subEs: 'la vuelta', subEn: 'the way back' },
];

const NIVELES = [

  { act: 1, nombreEs: 'la carta', nombreEn: 'the letter', filas: 6, columnas: 6, minas: 6,
    historiaEs: 'La carta llega un martes. Tu nombre, un número de expediente y una hora. La guerra te ha elegido.',
    historiaEn: 'The letter arrives on a Tuesday. Your name, a file number and an hour. The war has picked you.' },
  { act: 1, nombreEs: 'el cuartel', nombreEn: 'the barracks', filas: 7, columnas: 7, minas: 9,
    historiaEs: 'El cuartel huele a lejía y a miedo nuevo. Firmas tu nombre mil veces, como si eso te hiciera dueño del fusil.',
    historiaEn: 'The barracks smells of bleach and fresh fear. You sign your name a thousand times, as if that made the rifle yours.' },
  { act: 1, nombreEs: 'la prueba', nombreEn: 'the test', filas: 8, columnas: 8, minas: 10,
    historiaEs: 'La prueba: cien hombres en fila y diez minutos para aprender otra manera de mirar el suelo.',
    historiaEn: 'The test: a hundred men in a row and ten minutes to learn another way of looking at the ground.' },
  { act: 1, nombreEs: 'el juramento', nombreEn: 'the oath', filas: 8, columnas: 8, minas: 14,
    historiaEs: 'Juráis sobre un campo de verdad. Prometéis volver, o que al menos lo cuenten.',
    historiaEn: 'You swear over a real field. You promise to return, or at least to be counted.' },
  { act: 1, nombreEs: 'el polígono', nombreEn: 'the range', filas: 9, columnas: 9, minas: 12,
    historiaEs: 'En el polígono todo es de verdad: la saliva, el temblor, las banderas.',
    historiaEn: 'At the range everything is real: the spit, the trembling, the flags.' },
  { act: 1, nombreEs: 'el ascenso', nombreEn: 'the commission', filas: 9, columnas: 9, minas: 16,
    historiaEs: 'Te ascienden a alférez por cumplir un trámite. El tren parte al amanecer.',
    historiaEn: 'You are commissioned for completing a formality. The train leaves at dawn.' },

  { act: 2, nombreEs: 'el convoy', nombreEn: 'the convoy', filas: 10, columnas: 10, minas: 18,
    historiaEs: 'Tres días de tren y un puente cortado. El enemigo vuela los puentes.',
    historiaEn: 'Three days of train and a cut bridge. The enemy blows the bridges.' },
  { act: 2, nombreEs: 'la zona', nombreEn: 'the zone', filas: 10, columnas: 10, minas: 22,
    historiaEs: 'Zona de operaciones. El cartel dice NO PISAR; debajo, alguien escribió todos los nombres.',
    historiaEn: 'Operations zone. The sign says DO NOT STEP; underneath, someone wrote every name.' },
  { act: 2, nombreEs: 'los mapas', nombreEn: 'the maps', filas: 12, columnas: 12, minas: 26,
    historiaEs: 'Los mapas pertenecen a otra guerra: minas sin marcar, memoria de quien no pudo dibujarlas.',
    historiaEn: 'The maps belong to another war: unmarked mines, the memory of those who could not draw them.' },
  { act: 2, nombreEs: 'el sargento', nombreEn: 'the sergeant', filas: 12, columnas: 12, minas: 31,
    historiaEs: 'El sargento te mira como a un trapo viejo. Aquí se pisa con la cabeza, no con los pies.',
    historiaEn: 'The sergeant looks at you like an old rag. Here you step with your head, not your feet.' },
  { act: 2, nombreEs: 'el primer paso', nombreEn: 'the first step', filas: 14, columnas: 14, minas: 34,
    historiaEs: 'Das el primer paso fuera de la trinchera. El silencio pesa más que el acero.',
    historiaEn: 'You take the first step out of the trench. Silence weighs more than steel.' },
  { act: 2, nombreEs: 'la guardia', nombreEn: 'the watch', filas: 14, columnas: 14, minas: 40,
    historiaEs: 'La noche de guardia. Minas nuevas bajo la luna; alguien las siembra cada noche.',
    historiaEn: 'The night watch. New mines under the moon; someone lays them every night.' },

  { act: 3, nombreEs: 'el puente', nombreEn: 'the bridge', filas: 14, columnas: 14, minas: 44,
    historiaEs: 'Operación Puente: cruzar al otro lado. Dos campos, un vado y una radio muerta.',
    historiaEn: 'Operation Bridge: cross to the other side. Two fields, a ford and a dead radio.' },
  { act: 3, nombreEs: 'la brecha', nombreEn: 'the breach', filas: 16, columnas: 16, minas: 40,
    historiaEs: 'La brecha es una raya de luz en la hierba. Más allá, el campo enemigo.',
    historiaEn: 'The breach is a line of light in the grass. Beyond it, the enemy field.' },
  { act: 3, nombreEs: 'el silencio', nombreEn: 'the silence', filas: 16, columnas: 16, minas: 48,
    historiaEs: 'Seis minutos de silencio antes de que la artillería hable. Nadie traga.',
    historiaEn: 'Six minutes of silence before the guns speak. Nobody swallows.' },
  { act: 3, nombreEs: 'el asalto', nombreEn: 'the assault', filas: 16, columnas: 16, minas: 55,
    historiaEs: 'El asalto. Banderas, polvo y el mundo reducido a un metro cuadrado.',
    historiaEn: 'The assault. Flags, dust and the world reduced to one square metre.' },
  { act: 3, nombreEs: 'la retirada', nombreEn: 'the retreat', filas: 16, columnas: 16, minas: 61,
    historiaEs: 'Retirada. Un compañero se ha quedado dentro del campo. La guerra no espera.',
    historiaEn: 'Retreat. A comrade stayed inside the field. War does not wait.' },
  { act: 3, nombreEs: 'el recuento', nombreEn: 'the count', filas: 16, columnas: 16, minas: 66,
    historiaEs: 'El recuento: de cuarenta volvemos nueve. El parte dice «éxito».',
    historiaEn: "The count: of forty, nine return. The report says 'success'." },

  { act: 4, nombreEs: 'el corredor', nombreEn: 'the corridor', filas: 16, columnas: 16, minas: 69,
    historiaEs: 'El corredor: la única ruta hasta el depósito enemigo. Un kilómetro de hierba y muerte.',
    historiaEn: 'The corridor: the only route to the enemy depot. A kilometre of grass and death.' },
  { act: 4, nombreEs: 'el búnker', nombreEn: 'the bunker', filas: 18, columnas: 18, minas: 72,
    historiaEs: 'Bajo el búnker, su sala de mandos. Minada por dentro. Deliberadamente.',
    historiaEn: 'Beneath the bunker, their command room. Mined from the inside. Deliberately.' },
  { act: 4, nombreEs: 'el documento', nombreEn: 'the document', filas: 16, columnas: 20, minas: 70,
    historiaEs: 'Un documento: tus órdenes, firmadas con tu nombre por una mano que no es la tuya.',
    historiaEn: 'A document: your orders, signed with your name by a hand that is not yours.' },
  { act: 4, nombreEs: 'la traición', nombreEn: 'the betrayal', filas: 20, columnas: 20, minas: 78,
    historiaEs: 'Nadie te envió. Esto era un castigo disfrazado de papeleo. Pero ya estás aquí.',
    historiaEn: 'Nobody sent you. This was a punishment dressed as paperwork. But you are here now.' },
  { act: 4, nombreEs: 'el último campo', nombreEn: 'the last field', filas: 18, columnas: 22, minas: 76,
    historiaEs: 'El telegrafista escucha tu clave por última vez. Que el silencio te sea propicio.',
    historiaEn: 'The radio operator hears your callsign for the last time. May the silence be kind to you.' },
  { act: 4, nombreEs: 'el desierto', nombreEn: 'the desert', filas: 22, columnas: 22, minas: 84,
    historiaEs: 'El calor rebota en la arena; cada paso es una conjetura.',
    historiaEn: 'The heat bounces off the sand; every step is a guess.' },
  { act: 4, nombreEs: 'la ciudad', nombreEn: 'the city', filas: 20, columnas: 24, minas: 88,
    historiaEs: 'La ciudad tomada. Mercado nuevo, olor a pólvora y pan fresco. Nadie te reconoce.',
    historiaEn: 'The city taken. A new market, the smell of gunpowder and fresh bread. Nobody recognises you.' },
  { act: 4, nombreEs: 'el almacén', nombreEn: 'the warehouse', filas: 22, columnas: 24, minas: 96,
    historiaEs: 'El almacén. Tu expediente, quemado por orden del mando. Tú sabes caminar.',
    historiaEn: 'The warehouse. Your file, burned by order of the command. You know how to walk.' },
  { act: 4, nombreEs: 'el expediente', nombreEn: 'the file', filas: 24, columnas: 24, minas: 104,
    historiaEs: 'El expediente sobre la mesa. El nombre tachado, el sello roto. Te deben el nombre.',
    historiaEn: 'The file on the table. The name struck through, the seal broken. They owe you your name.' },
  { act: 4, nombreEs: 'la vuelta', nombreEn: 'the way back', filas: 26, columnas: 24, minas: 112,
    historiaEs: 'El tren de vuelta. Los campos se alejan por la ventanilla. Nadie dice nada.',
    historiaEn: 'The train home. The fields slide past the window. Nobody says a word.' },
  { act: 4, nombreEs: 'la puerta', nombreEn: 'the doorway', filas: 26, columnas: 28, minas: 124,
    historiaEs: 'La puerta de casa. Dos golpes. Nadie responde. La abres tú.',
    historiaEn: 'The doorway of home. Two knocks. Nobody answers. You open it yourself.' },
  { act: 4, nombreEs: 'el final del campo', nombreEn: 'the end of the field', filas: 24, columnas: 30, minas: 132,
    historiaEs: 'Limpias el último campo porque no volverás a pisar otro. El campo termina; tú, no.',
    historiaEn: "You clear the last field because you will never tread on another. The field ends; you don't." },
];

function nivelCampana(indice) {
  return NIVELES[indice] || null;
}

function actoDe(indice) {
  const nivel = NIVELES[indice];
  return nivel ? ACTOS.find((a) => a.id === nivel.act) || null : null;
}

function nombreNivel(indice, idioma) {
  const nivel = NIVELES[indice];
  if (!nivel) return '';
  return idioma === 'en' ? nivel.nombreEn : nivel.nombreEs;
}

function historiaNivel(indice, idioma) {
  const nivel = NIVELES[indice];
  if (!nivel) return '';
  return idioma === 'en' ? nivel.historiaEn : nivel.historiaEs;
}

function configNivel(indice) {
  const nivel = NIVELES[indice];
  if (!nivel) return null;
  return { filas: nivel.filas, columnas: nivel.columnas, minas: nivel.minas };
}

// Escenas clave: el resto de los campos conservan su parte breve y reciben
// una viñeta del acto. Cada diálogo está escrito en ambos idiomas.
const ESCENAS = {
  0: {
    arte: 'letter', dialogo: [
      ['RECLUTA', '¿Y si no voy?', 'RECRUIT', 'What if I don’t go?'],
      ['MENSAJERO', 'Entonces vendrá otra carta. Con otro sello.', 'MESSENGER', 'Then another letter will come. With another seal.'],
    ],
  },
  3: {
    arte: 'oath', dialogo: [
      ['SARGENTO', 'Jurad que volveréis.', 'SERGEANT', 'Swear you’ll come back.'],
      ['RECLUTA', '¿Y si el campo no nos deja?', 'RECRUIT', 'What if the field won’t let us?'],
      ['SARGENTO', 'Entonces que alguien recuerde vuestros nombres.', 'SERGEANT', 'Then let someone remember your names.'],
    ],
  },
  5: {
    arte: 'train', dialogo: [
      ['COMPAÑERO', '¿Crees que volveremos por esta vía?', 'COMRADE', 'Think we’ll come back this way?'],
      ['RECLUTA', 'No mires atrás todavía.', 'RECRUIT', 'Don’t look back yet.'],
    ],
  },
  7: {
    arte: 'sign', dialogo: [
      ['RECLUTA', 'Aquí pone «no pisar».', 'RECRUIT', 'It says “do not step”.'],
      ['SARGENTO', 'Lo escribieron después de sembrarlo.', 'SERGEANT', 'They wrote that after they planted it.'],
    ],
  },
  11: {
    arte: 'night', dialogo: [
      ['COMPAÑERO', 'He oído pasos.', 'COMRADE', 'I heard footsteps.'],
      ['RECLUTA', 'No hay nadie ahí.', 'RECRUIT', 'There’s nobody there.'],
      ['COMPAÑERO', 'Eso es lo que me preocupa.', 'COMRADE', 'That’s what worries me.'],
    ],
  },
  12: {
    arte: 'bridge', dialogo: [
      ['RADIO', 'Puente cortado. La radio también.', 'RADIO', 'Bridge is gone. Radio too.'],
      ['RECLUTA', 'Entonces cruzamos por el silencio.', 'RECRUIT', 'Then we cross through the silence.'],
    ],
  },
  17: {
    arte: 'report', dialogo: [
      ['OFICIAL', 'El parte dice éxito.', 'OFFICER', 'The report says success.'],
      ['RECLUTA', '¿Y los que faltan?', 'RECRUIT', 'And the ones who are missing?'],
      ['OFICIAL', 'El parte no pregunta eso.', 'OFFICER', 'The report doesn’t ask that.'],
    ],
  },
  21: {
    arte: 'file', dialogo: [
      ['RECLUTA', 'Esta firma es mía.', 'RECRUIT', 'This signature is mine.'],
      ['COMPAÑERO', 'Pero tú no escribiste esas órdenes.', 'COMRADE', 'But you didn’t write those orders.'],
      ['RECLUTA', 'No. Y aun así me trajeron hasta aquí.', 'RECRUIT', 'No. And still they brought me here.'],
    ],
  },
  27: {
    arte: 'train', dialogo: [
      ['COMPAÑERO', '¿Qué dirás cuando llegues?', 'COMRADE', 'What will you say when you get there?'],
      ['RECLUTA', 'Que he vuelto. Lo demás puede esperar.', 'RECRUIT', 'That I came back. The rest can wait.'],
    ],
  },
  28: {
    arte: 'door', dialogo: [
      ['RECLUTA', 'Dos golpes.', 'RECRUIT', 'Two knocks.'],
      ['VOZ', '¿Quién es?', 'VOICE', 'Who is it?'],
      ['RECLUTA', 'Yo.', 'RECRUIT', 'It’s me.'],
    ],
  },
  29: {
    arte: 'home', dialogo: [
      ['VOZ', '¿Se acabó?', 'VOICE', 'Is it over?'],
      ['RECLUTA', 'El campo, sí.', 'RECRUIT', 'The field is.'],
    ],
  },
};

function escenaNivel(indice, idioma = 'es') {
  const nivel = NIVELES[indice];
  if (!nivel) return null;
  const escena = ESCENAS[indice];
  const acto = actoDe(indice);
  const arteActo = ['letter', 'field', 'bridge', 'file'][Math.max(0, (acto?.id || 1) - 1)];
  if (!escena) {
    return {
      arte: arteActo,
      dialogo: [{
        speaker: idioma === 'en' ? 'FIELD NOTES' : 'PARTE DE CAMPO',
        text: idioma === 'en' ? nivel.historiaEn : nivel.historiaEs,
      }],
      esDialogo: false,
    };
  }
  return {
    arte: escena.arte,
    dialogo: escena.dialogo.map((linea) => ({
      speaker: idioma === 'en' ? linea[2] : linea[0],
      text: idioma === 'en' ? linea[3] : linea[1],
    })),
    esDialogo: true,
  };
}

  Object.assign(modulo, { ACTOS, NIVELES, nivelCampana, actoDe, nombreNivel, historiaNivel, configNivel, escenaNivel });
})(modulos['campaign']);

(function (modulo) {
'use strict';
const { Game } = modulos['engine'];
const { DIFICULTADES, DIFICULTAD_POR_DEFECTO, normalizarPersonalizada, LIMITES_PERSONALIZADA, dificultadPorId, esDificultadFija, limitesMinas } = modulos['presets'];
const { audio } = modulos['audio'];
const { attachInput, registrarConversorPunto } = modulos['input'];
const { t, getLanguage, setLanguage, unitMinas, routeSlug, routeWords } = modulos['i18n'];
const { NIVELES, ACTOS, configNivel, nivelCampana, actoDe, escenaNivel } = modulos['campaign'];

const $ = (sel) => document.querySelector(sel);

function avisar(mensaje) {
  if (typeof window.__minesweeperFallo === 'function') window.__minesweeperFallo(mensaje);
}

function comprobarPiezas() {
  const faltan = [];
  if (!Array.isArray(DIFICULTADES) || DIFICULTADES.length < 5) faltan.push('dificultades');
  if (typeof Game !== 'function') faltan.push('motor');
  if (typeof attachInput !== 'function') faltan.push('controles');
  if (faltan.length) {
    avisar(t('missingPieces', { pieces: faltan.join(', ') }));
    return false;
  }
  return true;
}

const CLAVE = 'minesweeper.v1';
const MOD_HARD = 'modifier-hard';
const MOD_NOFLAGS = 'modifier-no-flags';
const MOD_COUNTDOWN = 'modifier-countdown';
const MOD_FIRST_CLICK = 'modifier-first-click';
const MOD_NO_CHORD = 'modifier-no-chord';
const MOD_DENSE = 'modifier-dense';
const MOD_IRON = 'modifier-iron';
const MOD_OVERLOAD = 'modifier-overload';
const MOD_INTRO_PORTAL_SEGUNDOS = 13;
const MOD_INTRO_FALLBACK_SEGUNDOS = 17.5;
// Short musical cut at 80.57s, followed by the track's larger return at 80.8s.
const HARD_BREAK_START = 80.52;
const HARD_RETURN_START = 80.79;
const HARD_RETURN_DURATION = 2.6;
const MOD_CUENTA_ATRAS_MS = 8 * 60 * 1000;
const MODIFICADORES = [
  { id: MOD_FIRST_CLICK, nombre: 'firstClickName', regla: 'firstClickRule', desbloqueo: 'beginner', tablero: { filas: 9, columnas: 9, minas: 10 }, reglas: { sinProteccion: true }, color: '#efad58' },
  { id: MOD_NO_CHORD, nombre: 'noChordName', regla: 'noChordRule', desbloqueo: 'intermediate', tablero: { filas: 16, columnas: 16, minas: 40 }, reglas: { sinAcordes: true }, color: '#83c995' },
  { id: MOD_NOFLAGS, nombre: 'noFlagsModName', regla: 'noFlagsRule', desbloqueo: 'master', tablero: { filas: 16, columnas: 16, minas: 40 }, reglas: { sinBanderas: true }, color: '#b58cff' },
  { id: MOD_COUNTDOWN, nombre: 'countdownModName', regla: 'countdownRule', desbloqueo: 'nightmare', tablero: { filas: 16, columnas: 30, minas: 99 }, reglas: { cuentaAtrasMs: MOD_CUENTA_ATRAS_MS }, color: '#4ecbd2' },
  { id: MOD_DENSE, nombre: 'denseModName', regla: 'denseRule', desbloqueo: 'expert', tablero: { filas: 16, columnas: 16, minas: 80 }, densidad: 0.3125, reglas: { sinAcordes: true }, color: '#ff8a4c' },
  { id: MOD_IRON, nombre: 'ironModName', regla: 'ironRule', desbloqueo: 'nightmare', tablero: { filas: 16, columnas: 30, minas: 99 }, reglas: { sinProteccion: true, sinBanderas: true }, color: '#d2d2d2' },
  { id: MOD_OVERLOAD, nombre: 'overloadModName', regla: 'overloadRule', desbloqueo: MOD_HARD, tablero: { filas: 20, columnas: 30, minas: 150 }, reglas: { cuentaAtrasMs: 5 * 60 * 1000, sinAcordes: true }, color: '#cc76ff' },
  { id: MOD_HARD, nombre: 'hardModName', regla: 'hardModTag', desbloqueo: 'nightmare', tablero: { filas: 16, columnas: 16, minas: 80 }, reglas: { sinProteccion: true, sinAcordes: true, sinBanderas: true, cuentaAtrasMs: 5 * 60 * 1000 }, color: '#ff454d' },
];
const MODS_HARD_ACTIVOS = MODIFICADORES.filter((mod) => mod.id !== MOD_HARD).map((mod) => mod.id);

function esModoModificador(modo) {
  return typeof modo === 'string' && modo.startsWith('modifier-');
}

function nuevoRegistro() {
  return {
    best: { ...DIFICULTADES.reduce((mejores, dificultad) => ({ ...mejores, [dificultad.id]: 0 }), {}), [MOD_HARD]: 0 },
    stats: { games: 0, wins: 0, streak: 0, bestStreak: 0, timeMs: 0 },
    sound: true,
    trama: true,
    dobleClick: false,
    animacionMod: true,
    volumen: 100,
    custom: { filas: 9, columnas: 16, minas: 40 },
    campaign: { unlocked: 1, best: {} },
  };
}

function leerGuardado() {
  const datos = nuevoRegistro();
  let bruto = null;
  try {
    bruto = JSON.parse(localStorage.getItem(CLAVE) || 'null');
  } catch (err) {
    return datos;
  }
  if (!bruto || typeof bruto !== 'object') return datos;

  for (const clave of Object.keys(datos.best)) {
    const valor = Number(bruto.best && bruto.best[clave]);
    datos.best[clave] = Number.isFinite(valor) && valor > 0 ? Math.floor(valor) : 0;
  }
  if (!datos.best[MOD_HARD]) {
    const recordVoidAnterior = Number(bruto.best && bruto.best.void);
    if (Number.isFinite(recordVoidAnterior) && recordVoidAnterior > 0) {
      datos.best[MOD_HARD] = Math.floor(recordVoidAnterior);
    }
  }
  const st = bruto.stats || {};
  for (const campo of ['games', 'wins', 'streak', 'bestStreak', 'timeMs']) {
    datos.stats[campo] = Math.max(0, Math.floor(Number(st[campo])) || 0);
  }
  const volumen = Math.floor(Number(bruto.volumen));
  datos.volumen = Number.isFinite(volumen) ? Math.max(0, Math.min(100, volumen)) : 100;
  if (typeof bruto.sound === 'boolean') datos.sound = bruto.sound;
  if (typeof bruto.trama === 'boolean') datos.trama = bruto.trama;
  if (typeof bruto.dobleClick === 'boolean') datos.dobleClick = bruto.dobleClick;
  if (typeof bruto.animacionMod === 'boolean') datos.animacionMod = bruto.animacionMod;
  if (bruto.custom && typeof bruto.custom === 'object') {
    datos.custom = normalizarPersonalizada(bruto.custom);
  }
  const camp = bruto.campaign || {};
  if (camp && typeof camp === 'object') {
    const unlocked = Math.floor(Number(camp.unlocked));
    datos.campaign.unlocked = Number.isFinite(unlocked)
      ? Math.min(NIVELES.length, Math.max(1, unlocked))
      : 1;
    const mejores = camp.best && typeof camp.best === 'object' ? camp.best : {};
    for (const clave of Object.keys(mejores)) {
      const i = Number(clave);
      const valor = Math.floor(Number(mejores[clave]));
      if (Number.isInteger(i) && i >= 0 && i < NIVELES.length && Number.isFinite(valor) && valor > 0) {
        datos.campaign.best[i] = valor;
      }
    }
  }
  return datos;
}

const guardado = leerGuardado();

function guardar() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(guardado));
  } catch (err) {
    
  }
}

const app = {
  pantalla: 'home',
  juego: null,
  modo: DIFICULTAD_POR_DEFECTO,
  nivel: null,
  historia: null,
  historiaDialogo: 0,
  modIntroFallbackStart: 0,
  modIntroTail: false,
  modIntroToken: 0,
  preRun: null,
  modificadoresActivos: [],
  record: false,
  flagMode: false,
  demo: null,
  demoModo: 'campaign',
  modificadoresMenu: [],
  demoAcum: 0,
  mapaSel: null,
  resetDesde: 'profile',
  hud: { meta: '', score: '', timer: '', best: '' },
};

const BASE_PATH = (typeof location !== 'undefined' && location.protocol === 'file:') ? './' : '/';

const HUB_URL = 'https://classic.jaime-gaming.com/?from=minesweeper';
const CLAVE_ORIGEN = 'minesweeper.from';

function llegaDelHub() {
  let origen = '';
  try {
    origen = new URLSearchParams(location.search).get('from') || '';
  } catch (err) {
    origen = '';
  }
  if (origen === 'hub') {
    try {
      sessionStorage.setItem(CLAVE_ORIGEN, 'hub');
    } catch (err) {

    }
    return true;
  }
  try {
    return sessionStorage.getItem(CLAVE_ORIGEN) === 'hub';
  } catch (err) {
    return false;
  }
}

const vieneDelHub = llegaDelHub();
const RUTAS = { listas: false, restaurando: false };
const ALIAS_RUTA = routeWords();

const vista = { cell: 24, ox: 0, oy: 0, width: 480, height: 480, dpr: 1 };
const vistaDemo = { cell: 10, ox: 0, oy: 0, width: 232, height: 150, dpr: 2 };

const el = {
  topbar: $('#topbar'),
  brand: $('.brand'),
  stage: $('#stage'),
  canvas: $('#board'),
  overlay: $('#overlay'),
  senal: $('#senal'),
  hint: $('#hint'),
  meta: $('#hud-meta'),
  score: $('#hud-score'),
  timer: $('#hud-timer'),
  best: $('#hud-best'),
  langSwitch: $('#lang-switch'),
  avisoFoco: $('#aviso-foco'),
  flagToggle: $('#flag-toggle'),
  app: $('#app'),
  luto: $('#luto'),
  barrido: $('#barrido'),
  ruido: $('#ruido'),
  lupa: $('#lupa'),
  modAtmosfera: $('#mod-atmosfera'),
  demoCtx: null,
};

const dosDigitos = (n) => String(n).padStart(2, '0');

function formatoTiempo(ms) {
  const total = Math.max(0, Math.floor(Number(ms) / 1000));
  const minutos = Math.floor(total / 60);
  const segundos = total % 60;
  return `${minutos}:${dosDigitos(segundos)}`;
}

function nombreDificultad(id) {
  if (esModoModificador(id)) return t(modifierNameKey(id));
  const etiquetas = {
    beginner: 'Beginner', intermediate: 'Intermediate', expert: 'Expert', master: 'Master', nightmare: 'Nightmare',
  };
  if (etiquetas[id]) return t(`diff${etiquetas[id]}`);
  return t('diffCustom');
}

function configDeModo(id) {
  if (esModoModificador(id)) {
    const spec = MODIFICADORES.find((mod) => mod.id === id);
    return spec ? {
      ...spec.tablero,
      sinBanderas: false,
      cuentaAtrasMs: 0,
      sinProteccion: false,
      sinAcordes: false,
      ...(id === MOD_HARD ? spec.reglas : {}),
    } : null;
  }
  if (esDificultadFija(id)) {
    const d = dificultadPorId(id);
    return { filas: d.filas, columnas: d.columnas, minas: d.minas };
  }
  return { ...guardado.custom };
}

function configConModificadores(modo, activos = []) {
  const base = configDeModo(modo);
  if (!base) return null;
  if (modo === MOD_HARD) return { ...base, modificadoresActivos: MODS_HARD_ACTIVOS.slice() };

  const cfg = { ...base, sinBanderas: false, sinProteccion: false, sinAcordes: false, cuentaAtrasMs: 0 };
  for (const id of activos) {
    const spec = MODIFICADORES.find((mod) => mod.id === id && mod.id !== MOD_HARD);
    if (!spec) continue;
    if (spec.densidad) {
      const celdas = cfg.filas * cfg.columnas;
      cfg.minas = Math.min(celdas - 1, Math.max(cfg.minas, Math.floor(celdas * spec.densidad)));
    }
    for (const [clave, valor] of Object.entries(spec.reglas || {})) {
      if (clave === 'cuentaAtrasMs') {
        cfg.cuentaAtrasMs = cfg.cuentaAtrasMs ? Math.min(cfg.cuentaAtrasMs, valor) : valor;
      } else if (typeof valor === 'boolean') cfg[clave] = cfg[clave] || valor;
    }
  }
  return { ...cfg, modificadoresActivos: [...new Set(activos)] };
}

function nombreNivel(indice) {
  const nivel = nivelCampana(indice);
  if (!nivel) return '';
  return getLanguage() === 'en' ? nivel.nombreEn : nivel.nombreEs;
}

function nombreActo(acto) {
  return getLanguage() === 'en' ? acto.nombreEn : acto.nombreEs;
}

function campañaHechos() {
  return Object.keys(guardado.campaign.best).length;
}

function campañaSiguiente() {
  for (let i = 0; i < NIVELES.length; i += 1) {
    if (!guardado.campaign.best[i]) return i;
  }
  return NIVELES.length - 1;
}

function esTactil() {
  return window.matchMedia('(pointer: coarse)').matches;
}

const FOCO_SEL = '.row:not(.stat), .acciones button, .historia-acciones button, .dificultad-card, .dificultad-detalle-info button, .modificador-card:not(:disabled), .run-preview-head button, .run-preview-toggle:not(:disabled), .custom-preset, .paso-control:not(:disabled), .custom-density input, .mapa-nodo, .hub-volver';
let focoIndice = -1;

function actualizarAlineacionOverlay() {
  const tieneDesplazamiento = el.overlay.classList.contains('abierto')
    && el.overlay.scrollHeight > el.overlay.clientHeight + 1;
  el.overlay.classList.toggle('scrollable', tieneDesplazamiento);
}

function ponerOverlay(html, variante) {
  const esBarra = Boolean(html) && (variante === 'muerte' || variante === 'victoria');
  if (!esBarra && huecoFin) {
    huecoFin = 0;
    el.stage.style.paddingBottom = '';
    ajustarLienzo();
  }
  el.overlay.classList.toggle('muerte', Boolean(html) && variante === 'muerte');
  el.overlay.classList.toggle('victoria', Boolean(html) && variante === 'victoria');
  if (!html) {
    el.overlay.classList.remove('abierto', 'scrollable');
    el.overlay.innerHTML = '';
    focoIndice = -1;
    return;
  }
  el.overlay.innerHTML = html;
  el.overlay.classList.add('abierto');
  el.overlay.scrollTop = 0;
  actualizarAlineacionOverlay();
}

function filasDelOverlay() {
  return Array.from(el.overlay.querySelectorAll(FOCO_SEL));
}

function pintarFoco(ajustarScroll = true) {
  const filas = filasDelOverlay();
  filas.forEach((nodo, i) => nodo.classList.toggle('sel', i === focoIndice));
  const sel = filas[focoIndice];
  actualizarDemoDesdeFoco(sel);
  if (ajustarScroll && sel && typeof sel.scrollIntoView === 'function') {
    sel.scrollIntoView({ block: 'nearest' });
  }
}

function moverFoco(paso) {
  const filas = filasDelOverlay();
  if (!filas.length) return;
  focoIndice = ((focoIndice + paso) % filas.length + filas.length) % filas.length;
  pintarFoco();
  audio.play('ui');
}

function enfocarPrimero() {
  focoIndice = 0;
  pintarFoco(false);
}

function activarFoco() {
  const activo = document.activeElement;
  if (activo && activo.classList && activo.classList.contains('hub-volver')) {
    activo.click();
    return;
  }
  const filas = filasDelOverlay();
  const sel = filas[focoIndice];
  if (sel && typeof sel.click === 'function') sel.click();
}

const barrido = { ctx: null, ancho: 0, alto: 0, dpr: 1, t: 0, activo: false, celdas: null };
const DURACION_BARRIDO = 260;

function sinMovimiento() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (err) {
    return false;
  }
}

function ajustarBarrido() {
  const lienzo = el.barrido;
  if (!lienzo) return false;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  barrido.ancho = window.innerWidth;
  barrido.alto = window.innerHeight;
  barrido.dpr = dpr;
  lienzo.width = Math.round(barrido.ancho * dpr);
  lienzo.height = Math.round(barrido.alto * dpr);
  lienzo.style.width = `${barrido.ancho}px`;
  lienzo.style.height = `${barrido.alto}px`;
  barrido.ctx = lienzo.getContext('2d');
  const lado = Math.max(18, Math.round(Math.min(barrido.ancho, barrido.alto) / 18));
  barrido.lado = lado;
  barrido.celdas = [];
  for (let y = 0; y * lado < barrido.alto + lado; y += 1) {
    for (let x = 0; x * lado < barrido.ancho + lado; x += 1) {
      barrido.celdas.push({ x, y, orden: x + y, aleatorio: Math.random() });
    }
  }
  return true;
}

function pintarBarrido(progreso) {
  const { ctx } = barrido;
  if (!ctx) return;
  const { ancho, alto, dpr, lado } = barrido;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, ancho, alto);
  const maxOrden = Math.ceil(ancho / lado) + Math.ceil(alto / lado);
  const barridoPos = progreso * (maxOrden + 3) - 1.5;
  ctx.fillStyle = '#000';
  for (const celda of barrido.celdas) {
    const d = celda.orden + celda.aleatorio * 1.4;
    if (d < barridoPos - 1.3) continue;
    if (d > barridoPos + 1.3) continue;
    ctx.fillRect(celda.x * lado, celda.y * lado, lado + 0.5, lado + 0.5);
  }
}

function taparPantalla() {
  if (sinMovimiento()) return;

  if (!ajustarBarrido()) return;
  if (el.barrido.hidden) el.barrido.hidden = false;
  barrido.t = 0;
  barrido.activo = true;
}

function pasoBarrido(dt) {
  if (!barrido.activo) return;
  barrido.t += dt;
  const progreso = clamp01(barrido.t / DURACION_BARRIDO);
  pintarBarrido(progreso);
  if (progreso >= 1) {
    barrido.activo = false;
    el.barrido.hidden = true;
  }
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

const DURACION_RUIDO = 800;
const ruidoFx = { t: 0, pintado: 0, activo: false, persistente: false, lienzoBase: null, img: null, ctxBase: null, ctxLienzo: null };

function ajustarRuido() {
  const lienzo = el.ruido;
  if (!lienzo) return;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  lienzo.width = Math.round(window.innerWidth * dpr);
  lienzo.height = Math.round(window.innerHeight * dpr);
  lienzo.style.width = `${window.innerWidth}px`;
  lienzo.style.height = `${window.innerHeight}px`;

  const ladoX = 180, ladoY = 100;
  if (!ruidoFx.lienzoBase) {
    ruidoFx.lienzoBase = document.createElement('canvas');
  }
  ruidoFx.lienzoBase.width = ladoX;
  ruidoFx.lienzoBase.height = ladoY;
  ruidoFx.ctxBase = ruidoFx.lienzoBase.getContext('2d');
  ruidoFx.ctxLienzo = lienzo.getContext('2d');
  ruidoFx.img = ruidoFx.ctxBase.createImageData(ladoX, ladoY);
}

function activarEfectoTv() {
  if (sinMovimiento()) return;
  if (ruidoFx.persistente) return;
  ajustarRuido();
  const lienzo = el.ruido;
  if (lienzo && lienzo.hidden) lienzo.hidden = false;
  ruidoFx.t = 0;
  ruidoFx.activo = true;
  ruidoFx.persistente = true;
  if (el.app) {
    el.app.classList.add('tv-muerte');
    el.app.classList.add('tv-entrada');
    setTimeout(() => el.app && el.app.classList.remove('tv-entrada'), 950);
  }
}

function desactivarEfectoTv() {
  if (!ruidoFx.activo && !ruidoFx.persistente) return;
  ruidoFx.activo = false;
  ruidoFx.persistente = false;
  const lienzo = el.ruido;
  if (lienzo) {
    const c = lienzo.getContext('2d');
    if (c) c.clearRect(0, 0, lienzo.width, lienzo.height);
    lienzo.hidden = true;
  }
  if (el.app) el.app.classList.remove('tv-muerte', 'tv-entrada');
}

const RETARDO_REVELADO = 1000;
let lutoTemporizador = 0;

function activarLuto() {
  const l = el.luto;
  if (!l) return;
  if (l.classList.contains('revelado')) return;
  l.classList.add('activo');
}

function revelarTableroFin() {
  const l = el.luto;
  if (!l || !l.classList.contains('activo')) return;
  l.classList.add('revelado');
}

function ocultarLuto() {
  const l = el.luto;
  if (l) l.classList.remove('activo', 'revelado');
  if (lutoTemporizador) {
    clearTimeout(lutoTemporizador);
    lutoTemporizador = 0;
  }
}

function pasoRuido(dt) {
  if (!ruidoFx.activo) return;
  ruidoFx.t += dt;
  ruidoFx.pintado += dt;
  const cadencia = ruidoFx.persistente ? 33 : 16;
  if (ruidoFx.pintado < cadencia) return;
  ruidoFx.pintado = 0;
  const progreso = clamp01(ruidoFx.t / DURACION_RUIDO);
  const lienzo = el.ruido;
  const ctx = ruidoFx.ctxLienzo || (lienzo ? lienzo.getContext('2d') : null);
  const { img, lienzoBase } = ruidoFx;
  const ctxBase = ruidoFx.ctxBase || (lienzoBase ? lienzoBase.getContext('2d') : null);
  if (ctx && img && lienzoBase && ctxBase) {
    const datos = img.data;
    const intensidad = ruidoFx.persistente ? 0.3 + (1 - progreso) * 0.28 : 1 - progreso * 0.72;
    for (let i = 0; i < datos.length; i += 4) {
      const v = Math.random() < 0.42 ? Math.random() * 255 : 0;
      datos[i] = v;
      datos[i + 1] = v;
      datos[i + 2] = v;
      datos[i + 3] = 255 * intensidad * (Math.random() < 0.8 ? 1 : 0.25);
    }
    ctxBase.putImageData(img, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.7;
    ctx.drawImage(lienzoBase, 0, 0, lienzo.width, lienzo.height);

    for (const banda of [0.31, 0.68]) {
      if (Math.random() < 0.55) {
        const sy = Math.floor(lienzo.height * banda * Math.random());
        const alto = Math.max(4, Math.floor(lienzo.height * (0.015 + Math.random() * 0.05)));
        const desplaz = (Math.random() - 0.5) * lienzo.width * 0.09;
        ctx.drawImage(lienzo, 0, sy, lienzo.width, alto, desplaz, sy, lienzo.width, alto);
      }
    }
    ctx.globalAlpha = 1;
  }
  if (progreso >= 1 && !ruidoFx.persistente) {
    ruidoFx.activo = false;
    if (el.ruido) {
      const c = el.ruido.getContext('2d');
      if (c) c.clearRect(0, 0, el.ruido.width, el.ruido.height);
      el.ruido.hidden = true;
    }
    if (el.app) el.app.classList.remove('tv-muerte', 'tv-entrada');
  }
}

const LUPA_LADO = 190;
const LUPA_ZOOM = 3;

function pintarLupa(evento) {
  const lienzo = el.lupa;
  const origen = el.canvas;
  if (!lienzo || !origen) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (lienzo.width !== LUPA_LADO * dpr) {
    lienzo.width = LUPA_LADO * dpr;
    lienzo.height = LUPA_LADO * dpr;
  }
  const rect = origen.getBoundingClientRect();

  const mx = (evento.clientX - rect.left) * (origen.width / rect.width);
  const my = (evento.clientY - rect.top) * (origen.height / rect.height);
  const lado = (LUPA_LADO * (origen.width / rect.width)) / LUPA_ZOOM;
  const sx = mx - lado / 2;
  const sy = my - lado / 2;
  const ctx = lienzo.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);

  const recorteX = Math.max(0, sx);
  const recorteY = Math.max(0, sy);
  const solapeX = Math.min(origen.width, sx + lado) - recorteX;
  const solapeY = Math.min(origen.height, sy + lado) - recorteY;
  if (solapeX > 0 && solapeY > 0) {
    ctx.drawImage(
      origen,
      recorteX, recorteY, solapeX, solapeY,
      (recorteX - sx) * (lienzo.width / lado), (recorteY - sy) * (lienzo.height / lado),
      solapeX * (lienzo.width / lado), solapeY * (lienzo.height / lado),
    );
  }

  const m = Math.round(9 * dpr);
  const largo = Math.round(16 * dpr);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1, Math.round(dpr));
  ctx.beginPath();
  ctx.moveTo(m, m + largo); ctx.lineTo(m, m); ctx.lineTo(m + largo, m);
  ctx.moveTo(lienzo.width - m - largo, m); ctx.lineTo(lienzo.width - m, m); ctx.lineTo(lienzo.width - m, m + largo);
  ctx.moveTo(m, lienzo.height - m - largo); ctx.lineTo(m, lienzo.height - m); ctx.lineTo(m + largo, lienzo.height - m);
  ctx.moveTo(lienzo.width - m - largo, lienzo.height - m); ctx.lineTo(lienzo.width - m, lienzo.height - m); ctx.lineTo(lienzo.width - m, lienzo.height - m - largo);
  ctx.stroke();

  const margen = 14;
  const ancho = LUPA_LADO;
  let x = evento.clientX + margen;
  let y = evento.clientY + margen;
  if (x + ancho > window.innerWidth - 8) x = evento.clientX - ancho - margen;
  if (y + ancho > window.innerHeight - 8) y = evento.clientY - ancho - margen;
  lienzo.style.left = `${Math.max(8, x)}px`;
  lienzo.style.top = `${Math.max(8, y)}px`;
  if (lienzo.hidden) lienzo.hidden = false;
}

function ocultarLupa() {
  if (el.lupa) el.lupa.hidden = true;
}

const PISTAS = {
  home: 'hintHome',
  modes: 'hintModes',
  runPreview: 'hintRunPreview',
  custom: 'hintCustom',
  playing: 'hintGame',
  paused: 'hintPaused',
  dead: 'hintDead',
  won: 'hintWon',
  profile: 'hintProfile',
  settings: 'hintSettings',
  campaign: 'hintCampaign',
  story: 'hintStory',
};

function actualizarPista() {
  if (app.pantalla === 'playing') {
    el.hint.textContent = esTactil() ? t('hintGameTouch') : t('hintGame');
    return;
  }
  const clave = PISTAS[app.pantalla];
  el.hint.textContent = clave ? t(clave) : '';
}

function gestionarMusicaPantalla(nombre) {
  if (nombre === 'modifierIntro') {
    audio.pararAmbiente();
    return;
  }
  if (nombre === 'playing' || nombre === 'paused') {
    if (app.juego && !app.juego.terminada) {
      if (app.modo === MOD_HARD) {
        if (!app.modIntroTail) audio.musica('hardMod', 0, 1.2);
      } else {
        audio.musica('ambience', 200, 1.4);
      }
    }
    return;
  }
  audio.pararAmbiente();
}

function pantalla(nombre) {
  const antes = app.pantalla;
  app.pantalla = nombre;
  document.body.dataset.screen = nombre;
  el.flagToggle.hidden = !(nombre === 'playing' && esTactil() && !(app.juego && app.juego.cfg.sinBanderas));
  if (nombre !== 'playing') el.senal.classList.remove('visible');
  if (antes !== nombre) taparPantalla();
  gestionarMusicaPantalla(nombre);
  if (nombre === 'dead') activarEfectoTv();
  else {
    desactivarEfectoTv();
    ocultarLuto();
  }
  actualizarPista();
  if (RUTAS.listas && !RUTAS.restaurando) sincronizarRuta(false);
}

function escribirHud(meta, score, timer, best) {
  const hud = app.hud;
  if (hud.meta !== meta) { el.meta.textContent = meta; hud.meta = meta; }
  if (hud.score !== score) { el.score.textContent = score; hud.score = score; }
  if (hud.timer !== timer) { el.timer.textContent = timer; hud.timer = timer; }
  if (hud.best !== best) { el.best.textContent = best; hud.best = best; }
}

function hudMenu(meta) {
  escribirHud(meta, '—', '', '');
}

function actualizarMarcador() {
  const j = app.juego;
  if (!j) return;
  let meta;
  let bestTxt;
  if (app.modo === 'campaign') {
    meta = t('campaignHud', { n: dosDigitos((app.nivel || 0) + 1), name: nombreNivel(app.nivel || 0) });
    const bestNivel = guardado.campaign.best[app.nivel] || 0;
    bestTxt = bestNivel > 0 ? `${t('record')} ${formatoTiempo(bestNivel)}` : t('noRecord');
  } else {
    meta = nombreDificultad(app.modo);
    const esHard = app.modo === MOD_HARD;
    const modificado = !esHard && j.cfg.modificadoresActivos && j.cfg.modificadoresActivos.length > 0;
    const conRecord = esDificultadFija(app.modo) || esHard;
    const bestMs = conRecord && !modificado ? guardado.best[app.modo] : 0;
    bestTxt = modificado
      ? t('modifiedRunTag')
      : conRecord
        ? (bestMs > 0 ? `${t('record')} ${formatoTiempo(bestMs)}` : t('noRecord'))
        : t('diffCustom');
  }
  const reloj = j.cuentaAtrasMs > 0 ? formatoTiempo(j.tiempoRestanteMs) : formatoTiempo(j.tiempoMs);
  escribirHud(meta, String(j.minasRestantes), reloj, bestTxt);
  el.timer.classList.toggle('cuenta-atras', j.cuentaAtrasMs > 0 && j.tiempoRestanteMs <= 60000);
}

let huecoFin = 0;
let casillaArmada = null;
const RETARDO_DOBLE = 400;
const RETARDO_INFORME = 1500;

function ajustarLienzo() {
  const j = app.juego;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const banda = el.stage.getBoundingClientRect();
  const bandaAncho = el.stage.clientWidth || banda.width;
  const bandaAlto = el.stage.clientHeight || banda.height;
  const columnas = j ? j.columnas : 9;
  const filas = j ? j.filas : 9;
  const margen = 4;
  const availW = Math.max(80, bandaAncho - margen);
  const availH = Math.max(80, bandaAlto - margen - huecoFin);
  const cell = Math.max(8, Math.floor(Math.min(availW / columnas, availH / filas)));
  vista.cell = cell;
  vista.width = cell * columnas;
  vista.height = cell * filas;
  vista.ox = 0;
  vista.oy = 0;
  vista.dpr = dpr;

  const ancho = Math.round(vista.width * dpr);
  const alto = Math.round(vista.height * dpr);
  if (el.canvas.width !== ancho) el.canvas.width = ancho;
  if (el.canvas.height !== alto) el.canvas.height = alto;
  el.canvas.style.width = `${vista.width}px`;
  el.canvas.style.height = `${vista.height}px`;
}

function conversorDePuntos(clientX, clientY) {
  const j = app.juego;
  if (!j) return null;
  const rect = el.canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const x = Math.floor(((clientX - rect.left) / rect.width) * j.columnas);
  const y = Math.floor(((clientY - rect.top) / rect.height) * j.filas);
  if (x < 0 || y < 0 || x >= j.columnas || y >= j.filas) return null;
  return { x, y };
}

function nivelDemo() {
  return campañaSiguiente();
}

function configDeDemo(modo) {
  return modo === 'campaign' ? configNivel(nivelDemo()) : configDeModo(modo);
}

function crearDemo(modo = 'campaign') {
  el.demoCtx = null;
  const cfg = configDeDemo(modo);
  if (!cfg) return;
  app.demoModo = modo;
  app.demo = new Game(cfg, () => {});
  app.demoAcum = 0;
  ajustarLienzoDemo();
  pintarTituloDemo();
  renderDemo();
}

function seleccionarDemoDificultad(modo) {
  if (app.pantalla !== 'difficultyMenu' || !modo || !configDeModo(modo)) return;
  if (app.demoModo !== modo) crearDemo(modo);
}

function actualizarDemoDesdeFoco(nodo) {
  if (!nodo || app.pantalla !== 'difficultyMenu') return;
  const accion = nodo.getAttribute && nodo.getAttribute('data-accion');
  if (accion && accion.startsWith('play:')) seleccionarDemoDificultad(accion.slice(5));
}

function ajustarLienzoDemo() {
  const lienzo = document.getElementById('demo');
  const j = app.demo;
  if (!lienzo || !j) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cell = Math.max(4, Math.floor(252 / Math.max(j.columnas, j.filas)));
  vistaDemo.cell = cell;
  vistaDemo.width = cell * j.columnas;
  vistaDemo.height = cell * j.filas;
  vistaDemo.ox = 0;
  vistaDemo.oy = 0;
  vistaDemo.dpr = dpr;
  lienzo.width = Math.round(vistaDemo.width * dpr);
  lienzo.height = Math.round(vistaDemo.height * dpr);
  lienzo.style.width = `${vistaDemo.width}px`;
  lienzo.style.height = `${vistaDemo.height}px`;
}

function pintarTituloDemo() {
  const titulo = document.getElementById('demo-titulo');
  const nota = document.getElementById('demo-nota');
  if (!titulo || !nota) return;
  titulo.textContent = t('preview');
  if (app.demoModo === 'campaign') {
    const i = nivelDemo();
    nota.textContent = t('previewNote', { n: dosDigitos(i + 1), name: nombreNivel(i) });
    return;
  }
  const cfg = configDeDemo(app.demoModo);
  nota.textContent = t('modePreviewNote', {
    name: nombreDificultad(app.demoModo),
    columns: cfg.columnas,
    rows: cfg.filas,
    mines: cfg.minas,
  });
}

function demoElegirJugada(j) {
  const t = j.tablero;
  if (!t.sembradas) {
    return { x: Math.floor(j.columnas / 2), y: Math.floor(j.filas / 2) };
  }
  const indice = (x, y) => y * j.columnas + x;
  const vecinos = (x, y, fn) => {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= j.columnas || ny >= j.filas) continue;
        fn(nx, ny);
      }
    }
  };
  for (let y = 0; y < j.filas; y += 1) {
    for (let x = 0; x < j.columnas; x += 1) {
      const c = t.celdas[indice(x, y)];
      if (!c.revelada || c.adj === 0) continue;
      const ocultas = [];
      let banderas = 0;
      vecinos(x, y, (nx, ny) => {
        const v = t.celdas[indice(nx, ny)];
        if (v.revelada) return;
        if (v.bandera) banderas += 1;
        else ocultas.push([nx, ny]);
      });
      if (!ocultas.length) continue;
      const restantes = c.adj - banderas;
      if (restantes === ocultas.length) return { bandera: true, x: ocultas[0][0], y: ocultas[0][1] };
      if (restantes === 0) return { x: ocultas[0][0], y: ocultas[0][1] };
    }
  }

  const frontera = [];
  const lejos = [];
  for (let y = 0; y < j.filas; y += 1) {
    for (let x = 0; x < j.columnas; x += 1) {
      const c = t.celdas[indice(x, y)];
      if (c.revelada || c.bandera || c.mina) continue;
      let tocaRevelada = false;
      vecinos(x, y, (nx, ny) => {
        if (t.celdas[indice(nx, ny)].revelada) tocaRevelada = true;
      });
      (tocaRevelada ? frontera : lejos).push([x, y]);
    }
  }
  const candidatas = frontera.length ? frontera : lejos;
  if (!candidatas.length) return null;
  return ((pick) => ({ x: pick[0], y: pick[1] }))(candidatas[Math.floor(Math.random() * candidatas.length)]);
}

function demoJugarUnPaso(j) {
  const modo = app.demoModo;
  if (j.terminada) {
    crearDemo(modo);
    return;
  }
  const jugada = demoElegirJugada(j);
  if (!jugada) {
    crearDemo(modo);
    return;
  }
  if (jugada.bandera) j.alternarBanderaEn(jugada.x, jugada.y);
  else j.pulsar(jugada.x, jugada.y);
}

function renderDemo() {
  const lienzo = document.getElementById('demo');
  const j = app.demo;
  if (!lienzo || !j) return;
  if (!el.demoCtx) el.demoCtx = lienzo.getContext('2d');
  j.draw(el.demoCtx, vistaDemo);
}

function filaHTML({ accion = null, campo = null, idx, nombre, detalle = '', derecha = '', peligro = false, stat = false, dim = false, acento = false, hecho = false, titulo = '' }) {
  const clases = ['row'];
  if (peligro) clases.push('peligro');
  if (stat) clases.push('stat');
  if (dim) clases.push('dim');
  if (acento) clases.push('acento');
  if (hecho) clases.push('hecho');
  const attrs = ['type="button"', `class="${clases.join(' ')}"`];
  if (accion) attrs.push(`data-accion="${accion}"`);
  if (campo) attrs.push(`data-campo="${campo}"`);
  if (titulo) attrs.push(`title="${titulo}"`);
  return `<button ${attrs.join(' ')}>
    <span class="row-idx">${dosDigitos(idx + 1)}</span>
    <span class="row-name">${nombre}${detalle ? `<small>${detalle}</small>` : ''}</span>
    <span class="row-right">${derecha}</span>
  </button>`;
}

function cabeceraPanel(titulo, extra = '') {
  return `<div class="niveles-cabeza">
    <p class="kicker">${titulo}</p>
    ${extra}
  </div>`;
}

const botonVolver = () => `<button class="ghost" type="button" data-accion="back">${t('back')}<kbd>Esc</kbd></button>`;

const botonHub = () => (vieneDelHub
  ? `<div class="hub-barra"><a class="hub-volver" href="${HUB_URL}"><span aria-hidden="true">←</span>${t('backToHub')}</a></div>`
  : '');

function mostrarPortada() {
  audio.pararMusica(1.0);
  app.juego = null;
  app.contado = false;
  const hechos = campañaHechos();
  const filas = [
    filaHTML({ accion: 'play', idx: 0, nombre: t('play'), detalle: t('playTag'), derecha: '↵' }),
    filaHTML({ accion: 'campaign', idx: 1, nombre: t('campaign'), detalle: t('campaignTag'), derecha: `${dosDigitos(hechos)}/30` }),
    filaHTML({ accion: 'profile', idx: 2, nombre: t('profile'), detalle: t('profileTag') }),
  ].join('');
  ponerOverlay(`<div class="panel inicio portada">
    <div class="inicio-texto">
      <header class="inicio-cabeza">
        <canvas id="logo-mine" class="logo-canvas" width="440" height="180" role="img" aria-label="minesweeper."></canvas>
        <p class="tagline">${t('brandTagline')}</p>
      </header>
      <nav class="filas" aria-label="${t('menuAria')}">${filas}</nav>
      <p class="pie">
        <button class="link" type="button" data-accion="settings">${t('settings')}</button>
      </p>
    </div>
    <aside class="inicio-demo">
      <p class="kicker" id="demo-titulo">${t('preview')}</p>
      <canvas id="demo" aria-label="${t('preview')}"></canvas>
      <p class="nota" id="demo-nota"></p>
    </aside>
  </div>${botonHub()}`);
  hudMenu('v2.0');
  pantalla('home');
  pintarLienzoVacio();
  const logo = document.getElementById('logo-mine');
  if (logo) dibujarLogo(logo);
  crearDemo();
  enfocarPrimero();
}

function dibujarLogo(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const DPR = 2;
  const texto = 'minesweeper';
  const alto = 104;
  ctx.font = '900 88px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  const anchoTexto = Math.ceil(ctx.measureText(texto).width);

  const u = 2.6;
  const centroX = anchoTexto + 8 + 6 * u;
  const ancho = Math.ceil(centroX + 6 * u + 5);
  canvas.width = ancho * DPR;
  canvas.height = alto * DPR;
  ctx.scale(DPR, DPR);
  ctx.clearRect(0, 0, ancho, alto);
  ctx.fillStyle = '#f5f5f0';
  ctx.font = '900 88px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const y = alto / 2 + 2;
  ctx.fillText(texto, 0, y);

  ctx.save();
  ctx.translate(centroX, y);
  ctx.scale(u, u);
  ctx.translate(-8, -8);
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(5, 5, 6, 6);
  ctx.fillRect(4, 6, 8, 4);
  ctx.fillRect(6, 4, 4, 8);
  ctx.fillRect(7, 2, 2, 2);
  ctx.fillRect(7, 12, 2, 2);
  ctx.fillRect(2, 7, 2, 2);
  ctx.fillRect(12, 7, 2, 2);
  ctx.fillRect(3, 3, 1.5, 1.5);
  ctx.fillRect(11.5, 3, 1.5, 1.5);
  ctx.fillRect(3, 11.5, 1.5, 1.5);
  ctx.fillRect(11.5, 11.5, 1.5, 1.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(6, 6, 2, 1);
  ctx.fillRect(5, 7, 1, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(9, 9, 2, 2);
  ctx.restore();
}

function detalleCustom() {
  const c = guardado.custom;
  return t('diffCustomTag', { filas: c.filas, columnas: c.columnas, minas: c.minas, unit: unitMinas(c.minas) });
}

function densidadCustom() {
  const c = guardado.custom;
  return Math.round((c.minas / (c.filas * c.columnas)) * 100);
}

const MAPA_ANCHO = 2400;
const MAPA_ALTO = 650;
const MAPA_RUTA = [
  [72, 505], [150, 390], [240, 465], [290, 330], [380, 400], [425, 250],
  [610, 505], [675, 380], [770, 445], [815, 295], [905, 360], [900, 220],
  [1180, 500], [1245, 375], [1335, 440], [1375, 290], [1465, 355], [1460, 210],
  [1750, 505], [1805, 410], [1865, 470], [1895, 350], [1955, 410], [1975, 290],
  [2035, 350], [2055, 230], [2115, 290], [2130, 170], [2195, 230], [2290, 105],
];
const MAPA_DIVISORES = [520, 1040, 1660];
const MAPA_ACTOS_X = [245, 780, 1340, 2005];
const MAPA_ROMANOS = ['I', 'II', 'III', 'IV'];

const TINTA = '#4a4a4a';
const TINTA_LEVE = '#2c2c2c';

const DIBUJOS = [

  `<g class="mapa-tinta" fill="none" stroke="${TINTA}" stroke-width="2.4">
    <circle cx="110" cy="86" r="27"/>
    <path d="M110 47v12M110 113v12M71 86h12M137 86h12"/>
    <path d="M110 66 L117 92 L110 86 L103 92 Z" fill="${TINTA}" stroke="none"/>
  </g>
  <text class="mapa-brujula" x="110" y="36" text-anchor="middle">N</text>`,

  `<g fill="none" stroke="${TINTA}" stroke-width="2.6" stroke-linejoin="round">
    <rect x="55" y="190" width="104" height="64"/>
    <path d="M55 194 L107 236 L159 194"/>
  </g>`,
  `<g fill="none" stroke="${TINTA}" stroke-width="2.6" stroke-linejoin="round">
    <path d="M300 158 L368 108 L436 158"/>
    <path d="M312 158 V208 H424 V158"/>
    <path d="M352 208 V170 H384 V208"/>
    <path d="M368 108 V72"/>
    <path d="M368 72 L404 80 L368 92" fill="${TINTA}" stroke="none"/>
  </g>`,

  `<path fill="none" stroke="${TINTA}" stroke-width="2.4" stroke-linejoin="round"
    d="M470 122 L477.6 138.6 L496.3 139.9 L482.7 152.4 L487.5 170.6 L470 160.6 L452.5 170.6 L457.3 152.4 L443.7 139.9 L462.4 138.6 Z"/>`,

  `<g fill="none" stroke="${TINTA}" stroke-width="2.6" stroke-linejoin="round">
    <path d="M946 118 H1066 L1044 190 H968 Z"/>
    <path d="M936 118 L1006 66 L1076 118"/>
    <path d="M976 190 V252 M1036 190 V252 M1006 190 V236"/>
    <path d="M968 208 H1044"/>
  </g>`,
  `<g fill="none" stroke="${TINTA}" stroke-width="2.4">
    <path d="M652 592 a 38 14 0 0 1 76 0"/>
    <path d="M714 592 a 38 14 0 0 1 76 0"/>
    <path d="M776 592 a 38 14 0 0 1 76 0"/>
  </g>`,

  `<g fill="none" stroke="${TINTA}" stroke-width="2.6">
    <path d="M1236 158 L1312 108 L1388 158" stroke-linejoin="round"/>
    <path d="M1252 158 V132 M1300 158 V122 M1350 158 V122 M1368 158 V132"/>
    <line x1="1180" y1="150" x2="1440" y2="150" stroke-dasharray="3 10"/>
    <line x1="1180" y1="196" x2="1440" y2="196" stroke-dasharray="3 10"/>
  </g>`,
  `<g fill="none" stroke="${TINTA}" stroke-width="2.6" stroke-linecap="round">
    <path d="M1604 210 V96"/>
    <path d="M1572 128 H1636 M1580 168 H1628"/>
    <path d="M1622 78 a 40 40 0 0 1 44 26 M1622 106 a 66 66 0 0 1 72 44"/>
    <path d="M1586 78 a 40 40 0 0 0 -44 26 M1586 106 a 66 66 0 0 0 -72 44"/>
  </g>`,

  `<g fill="none" stroke="${TINTA}" stroke-width="2.4" stroke-linejoin="round">
    <path d="M1722 148 h72 v44 h-72 Z"/>
    <path d="M1794 160 h26 v32 h-26"/>
    <path d="M1734 148 v-20 h16 v20"/>
    <circle cx="1738" cy="204" r="7"/><circle cx="1772" cy="204" r="7"/><circle cx="1808" cy="204" r="7"/>
    <path d="M1710 214 H1844"/>
  </g>`,
  `<g stroke="${TINTA}" stroke-width="2.6" stroke-linejoin="round">
    <path d="M2282 268 L2346 218 L2410 268" fill="none"/>
    <path d="M2296 268 V342 H2396 V268" fill="#050505"/>
    <path d="M2332 342 V296 H2360 V342" fill="#ff2b2b" stroke="none"/>
  </g>`,

  `<g stroke="${TINTA_LEVE}" stroke-width="2.4" stroke-linecap="round">
    <path d="M540 84 v26 M530 94 h20"/>
    <path d="M1122 556 v22 M1114 564 h16"/>
    <path d="M2276 520 v22 M2268 528 h16"/>
  </g>`,

  `<text class="mapa-marca" x="245" y="428" text-anchor="middle">I</text>
   <text class="mapa-marca" x="780" y="438" text-anchor="middle">II</text>
   <text class="mapa-marca" x="1340" y="432" text-anchor="middle">III</text>
   <text class="mapa-marca" x="2005" y="442" text-anchor="middle">IV</text>`,
];

function curvaRuta(puntos) {
  if (!puntos.length) return '';
  if (puntos.length === 1) return `M ${puntos[0][0]} ${puntos[0][1]}`;
  let d = `M ${puntos[0][0]} ${puntos[0][1]}`;
  for (let i = 0; i < puntos.length - 1; i += 1) {
    const p0 = puntos[Math.max(0, i - 1)];
    const p1 = puntos[i];
    const p2 = puntos[i + 1];
    const p3 = puntos[Math.min(puntos.length - 1, i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

function mapaSVG() {
  const total = NIVELES.length;
  const frontera = Math.min(Math.max(guardado.campaign.unlocked - 1, 0), total - 1);
  const recorrido = curvaRuta(MAPA_RUTA.slice(0, frontera + 1));
  const pendiente = frontera + 1 < total ? curvaRuta(MAPA_RUTA.slice(frontera)) : '';
  const divisores = MAPA_DIVISORES
    .map((x) => `<line x1="${x}" y1="30" x2="${x}" y2="596" stroke="#232323" stroke-width="1" stroke-dasharray="6 9"/>`)
    .join('');
  const rotulos = ACTOS.map((acto, i) => {
    const nombre = getLanguage() === 'en' ? acto.nombreEn : acto.nombreEs;
    return `<text class="mapa-acto" x="${MAPA_ACTOS_X[i]}" y="630" text-anchor="middle">${MAPA_ROMANOS[i]} · ${nombre}</text>`;
  }).join('');
  const dibujos = DIBUJOS.join('\n    ');
  return `<svg class="mapa-svg" viewBox="0 0 ${MAPA_ANCHO} ${MAPA_ALTO}" role="img" aria-label="${t('campaign')}">
    <defs>
      <pattern id="mapa-puntos" width="38" height="38" patternUnits="userSpaceOnUse">
        <circle cx="1.4" cy="1.4" r="1.4" fill="#161616"/>
      </pattern>
    </defs>
    <rect x="0" y="0" width="${MAPA_ANCHO}" height="${MAPA_ALTO}" fill="#040404"/>
    <rect x="0" y="0" width="${MAPA_ANCHO}" height="${MAPA_ALTO}" fill="url(#mapa-puntos)"/>
    <path d="M -20 152 Q 300 96 620 160 T 1240 138 T 1860 158 T 2460 120" fill="none" stroke="${TINTA_LEVE}" stroke-width="1.5" stroke-dasharray="2 10"/>
    <path d="M -20 372 Q 340 312 700 384 T 1330 356 T 1960 382 T 2460 330" fill="none" stroke="${TINTA_LEVE}" stroke-width="1.5" stroke-dasharray="2 10"/>
    ${dibujos}
    ${divisores}
    ${pendiente ? `<path d="${pendiente}" fill="none" stroke="#3d3d3d" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.1 14"/>` : ''}
    <path d="${recorrido}" fill="none" stroke="#f2f2f2" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
    <g class="mapa-escala">
      <line x1="2200" y1="560" x2="2372" y2="560" stroke="#3a3a3a" stroke-width="2"/>
      <line x1="2200" y1="553" x2="2200" y2="567" stroke="#3a3a3a" stroke-width="2"/>
      <line x1="2372" y1="553" x2="2372" y2="567" stroke="#3a3a3a" stroke-width="2"/>
      <text x="2286" y="545" text-anchor="middle">1 km</text>
    </g>
    <text class="mapa-sello" x="2382" y="48" text-anchor="end" transform="rotate(-6 2382 48)">${t('mapStamp')}</text>
    ${rotulos}
  </svg>`;
}

function mapaNodosHTML() {
  return NIVELES.map((nivel, i) => {
    const desbloqueado = i < guardado.campaign.unlocked;
    const mejor = guardado.campaign.best[i] || 0;
    const hecha = mejor > 0;
    const frontera = i === guardado.campaign.unlocked - 1 && !hecha;
    const clases = ['mapa-nodo'];
    if (!desbloqueado) clases.push('cerrada');
    else if (hecha) clases.push('hecha');
    else clases.push('actual', 'acento');
    const nombre = getLanguage() === 'en' ? nivel.nombreEn : nivel.nombreEs;
    const etiqueta = desbloqueado
      ? `${t('levelCell', { n: i + 1 })} · ${nombre}`
      : `${t('levelCell', { n: i + 1 })} · ${t('lockedShort')}`;
    const left = ((MAPA_RUTA[i][0] / MAPA_ANCHO) * 100).toFixed(3);
    const top = ((MAPA_RUTA[i][1] / MAPA_ALTO) * 100).toFixed(3);
    return `<button type="button" class="${clases.join(' ')}" data-mapa="${i}" data-accion="${desbloqueado ? `playCampaign:${i}` : 'lockedNode'}" style="left:${left}%;top:${top}%" aria-label="${etiqueta}"><span>${desbloqueado ? i + 1 : '··'}</span></button>`;
  }).join('');
}

function lateralMapaHTML(i) {
  const nivel = nivelCampana(i);
  const desbloqueado = i < guardado.campaign.unlocked;
  const mejor = guardado.campaign.best[i] || 0;
  const acto = actoDe(i);
  const nombreActoTxt = acto ? (getLanguage() === 'en' ? acto.nombreEn : acto.nombreEs) : '';
  const nombre = desbloqueado
    ? (getLanguage() === 'en' ? nivel.nombreEn : nivel.nombreEs)
    : '· · ·';
  const kicker = acto
    ? `${t('actLabel', { n: acto.id, name: nombreActoTxt })} · ${t('levelCell', { n: i + 1 })}`
    : t('levelCell', { n: i + 1 });
  let estado;
  if (!desbloqueado) estado = `<p class="mapa-estado cerrada">${t('campaignLocked')}</p>`;
  else if (mejor > 0) estado = `<p class="mapa-estado hecho">✓ ${t('clearedTag')} · ${formatoTiempo(mejor)}</p>`;
  else estado = `<p class="mapa-estado actual">→ ${t('campaignHere')}</p>`;
  const accion = desbloqueado
    ? `<button class="mapa-accion principal" id="mapa-accion" type="button" data-accion="mapDescend"><span>${mejor > 0 ? t('descendAgain') : t('descend')}</span><kbd>↵</kbd></button>`
    : `<button class="mapa-accion principal" id="mapa-accion" type="button" disabled><span>${t('lockedShort')}</span></button>`;
  return `<p class="kicker">${kicker}</p>
    <h3 class="mapa-nombre">${nombre}</h3>
    <p class="mapa-meta">${nivel.filas} × ${nivel.columnas} · ${nivel.minas} ${unitMinas(nivel.minas)}</p>
    ${estado}
    ${accion}
    <p class="nota">${t('storyDossier')}</p>`;
}

function seleccionarNodoMapa(i, silencioso = false) {
  const nivel = nivelCampana(i);
  if (!nivel) return;
  app.mapaSel = i;
  el.overlay.querySelectorAll('.mapa-nodo').forEach((nodo) => {
    nodo.classList.toggle('sel', Number(nodo.getAttribute('data-mapa')) === i);
  });
  const lateral = document.getElementById('mapa-lateral');
  if (lateral) lateral.innerHTML = lateralMapaHTML(i);
  const nodos = Array.from(el.overlay.querySelectorAll('.mapa-nodo'));
  const pos = nodos.findIndex((n) => Number(n.getAttribute('data-mapa')) === i);
  if (pos >= 0) focoIndice = pos;
  if (!silencioso) audio.play('ui');
}

function mostrarCampaña() {
  app.juego = null;
  const hechos = campañaHechos();
  const frontera = Math.min(Math.max(guardado.campaign.unlocked - 1, 0), NIVELES.length - 1);
  ponerOverlay(`<div class="panel campana mapa-panel">
    <div class="niveles-cabeza">
      <div>
        <p class="kicker">${t('campaign')} · <b id="campana-cifra">00</b>/${NIVELES.length}</p>
        <h2 class="campana-titulo">${t('campaignTagShort')}</h2>
      </div>
      ${botonVolver()}
    </div>
    <p class="mapa-nota">${hechos >= NIVELES.length ? t('campaignComplete') : t('campaignPrologue')}</p>
    <div class="mapa-cuerpo">
      <div class="mapa-marco">
        <div class="mapa">${mapaSVG()}${mapaNodosHTML()}</div>
        <p class="mapa-leyenda"><span class="lg lg-hecha"></span>${t('clearedTag')}<span class="punto">·</span><span class="lg lg-actual"></span>${t('campaignHereShort')}<span class="punto">·</span><span class="lg lg-cerrada"></span>${t('lockedShort')}<span class="punto">·</span><span class="leyenda-scroll">${t('mapScroll')}</span></p>
      </div>
      <aside class="mapa-lateral" id="mapa-lateral">${lateralMapaHTML(frontera)}</aside>
    </div>
  </div>`);
  pantalla('campaign');
  hudMenu(`${t('campaign')} · ${dosDigitos(hechos)}/${NIVELES.length}`);
  animarCifra(document.getElementById('campana-cifra'), hechos, (v) => dosDigitos(Math.round(v)));
  seleccionarNodoMapa(frontera, true);

  const nodos = el.overlay.querySelectorAll('.mapa-nodo');
  const nodo = nodos && nodos[frontera];
  if (nodo && typeof nodo.scrollIntoView === 'function') {
    nodo.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  el.overlay.scrollTop = 0;
}

function arteHistoria(tipo) {
  const cielo = '<path d="M0 205H640" stroke="#262626"/><path d="M0 214H640" stroke="#171717"/><circle cx="536" cy="54" r="22" fill="#f2f2f2" opacity=".9"/><path d="M0 0H640V270H0Z" fill="none" stroke="#242424"/>';
  const dibujos = {
    letter: '<path d="M188 43H428V220H188Z" fill="#080808" stroke="#f2f2f2" stroke-width="2"/><path d="M188 43L308 132L428 43" fill="none" stroke="#d8d8d8" stroke-width="2"/><path d="M274 152H382M274 169H360M274 186H340" stroke="#555" stroke-width="3"/><circle cx="384" cy="195" r="18" fill="#ff2b2b"/><path d="M375 195H393M384 186V204" stroke="#000" stroke-width="2"/><path d="M135 230L196 186M505 230L427 186" stroke="#777" stroke-width="7"/>',
    oath: '<path d="M70 203H570" stroke="#555" stroke-width="3"/><path d="M100 203V130H128V203M150 203V105H178V203M202 203V120H230V203M410 203V130H438V203M462 203V105H490V203M514 203V120H542V203" fill="#d8d8d8"/><path d="M308 79V190M308 84L365 105L308 125" fill="none" stroke="#ff2b2b" stroke-width="5"/><path d="M278 202L308 153L338 202M300 167H317" stroke="#f2f2f2" stroke-width="4"/>',
    train: '<path d="M66 171H570L535 126H172L128 88H94Z" fill="#090909" stroke="#e8e8e8" stroke-width="3"/><path d="M174 133H520M185 106H232V130H185ZM253 106H300V130H253ZM321 106H368V130H321ZM389 106H436V130H389Z" fill="#111" stroke="#888" stroke-width="2"/><circle cx="185" cy="182" r="18" fill="#000" stroke="#f2f2f2" stroke-width="4"/><circle cx="475" cy="182" r="18" fill="#000" stroke="#f2f2f2" stroke-width="4"/><path d="M80 223H560M90 232H550" stroke="#555" stroke-width="3"/><path d="M115 214V244M160 214V244M205 214V244M250 214V244M295 214V244M340 214V244M385 214V244M430 214V244M475 214V244M520 214V244" stroke="#292929" stroke-width="3"/>',
    sign: '<path d="M130 215H510M180 215L222 108M460 215L418 108" stroke="#777" stroke-width="7"/><path d="M171 64H469V126H171Z" fill="#080808" stroke="#f2f2f2" stroke-width="3"/><path d="M206 83H432M233 105H404" stroke="#aaa" stroke-width="4"/><path d="M286 192L312 148L338 192M307 163H318" stroke="#ff2b2b" stroke-width="4"/><path d="M260 215V194M360 215V194" stroke="#f2f2f2" stroke-width="4"/>',
    night: '<path d="M40 214H600" stroke="#333" stroke-width="3"/><path d="M80 214L140 160L192 214M448 214L500 150L570 214" fill="none" stroke="#555" stroke-width="3"/><circle cx="500" cy="60" r="25" fill="#f2f2f2"/><path d="M180 214V135H205V214M180 152H240" stroke="#d8d8d8" stroke-width="4"/><path d="M239 152L272 169L244 186Z" fill="#ff2b2b"/><path d="M305 214V177L324 146L343 177V214M302 177H347" fill="#080808" stroke="#f2f2f2" stroke-width="3"/>',
    bridge: '<path d="M50 200H590M50 218H590" stroke="#aaa" stroke-width="4"/><path d="M100 199V107M540 199V107M100 115H540M140 115V200M200 115V200M260 115V200M320 115V200M380 115V200M440 115V200M500 115V200" fill="none" stroke="#d8d8d8" stroke-width="3"/><path d="M296 116L320 144L297 161L324 183" fill="none" stroke="#ff2b2b" stroke-width="7"/><path d="M0 234H640" stroke="#262626" stroke-width="10"/>',
    report: '<path d="M190 39H450V226H190Z" fill="#090909" stroke="#d8d8d8" stroke-width="2"/><path d="M226 76H415M226 101H400M226 126H390M226 151H370" stroke="#777" stroke-width="3"/><path d="M245 191L278 158L308 189L338 154L372 191" fill="none" stroke="#f2f2f2" stroke-width="3"/><path d="M363 62L421 120M421 62L363 120" stroke="#ff2b2b" stroke-width="7"/><path d="M105 226L180 202M535 226L460 202" stroke="#555" stroke-width="7"/>',
    file: '<path d="M171 37H469V228H171Z" fill="#090909" stroke="#d8d8d8" stroke-width="2"/><path d="M216 78H414M216 105H414M216 132H414M216 159H345" stroke="#777" stroke-width="3"/><path d="M203 178L433 66" stroke="#ff2b2b" stroke-width="8"/><circle cx="430" cy="184" r="20" fill="none" stroke="#f2f2f2" stroke-width="3"/><path d="M418 184H442M430 172V196" stroke="#f2f2f2" stroke-width="2"/>',
    door: '<path d="M211 226V51H429V226" fill="none" stroke="#f2f2f2" stroke-width="5"/><path d="M246 226V78H395V226Z" fill="#080808" stroke="#777" stroke-width="3"/><circle cx="375" cy="159" r="5" fill="#ff2b2b"/><path d="M248 226L394 78" stroke="#333" stroke-width="2"/><path d="M145 226H495" stroke="#777" stroke-width="4"/><path d="M282 228V210M358 228V210" stroke="#ff2b2b" stroke-width="5"/>',
    home: '<path d="M170 135L320 48L470 135V222H170Z" fill="#080808" stroke="#f2f2f2" stroke-width="3"/><path d="M143 140L320 34L497 140" fill="none" stroke="#d8d8d8" stroke-width="5"/><path d="M280 222V154H360V222" fill="#000" stroke="#777" stroke-width="3"/><path d="M301 188H339" stroke="#ff2b2b" stroke-width="6"/><path d="M0 231H640" stroke="#333" stroke-width="3"/>'
  };
  return `<svg class="historia-ilustracion arte-${tipo}" viewBox="0 0 640 270" role="img" aria-label="${t('storySceneLabel')}" focusable="false">${cielo}${dibujos[tipo] || dibujos.field || dibujos.sign}</svg>`;
}

function mostrarHistoria(indice, desdeInicio = false) {
  const nivel = nivelCampana(indice);
  if (!nivel || indice >= guardado.campaign.unlocked) {
    mostrarCampaña();
    return;
  }
  if (desdeInicio || app.historia !== indice) app.historiaDialogo = 0;
  app.historia = indice;
  const idioma = getLanguage();
  const nombre = idioma === 'en' ? nivel.nombreEn : nivel.nombreEs;
  const acto = actoDe(indice);
  const nombreActoTxt = idioma === 'en' ? acto.nombreEn : acto.nombreEs;
  const completado = (guardado.campaign.best[indice] || 0) > 0;
  const escena = escenaNivel(indice, idioma);
  const dialogoIndice = Math.min(app.historiaDialogo || 0, escena.dialogo.length - 1);
  app.historiaDialogo = dialogoIndice;
  const linea = escena.dialogo[dialogoIndice];
  const haySiguiente = dialogoIndice < escena.dialogo.length - 1;
  const etiquetaAccion = haySiguiente ? t('storyContinue') : (completado ? t('descendAgain') : t('descend'));
  const accion = haySiguiente ? 'storyNext' : 'descend';
  const dialogo = escena.esDialogo
    ? `<section class="historia-caja" aria-live="polite">
        <p class="historia-voz">${linea.speaker}</p>
        <p class="historia-texto">${linea.text}</p>
        <p class="historia-progreso">${t('storyProgress', { current: dialogoIndice + 1, total: escena.dialogo.length })}</p>
      </section>`
    : `<section class="historia-caja parte-campo"><p class="historia-voz">${linea.speaker}</p><p class="historia-texto">${linea.text}</p></section>`;
  ponerOverlay(`<div class="panel historia">
    <header class="historia-cabeza">
      <div>
        <p class="kicker">${t('actLabel', { n: acto.id, name: nombreActoTxt })} · ${t('levelCell', { n: indice + 1 })}</p>
        <h2 class="historia-titulo">${nombre}</h2>
        <p class="historia-dossier">${t('storyDossier')}</p>
      </div>
      ${botonVolver()}
    </header>
    <figure class="historia-escena">${arteHistoria(escena.arte)}<figcaption>${dosDigitos(indice + 1)} / ${NIVELES.length} · ${t('preview')}</figcaption></figure>
    ${dialogo}
    <div class="historia-acciones">
      <button class="historia-marchar" type="button" data-accion="${accion}"><span>${etiquetaAccion}</span><kbd>↵</kbd></button>
      ${escena.esDialogo && haySiguiente ? `<button class="historia-saltar" type="button" data-accion="storySkip">${t('storySkip')}</button>` : ''}
      <button class="historia-volver" type="button" data-accion="back">${t('back')}<kbd>Esc</kbd></button>
    </div>
  </div>`);
  pantalla('story');
  hudMenu(t('campaignHud', { n: dosDigitos(indice + 1), name: nombre }));
  enfocarPrimero();
}

function tonoDificultad(id) {
  return ({
    beginner: '#72c78b',
    intermediate: '#79aef0',
    expert: '#e4c263',
    master: '#e99861',
    nightmare: '#e36d78',
  })[id] || '#aaa';
}

function tarjetaDificultadHTML(dificultad, indice, personalizada = false) {
  const mejor = personalizada ? 0 : (guardado.best[dificultad.id] || 0);
  const nombre = personalizada ? t('diffCustom') : nombreDificultad(dificultad.id);
  const filas = personalizada ? guardado.custom.filas : dificultad.filas;
  const columnas = personalizada ? guardado.custom.columnas : dificultad.columnas;
  const minas = personalizada ? guardado.custom.minas : dificultad.minas;
  const etiqueta = personalizada
    ? t('customTagCard', { rows: filas, columns: columnas, mines: minas })
    : `${columnas} × ${filas} · ${minas} ${unitMinas(minas)}`;
  const accion = personalizada ? 'playCustom' : `play:${dificultad.id}`;
  const hard = dificultad.id === MOD_HARD;
  const bloqueado = hard && !(guardado.best.nightmare > 0);
  const bestText = mejor > 0 ? formatoTiempo(mejor) : t('noRecord');
  const numero = dosDigitos(indice + 1);
  const tono = personalizada ? '#aaa' : dificultad.id === MOD_HARD ? '#ff454d' : tonoDificultad(dificultad.id);
  return `<button type="button" class="dificultad-card${personalizada ? ' dificultad-custom' : ''}${hard ? ' dificultad-hard' : ''}${bloqueado ? ' bloqueado' : ''}" data-accion="${bloqueado ? '' : accion}"${bloqueado ? ' disabled aria-disabled="true"' : ''} style="--tono:${tono};--retraso:${indice * 35}ms" aria-label="${numero} · ${nombre} · ${etiqueta} · ${hard && bloqueado ? t('modifierUnlock', { difficulty: nombreDificultad('nightmare') }) : `${t('record')} ${bestText}`}">
    <span class="dificultad-numero">${numero}</span>
    <h3>${nombre}</h3>
    <p class="dificultad-detalle">${hard && bloqueado ? `🔒 ${t('modifierUnlock', { difficulty: nombreDificultad('nightmare') })}` : etiqueta}</p>
    <div class="dificultad-record"><span>${t('record')}</span><b>${bestText}</b></div>
  </button>`;
}

function reglaModificador(id) {
  return MODIFICADORES.find((mod) => mod.id === id)?.regla || 'modifierModeTag';
}

function tarjetaModificadorHTML(modificador, indice, seleccionado = false) {
  const abierto = (guardado.best[modificador.desbloqueo] || 0) > 0;
  const numero = dosDigitos(indice + 1);
  const nombre = t(modifierNameKey(modificador.id));
  const lockText = t('modifierUnlock', { difficulty: nombreDificultad(modificador.desbloqueo) });
  const detalle = `${modificador.tablero.columnas} × ${modificador.tablero.filas} · ${modificador.tablero.minas} ${unitMinas(modificador.tablero.minas)}`;
  const className = `modificador-card modificador-${modificador.id.replace('modifier-', '')}${abierto ? ' disponible' : ' bloqueado'}${seleccionado ? ' seleccionado' : ''}`;
  const action = abierto ? `toggleMenuModifier:${modificador.id}` : '';
  const disabled = abierto ? '' : ' disabled aria-disabled="true"';
  return `<button type="button" class="${className}"${action ? ` data-accion="${action}"` : ''}${disabled} aria-pressed="${seleccionado}" style="--tono:${modificador.color};--retraso:${(DIFICULTADES.length + indice) * 35}ms" aria-label="${nombre} · ${detalle} · ${abierto ? t(reglaModificador(modificador.id)) : lockText}">
    <span class="modificador-numero">${numero}</span>
    <h3>${nombre}</h3>
    <p class="modificador-estado">${abierto ? t(reglaModificador(modificador.id)) : lockText}</p>
    <span class="modificador-tablero">${detalle}</span>
    ${abierto ? `<span class="modificador-seleccion">${seleccionado ? '✓' : '+'}</span>` : ''}
  </button>`;
}

function modifierNameKey(id) {
  return MODIFICADORES.find((mod) => mod.id === id)?.nombre || 'modifierModeTag';
}

function mostrarDificultades() {
  app.juego = null;
  const tarjetas = DIFICULTADES.map((d, i) => tarjetaDificultadHTML(d, i)).join('');
  const hardSpec = MODIFICADORES.find((mod) => mod.id === MOD_HARD);
  const hardCard = tarjetaDificultadHTML({ id: MOD_HARD, ...hardSpec.tablero }, DIFICULTADES.length);
  const custom = tarjetaDificultadHTML(guardado.custom, DIFICULTADES.length + 1, true);
  ponerOverlay(`<div class="panel dificultad-panel">
    <div class="niveles-cabeza">
      <div><p class="kicker">${t('play')}</p><h2 class="campana-titulo">${t('difficulty')}</h2></div>
      ${botonVolver()}
    </div>
    <p class="grupo">${t('classicModes')}</p>
    <div class="dificultad-grid" aria-label="${t('difficulty')}">${tarjetas}${hardCard}${custom}</div>
  </div>`);
  pantalla('modes');
  hudMenu(t('difficulty'));
  enfocarPrimero();
}

function mostrarMenuDificultad(modo, focoAccion = null, preservarScroll = false) {
  if (!esDificultadFija(modo) && modo !== MOD_HARD) return;
  const cfg = configDeModo(modo);
  if (!cfg) return;
  if (modo === MOD_HARD && !(guardado.best.nightmare > 0)) {
    audio.play('locked');
    mostrarDificultades();
    return;
  }
  if (app.dificultadSel !== modo) app.modificadoresMenu = [];
  app.juego = null;
  app.dificultadSel = modo;
  const scrollPrevio = preservarScroll ? el.overlay.scrollTop : 0;
  const esHard = modo === MOD_HARD;
  const nombre = nombreDificultad(modo);
  const hardSpec = MODIFICADORES.find((mod) => mod.id === MOD_HARD);
  const modificadores = MODIFICADORES.filter((mod) => mod.id !== MOD_HARD)
    .map((mod, indice) => tarjetaModificadorHTML(mod, indice, app.modificadoresMenu.includes(mod.id))).join('');
  ponerOverlay(`<div class="panel dificultad-detalle-panel">
    <div class="niveles-cabeza">
      <div><p class="kicker">${t('difficulty')}</p><h2 class="campana-titulo">${nombre}</h2></div>
      ${botonVolver()}
    </div>
    <div class="play-overview dificultad-detalle-overview">
      <aside class="play-preview" aria-label="${t('modePreviewTitle')}">
        <div class="play-preview-heading"><p class="kicker" id="demo-titulo">${t('preview')}</p><span class="play-preview-live"><i></i>${t('previewLive')}</span></div>
        <canvas id="demo" aria-label="${t('modePreviewTitle')}"></canvas>
        <p class="nota" id="demo-nota"></p>
      </aside>
      <section class="dificultad-detalle-info" style="--tono:${esHard ? hardSpec.color : tonoDificultad(modo)}">
        <p class="dificultad-detalle">${cfg.columnas} × ${cfg.filas} · ${cfg.minas} ${unitMinas(cfg.minas)}</p>
        ${esHard ? `<p class="run-preview-note destacado">${t('hardModNote')}</p>` : ''}
        <button class="principal" type="button" data-accion="startSelectedDifficulty:${modo}"><span>${t('start')}</span><kbd>↵</kbd></button>
      </section>
    </div>
    <p class="grupo">${t('modifiers')}</p>
    ${esHard
      ? `<p class="modificadores-ayuda">${t('previewAllRules')}</p><div class="run-preview-mix">${MODIFICADORES.filter((mod) => mod.id !== MOD_HARD).map((mod) => modificadorPreviewHTML(mod, MODS_HARD_ACTIVOS, true, modo)).join('')}</div>`
      : `<p class="modificadores-ayuda">${t('modifierChooseBeforeStart')}</p><div class="modificador-grid" aria-label="${t('modifiers')}">${modificadores}</div>`}
  </div>`);
  pantalla('difficultyMenu');
  hudMenu(nombre);
  if (preservarScroll) el.overlay.scrollTop = scrollPrevio;
  if (app.demoModo !== modo || !app.demo) crearDemo(modo);
  else {
    el.demoCtx = null;
    ajustarLienzoDemo();
    pintarTituloDemo();
    renderDemo();
  }
  const filas = filasDelOverlay();
  focoIndice = focoAccion ? filas.findIndex((fila) => fila.getAttribute('data-accion') === focoAccion) : 0;
  if (focoIndice < 0) focoIndice = 0;
  pintarFoco(false);
}

function alternarModificadorMenu(id) {
  if (app.pantalla !== 'difficultyMenu' || app.dificultadSel === MOD_HARD) return;
  const spec = MODIFICADORES.find((mod) => mod.id === id && mod.id !== MOD_HARD);
  if (!spec || !(guardado.best[spec.desbloqueo] > 0)) {
    audio.play('locked');
    return;
  }
  const activos = new Set(app.modificadoresMenu);
  if (activos.has(id)) activos.delete(id);
  else activos.add(id);
  app.modificadoresMenu = MODIFICADORES.filter((mod) => activos.has(mod.id)).map((mod) => mod.id);
  audio.play('ui');
  const boton = el.overlay.querySelector(`[data-accion="toggleMenuModifier:${id}"]`);
  const contenedor = boton && boton.closest ? boton.closest('.modificador-grid') : null;
  if (contenedor && boton.classList && typeof boton.setAttribute === 'function') {
    const seleccionado = activos.has(id);
    boton.classList.toggle('seleccionado', seleccionado);
    boton.setAttribute('aria-pressed', String(seleccionado));
    const marca = boton.querySelector('.modificador-seleccion');
    if (marca) marca.textContent = seleccionado ? '✓' : '+';
    return;
  }
  mostrarMenuDificultad(app.dificultadSel, `toggleMenuModifier:${id}`, true);
}

function empezarDesdeMenuDificultad(modo) {
  if (modo !== app.dificultadSel) return;
  if (modo === MOD_HARD) {
    app.modo = MOD_HARD;
    app.nivel = null;
    app.modificadoresActivos = MODS_HARD_ACTIVOS.slice();
    audio.precargarModificadores();
    if (guardado.animacionMod && !sinMovimiento()) mostrarIntroMod();
    else {
      audio.pararMusica(0.2);
      iniciarHardMod(false);
    }
    return;
  }
  empezarPartida(modo, null, app.modificadoresMenu);
}

function iniciarVistaPrevia(modo, volver = 'modes', regresarModo = null) {
  if (!configDeModo(modo)) return;
  const spec = MODIFICADORES.find((mod) => mod.id === modo);
  const activos = modo === MOD_HARD
    ? MODS_HARD_ACTIVOS.slice()
    : spec ? [modo] : [];
  app.preRun = { modo, volver, regresarModo, modificadores: activos };
  pintarVistaPrevia();
}

function muestraTableroPreview(cfg) {
  const muestra = new Game(cfg);
  const centroX = Math.floor(cfg.columnas / 2);
  const centroY = Math.floor(cfg.filas / 2);
  muestra.pulsar(centroX, centroY);
  const inicioX = Math.max(0, Math.min(cfg.columnas - 7, centroX - 3));
  const inicioY = Math.max(0, Math.min(cfg.filas - 5, centroY - 2));
  const celdas = [];
  for (let dy = 0; dy < 5; dy += 1) {
    for (let dx = 0; dx < 7; dx += 1) {
      const x = inicioX + dx;
      const y = inicioY + dy;
      if (!muestra.dentro(x, y)) {
        celdas.push('cerrada');
        continue;
      }
      const celda = muestra.tablero.celdas[muestra.indice(x, y)];
      celdas.push(!celda.revelada ? 'cerrada' : celda.mina ? 'mina' : celda.adj ? String(celda.adj) : 'vacia');
    }
  }
  return celdas;
}

function teselaPreviewHTML(tipo) {
  const numero = /^[1-8]$/.test(tipo);
  const marca = tipo === 'mina' ? '✹' : numero ? tipo : '';
  const clase = tipo === 'vacia' || numero ? 'abierta numero' : tipo === 'mina' ? 'mina' : 'cerrada';
  return `<span class="run-preview-cell ${clase}">${marca}</span>`;
}

function modificadorPreviewHTML(mod, activos, hard, modoBase) {
  const activo = activos.includes(mod.id);
  const fijo = mod.id === modoBase;
  const desbloqueado = (guardado.best[mod.desbloqueo] || 0) > 0;
  if (hard) {
    const detalle = mod.id === MOD_COUNTDOWN ? t('hardCountdownRule') : t(mod.regla);
    return `<span class="run-preview-pill activo" style="--tono:${mod.color}"><i></i><span><b>${t(mod.nombre)}</b><small>${detalle}</small></span></span>`;
  }
  const bloqueado = !desbloqueado && !activo;
  const etiqueta = fijo
    ? t('previewSelected')
    : bloqueado
      ? t('modifierUnlock', { difficulty: nombreDificultad(mod.desbloqueo) })
      : t(mod.regla);
  const noEditable = bloqueado || fijo;
  return `<button type="button" class="run-preview-toggle${activo ? ' activo' : ''}${bloqueado ? ' bloqueado' : ''}${fijo ? ' fijo' : ''}" data-accion="togglePreviewModifier:${mod.id}" aria-pressed="${activo}"${noEditable ? ' disabled aria-disabled="true"' : ''} style="--tono:${mod.color}">
    <span class="run-preview-check" aria-hidden="true">${activo ? '✓' : '+'}</span>
    <span class="run-preview-toggle-copy"><b>${t(mod.nombre)}</b><small>${etiqueta}</small></span>
  </button>`;
}

function pintarVistaPrevia(focoAccion = null) {
  if (!app.preRun) return;
  const { modo, volver, modificadores } = app.preRun;
  const hard = modo === MOD_HARD;
  const cfg = configConModificadores(modo, modificadores);
  if (!cfg) return;
  const nombre = nombreDificultad(modo);
  const hardMod = hard ? MODIFICADORES.find((mod) => mod.id === MOD_HARD) : null;
  const reglas = MODIFICADORES.filter((mod) => mod.id !== MOD_HARD);
  const tiles = muestraTableroPreview(cfg);
  const ajustes = hard
    ? `<p class="run-preview-note destacado">${t('hardModNote')}</p>`
    : `<p class="run-preview-note">${modificadores.length ? t('previewModifiedNote') : t('previewClassicNote')}</p>`;
  const listaReglas = hard
    ? `<div class="run-preview-mix">${reglas.map((mod) => modificadorPreviewHTML(mod, modificadores, true, modo)).join('')}</div>`
    : `<div class="run-preview-options">${reglas.map((mod) => modificadorPreviewHTML(mod, modificadores, false, modo)).join('')}</div>`;
  const regresar = volver === 'custom' ? 'backCustomPreview' : 'cancelRunPreview';
  ponerOverlay(`<section class="panel run-preview-panel">
    <header class="run-preview-head">
      <div><p class="kicker">${t('runPreviewKicker')}</p><h2>${t('runPreviewTitle')}</h2></div>
      <button class="ghost" type="button" data-accion="${regresar}">${t('back')}<kbd>Esc</kbd></button>
    </header>
    <div class="run-preview-layout">
      <article class="run-preview-showcase" style="--tono:${hardMod ? hardMod.color : tonoDificultad(modo)}">
        <div class="run-preview-board" aria-hidden="true">${tiles.map(teselaPreviewHTML).join('')}</div>
        <p class="kicker">${hard ? t('hardModTag') : t('runPreviewKicker')}</p>
        <h3>${nombre}</h3>
        ${ajustes}
      </article>
      <section class="run-preview-rules">
        <div class="run-preview-section-head"><p class="grupo">${t('previewModifiersTitle')}</p><small>${hard ? t('previewAllRules') : t('previewModifiersHint')}</small></div>
        ${listaReglas}
      </section>
    </div>
    <div class="acciones run-preview-actions">
      <button class="principal" type="button" data-accion="confirmRunPreview"><span>${t('start')}</span><kbd>↵</kbd></button>
    </div>
  </section>`);
  pantalla('runPreview');
  hudMenu(nombre);
  const filas = filasDelOverlay();
  focoIndice = focoAccion ? filas.findIndex((fila) => fila.getAttribute('data-accion') === focoAccion) : 0;
  if (focoIndice < 0) focoIndice = 0;
  pintarFoco();
}

function alternarModificadorPreview(id) {
  if (!app.preRun || app.preRun.modo === MOD_HARD) return;
  const spec = MODIFICADORES.find((mod) => mod.id === id && mod.id !== MOD_HARD);
  if (!spec || id === app.preRun.modo || (!(guardado.best[spec.desbloqueo] > 0) && !app.preRun.modificadores.includes(id))) {
    audio.play('locked');
    return;
  }
  const activos = new Set(app.preRun.modificadores);
  if (activos.has(id)) activos.delete(id);
  else activos.add(id);
  app.preRun.modificadores = [...activos];
  audio.play('ui');
  pintarVistaPrevia(`togglePreviewModifier:${id}`);
}

function cancelarVistaPrevia() {
  const volver = app.preRun && app.preRun.volver;
  const modo = app.preRun && app.preRun.modo;
  const regresarModo = app.preRun && app.preRun.regresarModo;
  app.preRun = null;
  if (volver === 'custom') mostrarPersonalizada();
  else if (volver === 'difficultyMenu') mostrarMenuDificultad(regresarModo || modo);
  else mostrarDificultades();
}

function confirmarVistaPrevia() {
  if (!app.preRun) return;
  const { modo, modificadores } = app.preRun;
  app.modificadoresActivos = modo === MOD_HARD ? MODS_HARD_ACTIVOS.slice() : modificadores.slice();
  app.preRun = null;
  if (modo === MOD_HARD) {
    app.modo = MOD_HARD;
    app.nivel = null;
    audio.precargarModificadores();
    if (guardado.animacionMod && !sinMovimiento()) mostrarIntroMod();
    else {
      audio.pararMusica(0.2);
      iniciarHardMod(false);
    }
    return;
  }
  empezarPartida(modo, null, modificadores);
}

function mostrarIntroMod(iniciarAudio = true) {
  if (iniciarAudio) {
    app.modIntroTail = false;
    app.modIntroToken += 1;
    app.modIntroDuration = MOD_INTRO_FALLBACK_SEGUNDOS;
  }
  const token = app.modIntroToken;
  ponerOverlay(`<section class="mod-intro" aria-label="${t('modifierIntroTitle')}"><canvas id="mod-intro-portal" aria-hidden="true"></canvas></section>`);
  pantalla('modifierIntro');
  hudMenu(t('hardModName'));
  enfocarPrimero();
  if (!iniciarAudio) return;
  app.modIntroFallbackStart = performance.now();
  Promise.all([
    audio.musica('introMod', 0, 0.28, () => {
      if (token !== app.modIntroToken) return;
      if (app.pantalla === 'modifierIntro') iniciarHardMod(true);
      else if (app.modIntroTail) {
        app.modIntroTail = false;
        audio.musica('hardMod', 0, 1.0);
      }
    }),
    audio.duracionMusica('introMod'),
  ]).then(([, duracion]) => {
    if (token !== app.modIntroToken) return;
    app.modIntroDuration = duracion || MOD_INTRO_FALLBACK_SEGUNDOS;
    app.modIntroFallbackStart = performance.now();
  });
}

function iniciarHardMod(desdeFinalIntro = false) {
  app.modIntroTail = Boolean(desdeFinalIntro);
  empezarPartida(MOD_HARD, null, MODS_HARD_ACTIVOS);
}

function saltarIntroMod() {
  app.modIntroToken += 1;
  app.modIntroTail = false;
  audio.pararMusica(0.2);
  iniciarHardMod(false);
}

function abrirHardMod() {
  const requisito = MODIFICADORES.find((mod) => mod.id === MOD_HARD)?.desbloqueo;
  if (!requisito || !(guardado.best[requisito] > 0)) {
    audio.play('locked');
    mostrarDificultades();
    return;
  }
  iniciarVistaPrevia(MOD_HARD);
}

function tiempoIntroMod() {
  const audioTime = audio.tiempoMusica('introMod');
  return audioTime === null
    ? Math.max(0, (performance.now() - app.modIntroFallbackStart) / 1000)
    : audioTime;
}

function renderIntroMod() {
  const canvas = document.getElementById('mod-intro-portal');
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const segundos = tiempoIntroMod();
  const progreso = Math.min(1, segundos / MOD_INTRO_PORTAL_SEGUNDOS);
  const smooth = progreso * progreso * (3 - 2 * progreso);
  const energia = audio.nivelMusica();
  const pulso = Math.min(1, energia.nivel * 2.6 + energia.graves * 1.05 + (energia.transiente || 0) * 0.75);
  const cx = width / 2;
  const cy = height * 0.52;
  const radioMax = Math.max(26, Math.min(width, height) * 0.38);
  const giro = segundos * (0.22 + pulso * 0.16);

  const resplandor = ctx.createRadialGradient(cx, cy, 2, cx, cy, radioMax * 1.65);
  resplandor.addColorStop(0, `rgba(255,24,31,${0.08 + pulso * 0.22})`);
  resplandor.addColorStop(0.38, `rgba(255,0,20,${0.035 + pulso * 0.09})`);
  resplandor.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = resplandor;
  ctx.fillRect(0, 0, width, height);

  for (let ring = 4; ring >= 0; ring -= 1) {
    const phase = Math.max(0, smooth - ring * 0.085);
    const radius = 3 + radioMax * (0.2 + phase * 0.8) + pulso * (5 + ring * 2);
    const alpha = 0.12 + phase * 0.62 + pulso * 0.12;
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius, radius * (0.46 + phase * 0.22), -giro * (ring % 2 ? 1 : -1), 0, Math.PI * 2);
    ctx.strokeStyle = ring === 0 ? `rgba(255,42,48,${alpha})` : `rgba(242,242,242,${alpha * 0.68})`;
    ctx.lineWidth = ring === 0 ? 1.5 + pulso * 3 : 1;
    ctx.stroke();
  }

  const marcas = Math.floor(8 + smooth * 52);
  for (let i = 0; i < marcas; i += 1) {
    const angle = (i / marcas) * Math.PI * 2 + giro;
    const inner = radioMax * (0.34 + smooth * 0.12);
    const outer = radioMax * (0.46 + smooth * 0.44 + pulso * 0.04);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.strokeStyle = i % 5 === 0 ? `rgba(255,43,43,${0.22 + pulso * 0.5})` : `rgba(235,235,235,${0.08 + smooth * 0.3})`;
    ctx.lineWidth = i % 5 === 0 ? 2 : 1;
    ctx.stroke();
  }

  if (progreso >= 1 && app.pantalla === 'modifierIntro') {
    iniciarHardMod(true);
  }
}

const fxHard = { golpe: 0, destello: 0, ultimoGolpe: 0, ultimaMuestra: 0, horaAnterior: null };

function renderFondoHard() {
  const canvas = el.modAtmosfera;
  if (!canvas) return;
  if (app.modo !== MOD_HARD || !['playing', 'paused'].includes(app.pantalla)) {
    canvas.hidden = true;
    fxHard.golpe = 0;
    fxHard.destello = 0;
    fxHard.ultimaMuestra = 0;
    fxHard.horaAnterior = null;
    return;
  }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = el.stage.clientWidth || window.innerWidth;
  const height = el.stage.clientHeight || window.innerHeight;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  canvas.hidden = false;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const audioFrame = audio.nivelMusica();
  const horaMusica = audio.tiempoMusica('hardMod') ?? 0;
  const ease = (valor) => {
    const x = Math.max(0, Math.min(1, valor));
    return x * x * (3 - 2 * x);
  };
  const entraPausa = ease((horaMusica - HARD_BREAK_START) / 0.07);
  const salePausa = ease((horaMusica - (HARD_RETURN_START - 0.02)) / 0.22);
  const silencioMusical = Math.max(0, entraPausa - salePausa);
  const regreso = ease((horaMusica - HARD_RETURN_START) / (HARD_RETURN_DURATION * 0.83));
  const nivel = Math.min(1, audioFrame.nivel * 1.12 + audioFrame.medios * 0.18);
  const graves = audioFrame.graves;
  const agudos = audioFrame.agudos;
  const ahora = performance.now();
  const dt = fxHard.ultimaMuestra ? Math.min(80, ahora - fxHard.ultimaMuestra) : 16;
  const retornoMusical = fxHard.horaAnterior !== null
    && fxHard.horaAnterior < HARD_RETURN_START && horaMusica >= HARD_RETURN_START;
  fxHard.ultimaMuestra = ahora;
  if (retornoMusical) {
    fxHard.destello = 1;
    audio.retornoHard();
  }
  if (audioFrame.transiente > 0.72 && ahora - fxHard.ultimoGolpe > 1250 && silencioMusical < 0.2) {
    fxHard.golpe = Math.max(fxHard.golpe, Math.min(0.78, audioFrame.transiente * 0.86));
    fxHard.ultimoGolpe = ahora;
    audio.pulsoHard(audioFrame.transiente);
  }
  fxHard.horaAnterior = horaMusica;
  fxHard.golpe *= Math.exp(-dt / 520);
  fxHard.destello *= Math.exp(-dt / 760);
  const impacto = fxHard.golpe;
  const destello = fxHard.destello;
  const atenuacion = 1 - silencioMusical * 0.96;
  const intensidad = (0.84 + nivel * 0.5 + regreso * 0.26 + impacto * 0.12 + destello * 0.3) * atenuacion;

  const cx = width * 0.5;
  const cy = height * 0.52;
  const radioMax = Math.max(width, height);
  const gradient = ctx.createRadialGradient(cx, cy, Math.min(width, height) * 0.025, cx, cy, radioMax * 0.78);
  gradient.addColorStop(0, `rgba(255,8,24,${(0.075 + intensidad * 0.1 + graves * 0.08 + destello * 0.24) * atenuacion})`);
  gradient.addColorStop(0.4, `rgba(176,0,15,${(0.08 + graves * 0.14 + regreso * 0.08 + destello * 0.16) * atenuacion})`);
  gradient.addColorStop(1, `rgba(18,0,2,${(0.035 + agudos * 0.05) * atenuacion})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const edadRegreso = horaMusica - HARD_RETURN_START;
  if (destello > 0.015 || (edadRegreso >= 0 && edadRegreso <= HARD_RETURN_DURATION)) {
    const barrido = ease(Math.max(0, edadRegreso) / HARD_RETURN_DURATION);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const luz = ctx.createRadialGradient(cx, cy, 0, cx, cy, radioMax * 0.68);
    luz.addColorStop(0, `rgba(255,28,38,${destello * 0.34 + regreso * 0.12})`);
    luz.addColorStop(0.3, `rgba(255,8,24,${destello * 0.2 + regreso * 0.06})`);
    luz.addColorStop(1, 'rgba(255,0,0,0)');
    ctx.fillStyle = luz;
    ctx.fillRect(0, 0, width, height);
    for (let aro = 0; aro < 3; aro += 1) {
      const avance = Math.max(0, barrido - aro * 0.14);
      if (avance >= 1) continue;
      const radio = Math.max(width, height) * (0.045 + avance * 0.7);
      ctx.beginPath();
      ctx.arc(cx, cy, radio, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,48,57,${destello * (0.32 - aro * 0.07) + (1 - avance) * 0.16})`;
      ctx.lineWidth = 1.5 + destello * (3.5 - aro * 0.6);
      ctx.shadowColor = 'rgba(255,30,40,.75)';
      ctx.shadowBlur = 24 + destello * 30;
      ctx.stroke();
    }
    ctx.restore();
  }

  const espectro = audioFrame.espectro;
  if (!espectro || !espectro.length) return;
  const bloques = Math.min(32, espectro.length);
  const pasoX = width / bloques;
  const pasoY = height / bloques;
  for (let i = 0; i < bloques; i += 1) {
    const energia = Math.min(1, espectro[i] * 1.08 + impacto * 0.2 + regreso * 0.16 + destello * 0.36) * atenuacion;
    if (energia < 0.045) continue;
    const alpha = Math.min(0.7, 0.075 + energia * 0.44);
    ctx.fillStyle = `rgba(255,46,55,${alpha})`;
    const ancho = Math.max(2, pasoX * 0.3);
    const alto = 1 + energia * (2 + graves * 5);
    const y = i * pasoY;
    ctx.fillRect(i * pasoX, 0, ancho, alto);
    ctx.fillRect(width - ancho, y, alto, Math.max(2, pasoY * 0.3));
    ctx.fillRect(width - (i + 1) * pasoX, height - alto, ancho, alto);
    ctx.fillRect(0, height - y - pasoY * 0.3, alto, Math.max(2, pasoY * 0.3));
  }
}

function iconoBloqueadoHTML() {
  return '<svg class="custom-lock" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/></svg>';
}

function botonPasoHTML(campo, delta, nombre, bloqueado, titulo) {
  const direccion = delta < 0 ? 'minus' : 'plus';
  const simbolo = bloqueado ? iconoBloqueadoHTML() : delta < 0 ? '−' : '+';
  const etiqueta = bloqueado
    ? t(titulo)
    : t(direccion === 'minus' ? 'customDecrease' : 'customIncrease', { field: nombre });
  return `<button class="paso-control${bloqueado ? ' bloqueado' : ''}" type="button" data-paso="${campo}:${delta}" aria-label="${etiqueta}" title="${etiqueta}"${bloqueado ? ' disabled aria-disabled="true"' : ''}>${simbolo}</button>`;
}

function filaPasoHTML({ idx, nombre, campo, valor, min, max }) {
  const inferior = valor <= min;
  const superior = valor >= max;
  return `<div class="row paso-row" data-campo="${campo}" role="group" aria-label="${nombre}">
    <span class="row-idx">${dosDigitos(idx + 1)}</span>
    <span class="row-name">${nombre}</span>
    <span class="paso">
      ${botonPasoHTML(campo, -1, nombre, inferior, 'customMinReached')}
      <b>${valor}</b>
      ${botonPasoHTML(campo, 1, nombre, superior, 'customMaxReached')}
    </span>
  </div>`;
}

const PLANTILLAS_PERSONALIZADAS = {
  compact: { filas: 9, columnas: 9, minas: 10 },
  balanced: { filas: 16, columnas: 16, minas: 40 },
  wide: { filas: 16, columnas: 30, minas: 99 },
};

function vistaCampoPersonalizadoHTML(c) {
  const columnas = Math.max(5, Math.min(11, Math.round(Math.sqrt(42 * c.columnas / c.filas))));
  const filas = Math.max(3, Math.min(9, Math.round(42 / columnas)));
  const total = columnas * filas;
  const minas = Math.round(total * c.minas / (c.filas * c.columnas));
  const puntuacion = (indice) => {
    let valor = Math.imul(indice + 1, 0x45d9f3b) >>> 0;
    valor = Math.imul(valor ^ (valor >>> 16), 0x45d9f3b) >>> 0;
    return ((valor ^ (valor >>> 16)) >>> 0) / 4294967296;
  };
  const seleccionadas = new Set(Array.from({ length: total }, (_, indice) => indice)
    .sort((a, b) => puntuacion(a) - puntuacion(b)).slice(0, minas));
  const celdas = Array.from({ length: total }, (_, indice) => {
    const score = puntuacion(indice);
    return `<i class="custom-preview-cell${seleccionadas.has(indice) ? ' mina' : ''}" data-score="${score.toFixed(5)}"></i>`;
  }).join('');
  return `<div class="custom-mini-board" style="--custom-columns:${columnas};--custom-ratio:${columnas} / ${filas}" aria-hidden="true">${celdas}</div>`;
}

function plantillaSeleccionada(id, c) {
  const plantilla = PLANTILLAS_PERSONALIZADAS[id];
  return plantilla && plantilla.filas === c.filas && plantilla.columnas === c.columnas && plantilla.minas === c.minas;
}

function botonPlantillaHTML(id, c) {
  const plantilla = PLANTILLAS_PERSONALIZADAS[id];
  const activa = plantillaSeleccionada(id, c);
  return `<button class="custom-preset${activa ? ' activa' : ''}" type="button" data-accion="customPreset:${id}" aria-pressed="${activa}">
    <b>${t(`customPreset${id[0].toUpperCase()}${id.slice(1)}`)}</b>
    <small>${plantilla.columnas} × ${plantilla.filas} · ${plantilla.minas} ${unitMinas(plantilla.minas)}</small>
  </button>`;
}

function mostrarPersonalizada(foco = 0) {
  const c = guardado.custom;
  const { max } = limitesMinas(c.filas, c.columnas);
  const pct = densidadCustom();
  const salidaMinas = t('customMineOutput', { mines: c.minas, pct });
  const minasMin = LIMITES_PERSONALIZADA.minasMin;
  const filas = [
    filaPasoHTML({ idx: 0, nombre: t('customRows'), campo: 'filas', valor: c.filas, min: LIMITES_PERSONALIZADA.filasMin, max: LIMITES_PERSONALIZADA.filasMax }),
    filaPasoHTML({ idx: 1, nombre: t('customColumns'), campo: 'columnas', valor: c.columnas, min: LIMITES_PERSONALIZADA.columnasMin, max: LIMITES_PERSONALIZADA.columnasMax }),
    filaHTML({
      accion: 'customStart',
      idx: 2,
      nombre: t('start'),
      detalle: salidaMinas,
      derecha: '↵',
    }),
  ];
  ponerOverlay(`<div class="panel custom-panel">
    ${cabeceraPanel(t('custom'), botonVolver())}
    <p class="custom-intro">${t('customIntro')}</p>
    <div class="custom-presets" role="group" aria-label="${t('customPresets')}">
      ${Object.keys(PLANTILLAS_PERSONALIZADAS).map((id) => botonPlantillaHTML(id, c)).join('')}
    </div>
    <div class="custom-layout">
      <section class="custom-controls">
        <p class="grupo">${t('customShape')}</p>
        <div class="filas">${filas.slice(0, 2).join('')}</div>
        <div class="custom-density">
          <label class="custom-density-head" for="custom-mines-range"><b>${t('customMines')}</b></label>
          <span class="custom-mines-stepper" data-campo="minas" role="group" aria-label="${t('customMines')}">
            ${botonPasoHTML('minas', -1, t('customMines'), c.minas <= minasMin, 'customMinReached')}
            <output class="custom-mines-output">${salidaMinas}</output>
            ${botonPasoHTML('minas', 1, t('customMines'), c.minas >= max, 'customMaxReached')}
          </span>
          <input id="custom-mines-range" type="range" min="${minasMin}" max="${max}" value="${c.minas}" aria-valuetext="${salidaMinas}" data-custom-mines>
          <span class="custom-density-range"><small>${minasMin}</small><small>${max}</small></span>
        </div>
        <div class="filas custom-start">${filas[2]}</div>
      </section>
      <aside class="custom-preview">
        <div class="custom-preview-head"><span class="kicker">${t('customFieldPreview')}</span><b>${c.columnas} × ${c.filas}</b></div>
        ${vistaCampoPersonalizadoHTML(c)}
        <div class="custom-density-meter" aria-hidden="true"><i style="width:${pct}%"></i></div>
        <p class="custom-preview-caption">${t('customMineOutput', { mines: c.minas, pct })}</p>
      </aside>
    </div>
  </div>`);
  pantalla('custom');
  hudMenu(t('diffCustom'));
  const filasUi = filasDelOverlay();
  focoIndice = Math.min(foco, Math.max(0, filasUi.length - 1));
  pintarFoco();
}

function elegirPlantillaPersonalizada(id) {
  const plantilla = PLANTILLAS_PERSONALIZADAS[id];
  if (!plantilla) return;
  guardado.custom = { ...plantilla };
  guardar();
  audio.play('ui');
  mostrarPersonalizada(0);
}

function sincronizarBotonPaso(campo, delta, bloqueado, etiqueta) {
  const selector = `[data-paso="${campo}:${delta}"]`;
  const boton = el.overlay.querySelector(selector);
  if (!boton) return;
  const nombre = delta < 0 ? t('customDecrease', { field: etiqueta }) : t('customIncrease', { field: etiqueta });
  const texto = bloqueado ? t(delta < 0 ? 'customMinReached' : 'customMaxReached') : nombre;
  boton.disabled = bloqueado;
  boton.classList.toggle('bloqueado', bloqueado);
  boton.setAttribute('aria-disabled', String(bloqueado));
  boton.setAttribute('aria-label', texto);
  boton.setAttribute('title', texto);
  boton.innerHTML = bloqueado ? iconoBloqueadoHTML() : delta < 0 ? '−' : '+';
}

function actualizarDensidadPersonalizada(valor) {
  const c = { ...guardado.custom, minas: Number(valor) };
  const { min, max } = limitesMinas(c.filas, c.columnas);
  c.minas = Math.max(min, Math.min(max, Math.floor(c.minas) || min));
  guardado.custom = c;
  guardar();
  const pct = densidadCustom();
  const salida = t('customMineOutput', { mines: c.minas, pct });
  const input = el.overlay.querySelector('[data-custom-mines]');
  if (input) input.setAttribute('aria-valuetext', salida);
  const output = el.overlay.querySelector('.custom-mines-output');
  if (output) output.textContent = salida;
  const caption = el.overlay.querySelector('.custom-preview-caption');
  if (caption) caption.textContent = salida;
  const meter = el.overlay.querySelector('.custom-density-meter i');
  if (meter) meter.style.width = `${pct}%`;
  el.overlay.querySelectorAll('.custom-preview-cell[data-score]').forEach((celda) => {
    celda.classList.toggle('mina', Number(celda.getAttribute('data-score')) < c.minas / (c.filas * c.columnas));
  });
  el.overlay.querySelectorAll('.custom-preset[data-accion]').forEach((boton) => {
    const id = boton.getAttribute('data-accion').slice('customPreset:'.length);
    const activa = plantillaSeleccionada(id, c);
    boton.classList.toggle('activa', Boolean(activa));
    boton.setAttribute('aria-pressed', String(Boolean(activa)));
  });
  sincronizarBotonPaso('minas', -1, c.minas <= min, t('customMines'));
  sincronizarBotonPaso('minas', 1, c.minas >= max, t('customMines'));
  const inicio = el.overlay.querySelector('[data-accion="customStart"] .row-name small');
  if (inicio) inicio.textContent = salida;
}

function pasoPersonalizado(campo, delta) {
  const c = { ...guardado.custom };
  const limites = {
    filas: [LIMITES_PERSONALIZADA.filasMin, LIMITES_PERSONALIZADA.filasMax],
    columnas: [LIMITES_PERSONALIZADA.columnasMin, LIMITES_PERSONALIZADA.columnasMax],
    minas: [LIMITES_PERSONALIZADA.minasMin, limitesMinas(c.filas, c.columnas).max],
  };
  if (!limites[campo]) return;
  const antes = c[campo];
  c[campo] = Math.max(limites[campo][0], Math.min(limites[campo][1], antes + delta));
  if (c[campo] === antes) return;
  const maxMinas = limitesMinas(c.filas, c.columnas).max;
  c.minas = Math.max(LIMITES_PERSONALIZADA.minasMin, Math.min(maxMinas, c.minas));
  guardado.custom = c;
  guardar();
  audio.play('ui');
  mostrarPersonalizada(focoIndice);
}

function pasoVolumen(delta) {
  guardado.volumen = Math.max(0, Math.min(100, (Number(guardado.volumen) || 0) + (Number(delta) || 0)));
  audio.setVolumen(guardado.volumen);
  guardar();
  audio.play('ui');
  const marca = el.overlay.querySelector('[data-ajuste^="volumen"]');
  const valor = marca && marca.closest('.paso') ? marca.closest('.paso').querySelector('b') : null;
  if (valor) valor.textContent = `${guardado.volumen} %`;
}

function pintarLienzoVacio() {
  if (!el.lienzoCtx) el.lienzoCtx = el.canvas.getContext('2d');
  ajustarLienzo();
  const ctx = el.lienzoCtx;
  ctx.setTransform(vista.dpr, 0, 0, vista.dpr, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, vista.width, vista.height);
}

function empezarPartida(modo, nivel = null, modificadores = []) {
  app.demo = null;
  app.modo = modo;
  app.nivel = modo === 'campaign' ? nivel : null;
  app.modificadoresActivos = modo === 'campaign' ? [] : [...new Set(modificadores)];
  const cfg = modo === 'campaign'
    ? configNivel(nivel)
    : configConModificadores(modo, app.modificadoresActivos);
  app.preRun = null;
  if (!cfg) {
    mostrarCampaña();
    return;
  }
  app.juego = new Game(cfg, eventosJuego);
  if (modo === MOD_HARD) {
    fxHard.golpe = 0;
    fxHard.destello = 0;
    fxHard.ultimoGolpe = 0;
    fxHard.ultimaMuestra = 0;
    fxHard.horaAnterior = null;
  }
  casillaArmada = null;
  app.record = false;
  app.contado = false;
  app.flagMode = false;
  el.flagToggle.setAttribute('aria-pressed', 'false');
  el.flagToggle.classList.remove('activo');
  ponerOverlay(null);
  ocultarLupa();
  pantalla('playing');
  el.senal.textContent = t('startSignal');
  el.senal.classList.add('visible');
  ajustarLienzo();
  actualizarMarcador();
  audio.play('start');
}

function reiniciarPartida() {
  if (app.modo === 'campaign' && app.nivel !== null) empezarPartida('campaign', app.nivel);
  else empezarPartida(app.modo, null, app.modificadoresActivos);
}

function pausarJuego() {
  const j = app.juego;
  if (!j || j.terminada) return;
  j.pausado = true;

  ponerOverlay(`<div class="panel fin">
    <header class="fin-cabeza">
      <p class="kicker">${nombreDificultad(app.modo)}</p>
      <h2 class="cifra">${t('pause')}</h2>
    </header>
    <div class="acciones">
      <button class="principal" type="button" data-accion="resume"><span>${t('resume')}</span><kbd>P</kbd></button>
      <button type="button" data-accion="restart"><span>${t('restart')}</span><kbd>R</kbd></button>
      <button type="button" data-accion="toMenu"><span>${t('quitToMenu')}</span><kbd>Esc</kbd></button>
    </div>
  </div>`);
  pantalla('paused');
  enfocarPrimero();
}

function reanudar() {
  const j = app.juego;
  if (!j) return;
  j.pausado = false;
  ponerOverlay(null);
  pantalla('playing');
}

function contabilizarFin(gano) {
  if (app.contado) return;
  app.contado = true;
  const s = guardado.stats;
  s.games += 1;
  s.timeMs = (s.timeMs || 0) + Math.max(0, Math.floor((app.juego && app.juego.tiempoMs) || 0));
  if (gano) {
    s.wins += 1;
    s.streak += 1;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
  } else {
    s.streak = 0;
  }
  if (gano && app.modo === 'campaign' && app.nivel !== null) {
    const prev = guardado.campaign.best[app.nivel] || 0;
    if (prev === 0 || app.juego.tiempoMs < prev) {
      guardado.campaign.best[app.nivel] = Math.max(1, Math.floor(app.juego.tiempoMs));
      app.record = true;
    }

    const siguiente = Math.min(NIVELES.length, app.nivel + 2);
    if (guardado.campaign.unlocked < siguiente) guardado.campaign.unlocked = siguiente;
  } else if (gano && (app.modo === MOD_HARD || (esDificultadFija(app.modo) && app.modificadoresActivos.length === 0))) {
    const prev = guardado.best[app.modo];
    if (prev === 0 || app.juego.tiempoMs < prev) {
      guardado.best[app.modo] = Math.max(1, Math.floor(app.juego.tiempoMs));
      app.record = true;
    }
  }
  guardar();
}

function eventosJuego(tipo, datos) {
  const j = app.juego;
  switch (tipo) {
    case 'reveal':
      audio.play('reveal', { size: datos && datos.size });
      el.senal.classList.remove('visible');
      break;
    case 'chord':
      audio.play('chord');
      break;
    case 'flag':
      audio.play('flag');
      break;
    case 'unflag':
      audio.play('unflag');
      break;
    case 'boom':
    case 'timeout': {
      const explosion = tipo === 'boom';
      contabilizarFin(false);
      if (esModoModificador(app.modo)) audio.pararMusica(0);
      else audio.pararAmbiente(0);
      activarLuto();
      if (explosion) {
        if (typeof navigator.vibrate === 'function') navigator.vibrate([50, 40, 90]);
        audio.play('boom');
        const destello = document.getElementById('flash');
        if (destello) {
          destello.classList.remove('activo');
          void destello.offsetWidth;
          destello.classList.add('activo');
        }
      }
      setTimeout(() => {
        if (app.juego === j && j.estado === 'perdido') mostrarFinPerdida();
      }, RETARDO_INFORME);
      break;
    }
    case 'win':
      contabilizarFin(true);
      setTimeout(() => {
        if (app.juego === j && j.estado === 'ganado') mostrarFinGanada();
      }, 850);
      break;
    default:
      break;
  }
  actualizarMarcador();
}

function etiquetaPartida() {
  if (app.modo === 'campaign') {
    return t('campaignHud', { n: dosDigitos((app.nivel || 0) + 1), name: nombreNivel(app.nivel || 0) });
  }
  return nombreDificultad(app.modo);
}

function haySiguienteNivel() {
  return app.modo === 'campaign' && app.nivel !== null && app.nivel + 1 < NIVELES.length;
}

function accionesFin({ hayMas }) {

  if (app.modo === 'campaign') {
    const siguiente = hayMas && haySiguienteNivel()
      ? `<button class="principal" type="button" data-accion="nextLevel"><span>${t('campaignNext')}</span><kbd>↵</kbd></button>`
      : `<button class="principal" type="button" data-accion="restart"><span>${t('again')}</span><kbd>R</kbd></button>`;
    return `${siguiente}
      <button type="button" data-accion="campaign"><span>${t('campaign')}</span><kbd>Esc</kbd></button>`;
  }
  return `<button class="principal" type="button" data-accion="restart"><span>${t('again')}</span><kbd>R</kbd></button>
      <button type="button" data-accion="toMenu"><span>${t('menu')}</span><kbd>Esc</kbd></button>`;
}

function mostrarFinGanada() {
  const j = app.juego;
  if (!j) return;
  audio.musica(esModoModificador(app.modo) ? 'winMod' : 'win', 0, 1.1);
  const enCampaña = app.modo === 'campaign';
  const fija = app.modo === MOD_HARD || (esDificultadFija(app.modo) && !(j.cfg.modificadoresActivos && j.cfg.modificadoresActivos.length));
  const bestMs = enCampaña ? (guardado.campaign.best[app.nivel] || 0) : (fija ? guardado.best[app.modo] : 0);
  const aplicaRecord = enCampaña || fija;
  const notaRecord = !aplicaRecord
    ? ''
    : app.record
      ? `<span class="record-tag">${t('newRecord')}</span>`
      : `<span>${t('yourRecord', { time: formatoTiempo(bestMs) })}</span>`;
  if (enCampaña && app.nivel === NIVELES.length - 1) {

    ponerOverlay(`<div class="panel fin">
      <header class="fin-cabeza">
        <p class="kicker">${t('epilogueKicker')}</p>
        <h2 class="historia-titulo">${t('epilogueTitle')}</h2>
      </header>
      <p class="historia-texto">${t('epilogueText')}</p>
      <p class="nota">${t('clearedIn', { time: formatoTiempo(j.tiempoMs) })}${notaRecord ? `<br>${notaRecord}` : ''}</p>
      <div class="acciones">
        <button class="principal" type="button" data-accion="toMenu"><span>${t('epilogueCta')}</span><kbd>↵</kbd></button>
      </div>
    </div>`);
    pantalla('won');
    enfocarPrimero();
    return;
  }
  const totalSeguras = j.cfg.filas * j.cfg.columnas - j.cfg.minas;
  const despejadas = typeof j.tablero.despejadasPorJugador === 'number' ? j.tablero.despejadasPorJugador : totalSeguras;
  let tercera;
  if (enCampaña || fija) {
    const mejorMs = enCampaña ? (guardado.campaign.best[app.nivel] || 0) : (guardado.best[app.modo] || 0);
    tercera = datoFin(mejorMs > 0 ? formatoTiempo(mejorMs) : '—', t('statBest'));
  } else {
    tercera = datoFin(j.cfg.minas, t('statMines'));
  }
  const kicker = `${etiquetaPartida()} · ${t('clearedTag')}${app.record ? ` · ${t('newRecord')}` : ''}`;
  ponerBarraFin({
    variante: 'victoria',
    kicker,
    titulo: t('youWon'),
    susurro: t('winWhisper'),
    stats: `${datoFin(formatoTiempo(j.tiempoMs), t('statTime'))}${datoFin(`${despejadas}/${totalSeguras}`, t('statCleared'))}${tercera}`,
    parcela: parcelaPartida(j, enCampaña),
    acciones: accionesFin({ hayMas: true }),
    pantallaId: 'won',
  });
}

function datoFin(valor, etiqueta) {
  return `<div class="fin-dato"><b>${valor}</b><span>${etiqueta}</span></div>`;
}

function parcelaPartida(j, enCampaña) {
  return enCampaña
    ? `${t('parcelTag')} · ${nombreNivel(app.nivel || 0)}`
    : `${t('parcelTag')} · ${j.cfg.columnas} × ${j.cfg.filas} · ${j.cfg.minas} ${unitMinas(j.cfg.minas)}`;
}

function ponerBarraFin({ variante, kicker, titulo, susurro, stats, parcela, acciones, pantallaId }) {
  ponerOverlay(`<div class="panel fin-barra fin-${variante}">
    <header class="fin-cabeza">
      <p class="kicker">${kicker}</p>
      <h2 class="cifra ${variante === 'victoria' ? 'limpia' : 'derrota'}">${titulo}</h2>
      <p class="fin-susurro">${susurro}</p>
      <div class="fin-stats">${stats}</div>
      <p class="fin-parcela">${parcela}</p>
    </header>
    <div class="acciones">
      ${acciones}
    </div>
  </div>`, variante);
  pantalla(pantallaId);
  enfocarPrimero();

  const panel = el.overlay.querySelector('.fin-barra');
  const alto = panel ? Math.ceil(panel.offsetHeight || panel.getBoundingClientRect().height) : 0;
  if (alto > 0) {
    const banda = el.stage.getBoundingClientRect();
    const solape = Math.max(0, Math.round(banda.bottom - (window.innerHeight - alto)));
    huecoFin = solape;
    el.stage.style.paddingBottom = `${solape}px`;
    ajustarLienzo();
  }
}

function mostrarFinPerdida() {
  const j = app.juego;
  if (!j) return;
  audio.musica(esModoModificador(app.modo) ? 'deathMod' : 'death', 0, 1.2);
  const l = el.luto;
  if (!l || !l.classList.contains('revelado')) {
    activarLuto();
    if (lutoTemporizador) clearTimeout(lutoTemporizador);
    lutoTemporizador = setTimeout(() => {
      lutoTemporizador = 0;
      revelarTableroFin();
    }, RETARDO_REVELADO);
  }
  const totalSeguras = j.cfg.filas * j.cfg.columnas - j.cfg.minas;
  const despejadas = typeof j.tablero.despejadasPorJugador === 'number' ? j.tablero.despejadasPorJugador : 0;
  const enCampaña = app.modo === 'campaign';
  const mejor = enCampaña ? (guardado.campaign.best[app.nivel] || 0) : 0;
  const tercera = enCampaña
    ? datoFin(mejor > 0 ? formatoTiempo(mejor) : '—', t('statBest'))
    : datoFin(j.cfg.minas, t('statMines'));
  ponerBarraFin({
    variante: 'muerte',
    kicker: `${etiquetaPartida()} · ${t('casualtyTag')}`,
    titulo: t('youLost'),
    susurro: t('deathWhisper'),
    stats: `${datoFin(formatoTiempo(j.tiempoMs), t('statTime'))}${datoFin(`${despejadas}/${totalSeguras}`, t('statCleared'))}${tercera}`,
    parcela: parcelaPartida(j, enCampaña),
    acciones: accionesFin({ hayMas: false }),
    pantallaId: 'dead',
  });
}

function filaStat(idx, nombre, valor) {
  return filaHTML({ idx, nombre, derecha: valor, stat: true });
}

function datoCifra(valor, etiqueta, cuenta, formato) {
  const inner = cuenta === null
    ? `<b>${valor}</b>`
    : `<b data-cuenta="${cuenta}" data-formato="${formato}">0</b>`;
  return `<div class="dato-cifra">${inner}<span>${etiqueta}</span></div>`;
}

function mostrarPerfil() {
  app.juego = null;
  const s = guardado.stats;
  const hechos = campañaHechos();
  const tasaCruda = s.games > 0 ? Math.round((s.wins / s.games) * 100) : null;
  const tiempo = (id) => (guardado.best[id] > 0 ? formatoTiempo(guardado.best[id]) : '—');
  const sumaMejores = Object.values(guardado.campaign.best)
    .reduce((acc, valor) => acc + (Number(valor) || 0), 0);
  const cifras = [
    datoCifra(String(s.games), t('statsGames'), s.games, 'int'),
    datoCifra(String(s.wins), t('statsWins'), s.wins, 'int'),
    tasaCruda === null
      ? datoCifra('—', t('statsWinRate'), null, 'int')
      : datoCifra('0%', t('statsWinRate'), tasaCruda, 'pct'),
    datoCifra(String(s.bestStreak), t('statsBestStreak'), s.bestStreak, 'int'),
  ].join('');
  const ticks = NIVELES.map((_, i) => {
    const clases = ['tick'];
    if ((guardado.campaign.best[i] || 0) > 0) clases.push('hecho');
    else if (i === guardado.campaign.unlocked - 1) clases.push('actual');
    return `<span class="${clases.join(' ')}"></span>`;
  }).join('');
  const records = [
    ...DIFICULTADES.map((dificultad, indice) => filaStat(6 + indice, nombreDificultad(dificultad.id), tiempo(dificultad.id))),
    filaStat(6 + DIFICULTADES.length, nombreDificultad(MOD_HARD), tiempo(MOD_HARD)),
  ].join('');
  const indiceCampana = 7 + DIFICULTADES.length;
  const campana = [
    filaStat(indiceCampana, t('statsCampaign'), `${dosDigitos(hechos)}/${NIVELES.length} · ${t('statsCampaignTag')}`),
    filaStat(indiceCampana + 1, t('statsCampaignTotal'), sumaMejores > 0 ? formatoTiempo(sumaMejores) : '—'),
    filaStat(indiceCampana + 2, t('statsFieldTime'), s.timeMs > 0 ? formatoTiempo(s.timeMs) : '—'),
  ].join('');
  const peligro = filaHTML({
    accion: 'resetProgress',
    idx: 7 + DIFICULTADES.length + 3,
    nombre: t('resetProgress'),
    detalle: t('resetProgressTag'),
    derecha: '⌫',
    peligro: true,
  });
  ponerOverlay(`<div class="panel perfil">
    <div class="niveles-cabeza">
      <div>
        <p class="kicker">${t('storyDossier')}</p>
        <h2 class="panel-titulo">${t('profileTitle')}</h2>
      </div>
      ${botonVolver()}
    </div>
    <div class="perfil-cifras">${cifras}</div>
    <p class="grupo">${t('campaign')} · ${dosDigitos(hechos)}/${NIVELES.length}</p>
    <div class="perfil-ticks" role="img" aria-label="${t('statsCampaign')} ${hechos}/${NIVELES.length}">${ticks}</div>
    <div class="filas">${campana}</div>
    <p class="grupo">${t('record')}</p>
    <div class="filas">${records}</div>
    <div class="filas">${peligro}</div>
  </div>`);
  pantalla('profile');
  hudMenu(t('profile'));
  enfocarPrimero();
  el.overlay.querySelectorAll('[data-cuenta]').forEach((nodo) => {
    const objetivo = Number(nodo.getAttribute('data-cuenta')) || 0;
    const formato = nodo.getAttribute('data-formato') === 'pct'
      ? (v) => `${Math.round(v)}%`
      : (v) => String(Math.round(v));
    animarCifra(nodo, objetivo, formato);
  });
}

function mostrarConfirmacionBorrado() {
  ponerOverlay(`<div class="panel fin">
    <header class="fin-cabeza">
      <p class="kicker">${t('confirmResetTitle')}</p>
      <h2 class="cifra derrota" style="font-size:clamp(22px,5vw,34px)">${t('confirmResetYes')}</h2>
    </header>
    <p class="nota">${t('confirmResetBody')}</p>
    <div class="acciones">
      <button type="button" data-accion="confirmResetWipe"><span>${t('confirmResetYes')}</span></button>
      <button class="principal" type="button" data-accion="cancelReset"><span>${t('cancel')}</span><kbd>Esc</kbd></button>
    </div>
  </div>`);
  pantalla('reset');
  hudMenu(t('resetProgress'));
  enfocarPrimero();
}

function borrarTodo() {
  try {
    localStorage.removeItem(CLAVE);
  } catch (err) {
    
  }
  const limpio = nuevoRegistro();
  guardado.best = limpio.best;
  guardado.stats = limpio.stats;
  guardado.campaign = limpio.campaign;
  guardado.sound = limpio.sound;
  guardado.trama = limpio.trama;
  guardado.dobleClick = limpio.dobleClick;
  guardado.animacionMod = limpio.animacionMod;
  guardado.custom = limpio.custom;
  guardado.volumen = limpio.volumen;
  aplicarSonido();
  audio.setVolumen(100);
  document.documentElement.classList.toggle('trama', guardado.trama);
  guardar();
  if (app.resetDesde === 'settings') mostrarAjustes();
  else mostrarPerfil();
  el.hint.textContent = t('resetDone');
}

function mostrarAjustes() {
  const sonido = guardado.sound ? t('soundOn') : t('soundOff');
  const trama = guardado.trama ? t('on') : t('off');
  const animacionMod = guardado.animacionMod ? t('on') : t('off');
  const doble = guardado.dobleClick ? t('on') : t('off');
  ponerOverlay(`<div class="panel ajustes">
    <div class="niveles-cabeza">
      <div>
        <p class="kicker">v2.0</p>
        <h2 class="panel-titulo">${t('settingsTitle')}</h2>
      </div>
      ${botonVolver()}
    </div>
    <p class="grupo">${t('groupAudio')}</p>
    <nav class="filas" aria-label="${t('groupAudio')}">
      ${filaHTML({ accion: 'toggleSound', idx: 0, nombre: t('settingSound'), detalle: 'M', derecha: sonido })}
      <div class="row paso-row" role="group" data-campo="volumen" aria-label="${t('settingVolume')}">
        <span class="row-idx">02</span>
        <span class="row-name">${t('settingVolume')}<small>${t('settingVolumeTag')}</small></span>
        <span class="paso">
          <button type="button" data-ajuste="volumen:-25" aria-label="− ${t('settingVolume')}">−</button>
          <b>${guardado.volumen} %</b>
          <button type="button" data-ajuste="volumen:25" aria-label="+ ${t('settingVolume')}">+</button>
        </span>
      </div>
    </nav>
    <p class="grupo">${t('groupImage')}</p>
    <nav class="filas" aria-label="${t('groupImage')}">
      ${filaHTML({ accion: 'toggleTrama', idx: 2, nombre: t('settingTrama'), detalle: t('settingTramaTag'), derecha: trama })}
      ${filaHTML({ accion: 'toggleModIntro', idx: 3, nombre: t('settingModifierAnimation'), detalle: t('settingModifierAnimationTag'), derecha: animacionMod })}
    </nav>
    <p class="grupo">${t('groupGame')}</p>
    <nav class="filas" aria-label="${t('groupGame')}">
      ${filaHTML({ accion: 'toggleDobleClick', idx: 4, nombre: t('settingDouble'), detalle: t('settingDoubleTag'), derecha: doble })}
    </nav>
    <p class="grupo">${t('groupData')}</p>
    <nav class="filas" aria-label="${t('groupData')}">
      ${filaHTML({ accion: 'resetProgress', idx: 5, nombre: t('resetProgress'), detalle: t('resetProgressTag'), derecha: '⌫', peligro: true })}
    </nav>
  </div>`);
  pantalla('settings');
  hudMenu(t('settings'));
  enfocarPrimero();
}

function ejecutar(nombre) {
  audio.unlock();
  if (!nombre) return;
  if (nombre.startsWith('play:')) {
    mostrarMenuDificultad(nombre.slice(5));
    return;
  }
  if (nombre.startsWith('startSelectedDifficulty:')) {
    empezarDesdeMenuDificultad(nombre.slice('startSelectedDifficulty:'.length));
    return;
  }
  if (nombre.startsWith('toggleMenuModifier:')) {
    alternarModificadorMenu(nombre.slice('toggleMenuModifier:'.length));
    return;
  }
  if (nombre.startsWith('togglePreviewModifier:')) {
    alternarModificadorPreview(nombre.slice('togglePreviewModifier:'.length));
    return;
  }
  if (nombre.startsWith('startModifier:')) {
    const id = nombre.slice('startModifier:'.length);
    const spec = MODIFICADORES.find((mod) => mod.id === id);
    if (!spec || !(guardado.best[spec.desbloqueo] > 0)) {
      audio.play('locked');
      return;
    }
    iniciarVistaPrevia(id, app.pantalla === 'difficultyMenu' ? 'difficultyMenu' : 'modes', app.dificultadSel);
    return;
  }
  if (nombre.startsWith('customPreset:')) {
    elegirPlantillaPersonalizada(nombre.slice('customPreset:'.length));
    return;
  }
  if (nombre.startsWith('playCampaign:')) {
    const i = Number(nombre.slice(13));
    if (!Number.isInteger(i) || i < 0 || i >= NIVELES.length) return;
    if (i >= guardado.campaign.unlocked) {
      audio.play('locked');
      return;
    }
    if (app.pantalla === 'campaign') {

      if (app.mapaSel === i) mostrarHistoria(i, true);
      else seleccionarNodoMapa(i);
      return;
    }
    mostrarHistoria(i, true);
    return;
  }
  switch (nombre) {
    case 'confirmRunPreview': confirmarVistaPrevia(); return;
    case 'cancelRunPreview': cancelarVistaPrevia(); return;
    case 'backCustomPreview': app.preRun = null; mostrarPersonalizada(); return;
    case 'play': mostrarDificultades(); return;
    case 'modifiers': mostrarDificultades(); return;
    case 'campaign': mostrarCampaña(); return;
    case 'lockedNode': audio.play('locked'); return;
    case 'mapDescend': {
      const i = app.mapaSel;
      if (Number.isInteger(i) && i >= 0 && i < guardado.campaign.unlocked && i < NIVELES.length) {
        mostrarHistoria(i, true);
      } else {
        audio.play('locked');
      }
      return;
    }
    case 'descend':
      if (app.historia !== null && app.historia !== undefined) empezarPartida('campaign', app.historia);
      return;
    case 'storyNext': {
      const escena = escenaNivel(app.historia, getLanguage());
      if (!escena || app.historiaDialogo >= escena.dialogo.length - 1) return;
      app.historiaDialogo += 1;
      audio.play('dialog');
      mostrarHistoria(app.historia);
      return;
    }
    case 'storySkip':
      if (app.historia !== null && app.historia !== undefined) empezarPartida('campaign', app.historia);
      return;
    case 'nextLevel':
      if (haySiguienteNivel()) mostrarHistoria(app.nivel + 1, true);
      return;
    case 'profile': mostrarPerfil(); return;
    case 'settings': mostrarAjustes(); return;
    case 'playCustom': mostrarPersonalizada(); return;
    case 'customStart': empezarPartida('custom'); return;
    case 'resume': reanudar(); return;
    case 'restart': reiniciarPartida(); return;
    case 'toMenu': {
      const epilogo = app.modo === 'campaign' && app.nivel === NIVELES.length - 1 && app.pantalla === 'won';
      if (epilogo) mostrarPortada();
      else if (app.modo === 'campaign') mostrarCampaña();
      else mostrarPortada();
      return;
    }
    case 'toggleSound':
      guardado.sound = !guardado.sound;
      aplicarSonido();
      guardar();
      mostrarAjustes();
      audio.play('ui');
      return;
    case 'toggleTrama':
      guardado.trama = !guardado.trama;
      document.documentElement.classList.toggle('trama', guardado.trama);
      guardar();
      mostrarAjustes();
      audio.play('ui');
      return;
    case 'toggleModIntro':
      guardado.animacionMod = !guardado.animacionMod;
      guardar();
      mostrarAjustes();
      audio.play('ui');
      return;
    case 'toggleDobleClick':
      guardado.dobleClick = !guardado.dobleClick;
      casillaArmada = null;
      if (app.juego) app.juego.casillaArmada = null;
      guardar();
      mostrarAjustes();
      audio.play('ui');
      return;
    case 'back': volverAtras(); return;
    case 'resetProgress':
      app.resetDesde = app.pantalla === 'settings' ? 'settings' : 'profile';
      mostrarConfirmacionBorrado();
      return;
    case 'confirmResetWipe': borrarTodo(); return;
    case 'cancelReset':
      if (app.resetDesde === 'settings') mostrarAjustes();
      else mostrarPerfil();
      return;
    default: return;
  }
}

function fijarScroll(paso) {
  el.overlay.scrollTop += paso * 72;
}

function ajustarPasoFocused(delta) {
  if (app.pantalla !== 'custom' && app.pantalla !== 'settings') return;
  const filas = filasDelOverlay();
  const nodo = filas[focoIndice];
  if (!nodo) return;
  if (nodo.matches && nodo.matches('[data-custom-mines]')) {
    const min = Number(nodo.min) || 1;
    const max = Number(nodo.max) || 1;
    const paso = Number(nodo.step) || 1;
    const valor = Math.max(min, Math.min(max, Number(nodo.value) + delta * paso));
    nodo.value = String(valor);
    actualizarDensidadPersonalizada(valor);
    return;
  }
  const campo = nodo.getAttribute('data-campo')
    || (nodo.closest && nodo.closest('[data-campo]')?.getAttribute('data-campo'));
  if (campo === 'volumen') pasoVolumen(delta * 25);
  else if (campo) pasoPersonalizado(campo, delta);
}

function volverAtras() {
  switch (app.pantalla) {
    case 'paused': reanudar(); return;
    case 'runPreview': cancelarVistaPrevia(); return;
    case 'modes': mostrarPortada(); return;
    case 'difficultyMenu': mostrarDificultades(); return;
    case 'modifiers': mostrarPortada(); return;
    case 'modifierIntro':
      app.modIntroToken += 1;
      app.modIntroTail = false;
      audio.pararMusica(0.2);
      mostrarDificultades();
      return;
    case 'custom': mostrarDificultades(); return;
    case 'campaign': mostrarPortada(); return;
    case 'story': mostrarCampaña(); return;
    case 'profile':
    case 'settings':
      mostrarPortada();
      return;
    case 'reset': mostrarPerfil(); return;
    case 'dead':
    case 'won':
      if (app.modo === 'campaign') mostrarCampaña();
      else mostrarPortada();
      return;
    default: return;
  }
}

function accion(nombre, repetido = false, datos) {
  if (app.pantalla === 'modifierIntro' && ['back', 'confirm', 'restart'].includes(nombre)) {
    saltarIntroMod();
    return;
  }
  if (nombre === 'mute') {
    guardado.sound = !guardado.sound;
    aplicarSonido();
    guardar();
    if (app.pantalla === 'settings') mostrarAjustes();
    return;
  }

  audio.unlock();

  if (nombre === 'scrollUp') { fijarScroll(-1); return; }
  if (nombre === 'scrollDown') { fijarScroll(1); return; }
  if (nombre === 'scrollTop') { el.overlay.scrollTop = 0; return; }
  if (nombre === 'scrollBottom') { el.overlay.scrollTop = el.overlay.scrollHeight; return; }
  if (nombre === 'padConectado') return;

  const j = app.juego;

  if (app.pantalla === 'playing') {
    if (!j) return;
    switch (nombre) {
      case 'up': j.moverCursor(0, -1); return;
      case 'down': j.moverCursor(0, 1); return;
      case 'left': j.moverCursor(-1, 0); return;
      case 'right': j.moverCursor(1, 0); return;
      case 'confirm':
        if (datos && datos.puntero) {
          if (app.flagMode) {
            casillaArmada = null;
            j.casillaArmada = null;
            j.alternarBanderaEn(datos.x, datos.y);
          } else if (guardado.dobleClick) {

            const ahora = Date.now();
            if (casillaArmada && casillaArmada.x === datos.x && casillaArmada.y === datos.y && ahora - casillaArmada.t <= RETARDO_DOBLE) {
              casillaArmada = null;
              j.casillaArmada = null;
              j.pulsar(datos.x, datos.y);
            } else {
              casillaArmada = { x: datos.x, y: datos.y, t: ahora };
              j.casillaArmada = { x: datos.x, y: datos.y };
            }
          } else {
            casillaArmada = null;
            j.casillaArmada = null;
            j.pulsar(datos.x, datos.y);
          }
        } else {
          j.confirmarCursor();
        }
        actualizarMarcador();
        return;
      case 'flag':
        if (datos && datos.puntero) {
          casillaArmada = null;
          j.casillaArmada = null;
          j.alternarBanderaEn(datos.x, datos.y);
        } else {
          j.alternarBanderaCursor();
        }
        actualizarMarcador();
        return;
      case 'chord':
        if (datos && datos.puntero) j.acordeEn(datos.x, datos.y);
        else j.acordeCursor();
        actualizarMarcador();
        return;
      case 'restart': reiniciarPartida(); return;
      case 'pause':
      case 'back': pausarJuego(); return;
      default: return;
    }
  }

  if (app.pantalla === 'campaign'
    && (nombre === 'up' || nombre === 'down' || nombre === 'left' || nombre === 'right')) {
    const delta = (nombre === 'up' || nombre === 'left') ? -1 : 1;
    const actual = Number.isInteger(app.mapaSel) ? app.mapaSel : 0;
    seleccionarNodoMapa((actual + delta + NIVELES.length) % NIVELES.length, false);
    const nodos = filasDelOverlay();
    if (nodos[focoIndice] && typeof nodos[focoIndice].scrollIntoView === 'function') {
      nodos[focoIndice].scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    return;
  }
  switch (nombre) {
    case 'up': moverFoco(-1); return;
    case 'down': moverFoco(1); return;
    case 'left': ajustarPasoFocused(-1); return;
    case 'right': ajustarPasoFocused(1); return;
    case 'confirm': activarFoco(); return;
    case 'restart':
      if (app.pantalla === 'won' && haySiguienteNivel()) {
        mostrarHistoria(app.nivel + 1, true);
        return;
      }

      if (app.pantalla === 'won' && app.modo === 'campaign' && app.nivel === NIVELES.length - 1) {
        mostrarPortada();
        return;
      }
      if (app.pantalla === 'dead' || app.pantalla === 'won') reiniciarPartida();
      return;
    case 'pause':
      if (app.pantalla === 'paused') reanudar();
      return;
    case 'back': volverAtras(); return;
    default: return;
  }
}

function animarCifra(nodo, total, formato = (v) => String(Math.round(v))) {
  if (!nodo) return;
  const objetivo = Math.max(0, Math.round(total || 0));
  const inicio = performance.now();
  const duracion = 520;
  const paso = (ahora) => {
    const t = Math.min(1, (ahora - inicio) / duracion);
    const suave = 1 - Math.pow(1 - t, 3);
    nodo.textContent = formato(objetivo * suave);
    if (t < 1 && nodo.isConnected) requestAnimationFrame(paso);
  };
  nodo.textContent = formato(0);
  requestAnimationFrame(paso);
  setTimeout(() => {
    if (nodo.isConnected) nodo.textContent = formato(objetivo);
  }, duracion + 80);
}

function coincideRuta(segmento, clave) {
  return (ALIAS_RUTA[clave] || []).includes(segmento);
}

function rutaActual() {
  let camino = location.pathname;
  try {
    camino = decodeURIComponent(camino);
  } catch (error) {

  }
  camino = camino.replace(/\/+$/, '');
  if (camino === '/' || camino === '') return [];
  if (camino.startsWith('/minesweeper/')) camino = camino.slice('/minesweeper'.length);
  else if (camino.startsWith('/')) camino = camino.slice(1);
  return camino.split('/').filter(Boolean).map((parte) => parte.toLowerCase());
}

function pantallaDeRuta() {
  const partes = rutaActual();
  const [primera, segunda] = partes;
  if (!primera) return { tipo: 'home' };
  if (coincideRuta(primera, 'play')) {
    const dificultad = DIFICULTADES.find((item) => item.id === segunda);
    if (dificultad) return { tipo: 'difficulty-menu', modo: dificultad.id };
    if (segunda === MOD_HARD || segunda === 'void') return { tipo: 'difficulty-menu', modo: MOD_HARD };
    return { tipo: 'play' };
  }
  if (coincideRuta(primera, 'custom')) return { tipo: 'custom' };
  if (coincideRuta(primera, 'modifiers')) {
    if (!segunda) return { tipo: 'modifiers' };
    if (coincideRuta(segunda, 'modifierHard')) return { tipo: 'modifier-hard' };
    const modifier = MODIFICADORES.find((item) => segunda === item.id.replace('modifier-', ''));
    return modifier ? { tipo: 'modifier-mode', modo: modifier.id } : { tipo: 'modifiers' };
  }
  if (coincideRuta(primera, 'campaign')) {
    const nivel = /^(?:nivel|level)-?(\d{1,2})$/.exec(segunda || '');
    return nivel
      ? { tipo: 'campaign-level', nivel: Number(nivel[1]) - 1 }
      : { tipo: 'campaign' };
  }
  if (coincideRuta(primera, 'settings')) return { tipo: 'settings' };
  if (coincideRuta(primera, 'profile')) return { tipo: 'profile' };
  if (primera === 'void') return { tipo: 'difficulty-menu', modo: MOD_HARD };
  for (const modo of ['beginner', 'intermediate', 'expert', 'master', 'nightmare']) {
    if (coincideRuta(primera, modo)) return { tipo: 'game', modo };
  }
  return { tipo: 'home' };
}

function rutaDeEstado() {
  const slug = (nombre) => `${BASE_PATH}${routeSlug(nombre)}`;
  if (app.pantalla === 'home') return BASE_PATH;
  if (app.pantalla === 'runPreview' && app.preRun) {
    if (esModoModificador(app.preRun.modo)) {
      const modifierSlug = app.preRun.modo === MOD_HARD ? routeSlug('modifierHard') : app.preRun.modo.replace('modifier-', '');
      return `${slug('modifiers')}/${modifierSlug}`;
    }
    if (app.preRun.modo === 'custom') return slug('play');
    return `${slug('play')}/${app.preRun.modo}`;
  }
  if (app.pantalla === 'modes') return slug('play');
  if (app.pantalla === 'difficultyMenu') return `${slug('play')}/${app.dificultadSel}`;
  if (app.pantalla === 'modifiers') return slug('modifiers');
  if (app.pantalla === 'custom') return slug('custom');
  if (app.pantalla === 'campaign') return slug('campaign');
  if (app.pantalla === 'story' && app.historia !== null) {
    return `${slug('campaign')}/nivel-${dosDigitos(app.historia + 1)}`;
  }
  if (app.pantalla === 'settings') return slug('settings');
  if (app.pantalla === 'profile') return slug('profile');
  if (esModoModificador(app.modo)) {
    const modifierSlug = app.modo === MOD_HARD ? routeSlug('modifierHard') : app.modo.replace('modifier-', '');
    return `${slug('modifiers')}/${modifierSlug}`;
  }
  if (app.modo === 'campaign' && app.nivel !== null) {
    return `${slug('campaign')}/nivel-${dosDigitos(app.nivel + 1)}`;
  }
  if (app.modo === 'custom') return slug('custom');
  return slug(app.modo);
}

function sincronizarRuta(reemplazar = false) {
  if (location.protocol === 'file:') return;
  if (typeof history === 'undefined' || history == null) return;
  const destino = `${rutaDeEstado()}${location.hash}`;
  const actual = `${location.pathname}${location.search}${location.hash}`;
  if (actual === destino) return;
  const metodo = reemplazar ? 'replaceState' : 'pushState';
  history[metodo]({ minesweeper: true }, '', destino);
}

function mostrarRuta(ruta) {
  if (ruta.tipo === 'play') { mostrarDificultades(); return; }
  if (ruta.tipo === 'difficulty-menu') { mostrarMenuDificultad(ruta.modo); return; }
  if (ruta.tipo === 'game-preview') { iniciarVistaPrevia(ruta.modo); return; }
  if (ruta.tipo === 'modifiers') { mostrarDificultades(); return; }
  if (ruta.tipo === 'modifier-hard') { abrirHardMod(); return; }
  if (ruta.tipo === 'modifier-mode') {
    const spec = MODIFICADORES.find((item) => item.id === ruta.modo);
    if (!spec || !(guardado.best[spec.desbloqueo] > 0)) { mostrarDificultades(); return; }
    if (ruta.modo === MOD_HARD) abrirHardMod();
    else iniciarVistaPrevia(ruta.modo);
    return;
  }
  if (ruta.tipo === 'custom') { mostrarPersonalizada(); return; }
  if (ruta.tipo === 'campaign') { mostrarCampaña(); return; }
  if (ruta.tipo === 'settings') { mostrarAjustes(); return; }
  if (ruta.tipo === 'profile') { mostrarPerfil(); return; }
  if (ruta.tipo === 'game') { iniciarVistaPrevia(ruta.modo); return; }
  if (ruta.tipo === 'campaign-level') {
    const i = ruta.nivel;
    if (Number.isInteger(i) && i >= 0 && i < NIVELES.length) {
      if (i < guardado.campaign.unlocked) { mostrarHistoria(i, true); return; }
      mostrarCampaña();
      return;
    }
    mostrarPortada();
    return;
  }
  mostrarPortada();
}

function restaurarRuta() {
  RUTAS.restaurando = true;
  mostrarRuta(pantallaDeRuta());
  RUTAS.restaurando = false;
  RUTAS.listas = true;
  sincronizarRuta(true);
}

window.addEventListener('popstate', () => {
  RUTAS.restaurando = true;
  mostrarRuta(pantallaDeRuta());
  RUTAS.restaurando = false;
  sincronizarRuta(true);
});

let ultimoT = 0;

function renderJuego() {
  if (!el.lienzoCtx) el.lienzoCtx = el.canvas.getContext('2d');
  app.juego.draw(el.lienzoCtx, vista);
}

function bucle(t) {
  requestAnimationFrame(bucle);
  if (!ultimoT) ultimoT = t;
  const dt = Math.min(100, Math.max(0, t - ultimoT));
  ultimoT = t;
  pasoBarrido(dt);
  pasoRuido(dt);
  const j = app.juego;
  if (j) {
    if (casillaArmada && Date.now() - casillaArmada.t > RETARDO_DOBLE) {
      casillaArmada = null;
      j.casillaArmada = null;
    }
    j.update(dt);
    renderJuego();
    actualizarMarcador();
  }
  if (app.pantalla === 'modifierIntro') renderIntroMod();
  if (app.modIntroTail && app.modo === MOD_HARD && app.pantalla === 'playing'
    && tiempoIntroMod() >= app.modIntroDuration) {
    app.modIntroTail = false;
    audio.musica('hardMod', 0, 1.1);
  }
  renderFondoHard();
  if (app.pantalla === 'home' || app.pantalla === 'modes' || app.pantalla === 'difficultyMenu') {
    const demo = app.demo;
    if (demo && document.getElementById('demo')) {
      demo.update(dt);
      app.demoAcum += dt;
      if (app.demoAcum >= 240) {
        app.demoAcum = 0;
        demoJugarUnPaso(demo);
      }
      renderDemo();
    }
  }
}

function aplicarSonido() {
  audio.enabled = guardado.sound;
  audio.set(guardado.sound);
  gestionarMusicaPantalla(app.pantalla);
}

function aplicarIdiomaBase() {
  const idioma = getLanguage();
  document.documentElement.lang = idioma;
  document.title = t('documentTitle');
  const meta = document.querySelector('#meta-description');
  if (meta) meta.setAttribute('content', t('description'));
  document.querySelectorAll('[data-i18n]').forEach((nodo) => {
    nodo.textContent = t(nodo.getAttribute('data-i18n'));
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((nodo) => {
    nodo.setAttribute('aria-label', t(nodo.getAttribute('data-i18n-aria')));
  });
}

const REPINTAR = {
  home: mostrarPortada,
  campaign: mostrarCampaña,
  modifiers: mostrarDificultades,
  modifierIntro: () => mostrarIntroMod(false),
  story: () => mostrarHistoria(app.historia === null ? 0 : app.historia),
  modes: mostrarDificultades,
  runPreview: pintarVistaPrevia,
  custom: () => mostrarPersonalizada(),
  profile: mostrarPerfil,
  settings: mostrarAjustes,
  reset: mostrarConfirmacionBorrado,
  paused: pausarJuego,
  dead: mostrarFinPerdida,
  won: mostrarFinGanada,
  playing: () => actualizarPista(),
};

function cambiarIdioma() {
  setLanguage(el.langSwitch.value);
  aplicarIdiomaBase();
  const repintar = REPINTAR[app.pantalla];
  if (repintar) repintar();
  actualizarMarcador();
}

function arrancar() {
  if (!comprobarPiezas()) return;

  document.documentElement.classList.toggle('trama', guardado.trama);
  aplicarSonido();
  audio.setVolumen(guardado.volumen);
  aplicarIdiomaBase();

  el.langSwitch.value = getLanguage();
  el.langSwitch.addEventListener('change', cambiarIdioma);

  registrarConversorPunto(conversorDePuntos);
  attachInput({ stage: el.stage, actions: (nombre, repetido, datos) => accion(nombre, repetido, datos) });

  el.overlay.addEventListener('pointerover', (evento) => {
    const tarjeta = evento.target && evento.target.closest ? evento.target.closest('.dificultad-card[data-accion^="play:"]') : null;
    if (tarjeta && app.pantalla === 'difficultyMenu') seleccionarDemoDificultad(tarjeta.getAttribute('data-accion').slice(5));
  });

  el.overlay.addEventListener('focusin', (evento) => {
    const tarjeta = evento.target && evento.target.closest ? evento.target.closest('.dificultad-card[data-accion^="play:"]') : null;
    if (tarjeta && app.pantalla === 'difficultyMenu') seleccionarDemoDificultad(tarjeta.getAttribute('data-accion').slice(5));
  });

  el.overlay.addEventListener('input', (evento) => {
    const campoMinas = evento.target && evento.target.closest ? evento.target.closest('[data-custom-mines]') : null;
    if (campoMinas) actualizarDensidadPersonalizada(campoMinas.value);
  });

  el.overlay.addEventListener('click', (evento) => {
    if (app.pantalla === 'modifierIntro') {
      saltarIntroMod();
      return;
    }
    const ajuste = evento.target && evento.target.closest ? evento.target.closest('[data-ajuste]') : null;
    if (ajuste) {
      const [campo, delta] = ajuste.getAttribute('data-ajuste').split(':');
      if (campo === 'volumen') pasoVolumen(Number(delta));
      return;
    }
    const paso = evento.target && evento.target.closest ? evento.target.closest('[data-paso]') : null;
    if (paso) {
      const [campo, delta] = paso.getAttribute('data-paso').split(':');
      pasoPersonalizado(campo, Number(delta));
      return;
    }
    const boton = evento.target && evento.target.closest ? evento.target.closest('[data-accion]') : null;
    if (boton) ejecutar(boton.getAttribute('data-accion'));
  });

  el.canvas.addEventListener('pointermove', (evento) => {
    const j = app.juego;
    if (!j) return;
    j.cursorVisible = false;
    j.hover = conversorDePuntos(evento.clientX, evento.clientY);
    if (app.pantalla === 'dead' && evento.pointerType !== 'touch') pintarLupa(evento);
    else ocultarLupa();
  });
  el.canvas.addEventListener('pointerleave', () => {
    const j = app.juego;
    if (j) j.hover = null;
    ocultarLupa();
  });

  el.flagToggle.addEventListener('click', () => {
    app.flagMode = !app.flagMode;
    el.flagToggle.classList.toggle('activo', app.flagMode);
    el.flagToggle.setAttribute('aria-pressed', String(app.flagMode));
    audio.play('ui');
  });

  if (esTactil() && el.avisoFoco) {
    el.avisoFoco.hidden = false;
    el.stage.addEventListener('pointerdown', () => {
      el.avisoFoco.hidden = true;
    }, { once: true });
  }

  const alRedimensionar = () => {
    actualizarAlineacionOverlay();
    ajustarLienzo();
    ajustarBarrido();
    if (ruidoFx.activo) ajustarRuido();
  };
  if (window.ResizeObserver) {
    try {
      new ResizeObserver(alRedimensionar).observe(el.stage);
    } catch (err) {
      window.addEventListener('resize', alRedimensionar);
    }
  } else {
    window.addEventListener('resize', alRedimensionar);
  }
  window.addEventListener('orientationchange', () => setTimeout(ajustarLienzo, 140));

  ajustarBarrido();
  restaurarRuta();
  requestAnimationFrame(bucle);
  if (typeof window.__minesweeperArrancado === 'function') window.__minesweeperArrancado();
}

try {
  arrancar();
} catch (err) {
  avisar('error al arrancar: ' + (err && err.message ? err.message : err));
  throw err;
}

if (location.hash === '#debug') {
  window.__minesweeper = {
    app,
    guardado,
    accion,
    ejecutar,
    empezarPartida,
    elegirPlantillaPersonalizada,
    actualizarDensidadPersonalizada,
    seleccionarDemoDificultad,
    demoJugarUnPaso,
    actualizarAlineacionOverlay,
    mostrarPortada,
    mostrarDificultades,
    mostrarCampaña,
    mostrarFinGanada,
    mostrarFinPerdida,
  };
}
})(modulos['main']);
})();
