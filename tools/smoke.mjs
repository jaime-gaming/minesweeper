import fs from 'node:fs';

let opsCanvas = 0;
function ctxValido(args, prop) {
  for (const a of args) {
    if (typeof a === 'number' && !Number.isFinite(a)) {
      throw new Error(`argumento no finito en ${String(prop)}`);
    }
  }
}
const ctxStub = new Proxy({}, {
  get(target, prop) {
    if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
      return () => ({ addColorStop() {} });
    }
    if (prop === 'measureText') return () => ({ width: 10 });
    return (...args) => {
      ctxValido(args, prop);
      opsCanvas += 1;
    };
  },
  set(target, prop, value) {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new Error(`valor no finito asignado a ${String(prop)}`);
    }
    return true;
  },
});

function crearElemento(id) {
  const clases = new Set();
  return {
    id,
    hidden: false,
    disabled: false,
    textContent: '',
    innerHTML: '',
    value: '',
    dataset: {},
    style: {},
    width: 0,
    height: 0,
    clientWidth: 800,
    clientHeight: 600,
    offsetHeight: 0,
    scrollTop: 0,
    scrollHeight: 200,
    classList: {
      add: (...cs) => cs.forEach((c) => clases.add(c)),
      remove: (...cs) => cs.forEach((c) => clases.delete(c)),
      toggle: (c, force) => {
        const want = force === undefined ? !clases.has(c) : !!force;
        if (want) clases.add(c); else clases.delete(c);
        return want;
      },
      contains: (c) => clases.has(c),
    },
    setAttribute() {},
    getAttribute() { return null; },
    addEventListener() {},
    removeEventListener() {},
    scrollIntoView() {},
    click() {},
    closest() { return null; },
    getBoundingClientRect: () => ({ width: 800, height: 600, left: 0, top: 0, right: 800, bottom: 600 }),
    getContext: () => ctxStub,
    querySelector: () => crearElemento('anonimo'),
    querySelectorAll: () => [],
  };
}

const elementos = new Map();
function el(selector) {
  if (!elementos.has(selector)) elementos.set(selector, crearElemento(selector));
  return elementos.get(selector);
}

const canvasGlobal = el('#board');

const aleatorios = new Map();
const documentStub = {
  querySelector: el,
  querySelectorAll: () => [],
  getElementById: (id) => {
    if (!aleatorios.has(id)) aleatorios.set(id, crearElemento('#' + id));
    return aleatorios.get(id);
  },
  createElement: () => crearElemento('creado'),
  documentElement: {
    lang: 'es',
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {} },
    setAttribute() {},
  },
  body: { dataset: {} },
  title: '',
  activeElement: null,
};

const listeners = new Map();
const windowStub = {
  innerWidth: 1280,
  innerHeight: 800,
  devicePixelRatio: 1,
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  addEventListener(tipo, fn) {
    if (!listeners.has(tipo)) listeners.set(tipo, []);
    listeners.get(tipo).push(fn);
  },
  removeEventListener() {},
  focus() {},
  AudioContext: undefined,
  ResizeObserver: undefined,
  setTimeout,
  clearTimeout,
};
windowStub.window = windowStub;

const rafQueue = [];
const localStorageData = new Map();
const localStorageStub = {
  getItem: (k) => (localStorageData.has(k) ? localStorageData.get(k) : null),
  setItem: (k, v) => localStorageData.set(k, String(v)),
  removeItem: (k) => localStorageData.delete(k),
};

const sessionStorageData = new Map();
const sessionStorageStub = {
  getItem: (k) => (sessionStorageData.has(k) ? sessionStorageData.get(k) : null),
  setItem: (k, v) => sessionStorageData.set(k, String(v)),
  removeItem: (k) => sessionStorageData.delete(k),
};

const locationStub = { protocol: 'http:', hash: '#debug', pathname: '/', search: '' };
const historyStub = {
  state: null,
  last: null,
  apply(url) {
    const u = new URL(url, 'http://internal.test');
    locationStub.pathname = u.pathname;
    locationStub.search = u.search;
    locationStub.hash = u.hash;
    historyStub.last = url;
  },
  pushState(state, _t, url) { this.state = state; this.apply(url); },
  replaceState(state, _t, url) { this.state = state; this.apply(url); },
};

const globals = {
  window: windowStub,
  document: documentStub,
  navigator: {},
  location: locationStub,
  history: historyStub,
  localStorage: localStorageStub,
  sessionStorage: sessionStorageStub,
  URLSearchParams,
  requestAnimationFrame: (cb) => { rafQueue.push(cb); return rafQueue.length; },
  performance: { now: () => simTime },
  matchMedia: windowStub.matchMedia,
  devicePixelRatio: 1,
  innerWidth: 1280,
  innerHeight: 800,
  setTimeout,
  clearTimeout,
  console,
};

let simTime = 0;
const bundle = fs.readFileSync(new URL('../minesweeper.js', import.meta.url), 'utf8');
const vm = await import('node:vm');
const context = vm.createContext({ ...globals, globalThis: globals });

function frames(n, paso = 16.7) {
  for (let i = 0; i < n; i += 1) {
    simTime += paso;
    const cola = rafQueue.splice(0, rafQueue.length);
    for (const cb of cola) cb(simTime);
  }
}
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

const HUB = 'https://classic.jaime-gaming.com/?from=minesweeper';

function arrancarDeNuevo(ruta) {
  rafQueue.length = 0;
  const u = new URL(ruta, 'http://internal.test');
  locationStub.pathname = u.pathname;
  locationStub.search = u.search;
  locationStub.hash = '#debug';
  const otro = vm.createContext({ ...globals, globalThis: globals });
  vm.runInContext(bundle, otro, { filename: 'minesweeper.js' });
  frames(5);
  return otro.window.__minesweeper;
}

try {
  vm.runInContext(bundle, context, { filename: 'minesweeper.js' });
  console.log('arranque: ok');
  frames(30);

  const api = context.window.__minesweeper;
  if (!api) throw new Error('no existe window.__minesweeper (¿hash #debug?)');
  const overlay = documentStub.querySelector('#overlay');
  overlay.scrollHeight = 800;
  api.actualizarAlineacionOverlay();
  if (!overlay.classList.contains('scrollable')) throw new Error('una página con scroll debe alinearse arriba');
  overlay.scrollHeight = overlay.clientHeight;
  api.actualizarAlineacionOverlay();
  if (overlay.classList.contains('scrollable')) throw new Error('una página sin scroll debe conservar el centrado');

  console.log('pantalla inicial:', api.app.pantalla);
  if (api.app.pantalla !== 'home') throw new Error('no arranca en home');
  if (documentStub.querySelector('#overlay').innerHTML.includes('hub-volver')) {
    throw new Error('la portada ofrece volver al hub sin venir de él');
  }

  api.ejecutar('playCustom');
  const customHTML = documentStub.querySelector('#overlay').innerHTML;
  if (api.app.pantalla !== 'custom' || !customHTML.includes('data-custom-mines') || !customHTML.includes('custom-mini-board')) throw new Error('el editor personalizado necesita control de densidad y vista del campo');
  if (!customHTML.includes('compacto') || !customHTML.includes('equilibrado') || !customHTML.includes('panorámico')) throw new Error('faltan plantillas rápidas del editor personalizado');
  api.guardado.custom = { filas: 5, columnas: 30, minas: 1 };
  api.ejecutar('playCustom');
  const customLimites = documentStub.querySelector('#overlay').innerHTML;
  for (const paso of ['filas:-1', 'columnas:1', 'minas:-1']) {
    if (!new RegExp(`data-paso="${paso}"[^>]*disabled`).test(customLimites)) throw new Error(`el editor debe bloquear con candado ${paso}`);
  }
  api.guardado.custom = { filas: 24, columnas: 30, minas: 612 };
  api.ejecutar('playCustom');
  const customTope = documentStub.querySelector('#overlay').innerHTML;
  if (!/data-paso="filas:1"[^>]*disabled/.test(customTope) || !/data-paso="columnas:1"[^>]*disabled/.test(customTope) || !/data-paso="minas:1"[^>]*disabled/.test(customTope)) throw new Error('los topes personalizados deben mostrar controles bloqueados');
  if ((customTope.match(/class="custom-lock"/g) || []).length < 3) throw new Error('faltan iconos visibles de bloqueo en los límites');
  api.guardado.custom = { filas: 9, columnas: 16, minas: 40 };
  api.ejecutar('playCustom');
  api.ejecutar('customPreset:wide');
  if (api.guardado.custom.filas !== 16 || api.guardado.custom.columnas !== 30 || api.guardado.custom.minas !== 99) throw new Error('la plantilla panorámica no prepara su tablero');
  api.actualizarDensidadPersonalizada(150);
  if (api.guardado.custom.minas !== 150) throw new Error('el control de densidad no actualiza la configuración');
  api.elegirPlantillaPersonalizada('wide');
  if (api.guardado.custom.minas !== 99) throw new Error('la plantilla rápida no restaura su densidad propia');
  api.ejecutar('customStart');
  if (api.app.pantalla !== 'playing') throw new Error('empezar una partida personalizada no debe abrir una segunda pantalla');
  if (api.app.modo !== 'custom' || api.app.juego.filas !== 16 || api.app.juego.columnas !== 30 || api.app.juego.cfg.minas !== 99) throw new Error('la plantilla personalizada no llega al juego');
  api.ejecutar('toMenu');
  frames(2);

  api.ejecutar('play:intermediate');
  const menuIntermedio = documentStub.querySelector('#overlay').innerHTML;
  if (api.app.pantalla !== 'difficultyMenu' || !menuIntermedio.includes('id="demo"') || !menuIntermedio.includes('modificador-grid')) throw new Error('cada dificultad debe tener su menú, preview vivo y modificadores');
  api.ejecutar('startSelectedDifficulty:intermediate');
  if (api.app.pantalla !== 'playing') throw new Error('el botón Empezar debe iniciar la partida sin una pantalla intermedia');
  frames(5);
  console.log('pantalla tras jugar:', api.app.pantalla);
  if (api.app.pantalla !== 'playing') throw new Error('no entró en la partida');
  const juego = api.app.juego;
  console.log('tablero:', juego.columnas, 'x', juego.filas, 'minas:', juego.cfg.minas);

  let clicks = 0;
  outer: for (let y = 0; y < juego.filas; y += 1) {
    for (let x = 0; x < juego.columnas; x += 1) {
      if (juego.terminada) break outer;
      api.accion('confirm', false, { x, y, puntero: true });
      clicks += 1;
    }
  }
  frames(10);
  console.log('terminada como:', juego.estado, 'tras', clicks, 'clics');
  if (!juego.terminada) throw new Error('la partida no terminó destapando todo');

  if (juego.estado === 'perdido') {
    await dormir(500);
    frames(5);
    if (api.app.pantalla !== 'playing') throw new Error('el informe de muerte no dejó ver el tablero');
    await dormir(1600);
  } else {
    await dormir(1100);
  }
  frames(10);
  console.log('pantalla final:', api.app.pantalla);
  if (api.app.pantalla !== 'dead' && api.app.pantalla !== 'won') {
    throw new Error('el panel final no se abrió');
  }
  if (api.app.pantalla === 'won') {
    api.accion('restart');
    frames(5);
    const jm = api.app.juego;
    api.accion('confirm', false, { x: 4, y: 4, puntero: true });
    frames(2);
    let mina = -1;
    for (let i = 0; i < jm.tablero.total && mina < 0; i += 1) {
      const c = jm.tablero.celdas[i];
      if (c.mina && !c.revelada) mina = i;
    }
    if (mina < 0) throw new Error('no hay mina que pisar');
    api.accion('confirm', false, { x: mina % jm.columnas, y: Math.floor(mina / jm.columnas), puntero: true });
    frames(2);
    if (jm.estado !== 'perdido') throw new Error('la mina forzada no estalló');
    if (api.app.pantalla !== 'playing') throw new Error('el informe de muerte se abrió demasiado pronto');
    await dormir(1900);
    frames(10);
    if (api.app.pantalla !== 'dead') throw new Error('el informe de muerte forzada no se abrió');
  }
  const finado = api.app.juego;
  const todas = finado.tablero.celdas.every((c) => c.revelada);
  console.log('tablero completo revelado tras la muerte:', todas);
  if (!todas) throw new Error('el tablero no se reveló por completo al morir');
  const panel = documentStub.querySelector('#overlay').innerHTML;
  const datos = (panel.match(/fin-dato/g) || []).length;
  console.log('informe de baja: casillas de datos =', datos);
  if (datos < 3) throw new Error('el informe de baja no muestra las tres estadísticas');
  if (!panel.includes('fin-stats')) throw new Error('faltan las estadísticas de la pantalla de muerte');
  const appEl = documentStub.querySelector('#app');
  const ruidoEl = documentStub.querySelector('#ruido');
  const lutoEl = documentStub.querySelector('#luto');
  if (!appEl.classList.contains('tv-muerte')) throw new Error('el efecto de televisor no acompaña a la pantalla de muerte');
  if (ruidoEl.hidden) throw new Error('la nieve no cubre la pantalla de muerte');
  if (!lutoEl.classList.contains('activo')) throw new Error('el luto no cubrió el tablero al morir');
  if (lutoEl.classList.contains('revelado')) throw new Error('el tablero se reveló antes de las letras boom');
  console.log('pantalla de muerte: informe y efecto de televisor ok');

  await dormir(800);
  frames(5);
  if (!lutoEl.classList.contains('revelado')) throw new Error('el tablero no apareció con las letras boom');
  console.log('el tablero aparece con las letras boom ok');

  api.accion('restart');
  frames(5);
  if (documentStub.querySelector('#app').classList.contains('tv-muerte')) {
    throw new Error('el efecto de televisor se quedó tras reiniciar');
  }
  if (!documentStub.querySelector('#ruido').hidden) throw new Error('la nieve no se apagó al reiniciar');
  if (lutoEl.classList.contains('activo')) throw new Error('el luto no se levantó al reiniciar');
  console.log('efecto de televisor solo en la muerte ok');
  const j2 = api.app.juego;

  api.accion('confirm', false, { x: 0, y: 0, puntero: true });
  let guardia = 5000;
  while (!j2.terminada && guardia > 0) {
    guardia -= 1;
    let avanzo = false;
    for (let y = 0; y < j2.filas && !j2.terminada; y += 1) {
      for (let x = 0; x < j2.columnas && !j2.terminada; x += 1) {
        const i = j2.indice(x, y);
        const celda = j2.tablero.celdas[i];
        if (!celda.revelada && !celda.bandera && !celda.mina) {
          api.accion('confirm', false, { x, y, puntero: true });
          frames(1);
          avanzo = true;
        }
      }
    }
    if (!avanzo) break;
  }
  frames(10);
  console.log('segunda partida:', j2.estado);
  if (j2.estado !== 'ganado') throw new Error('no se pudo forzar la victoria');

  await dormir(1000);
  frames(10);
  console.log('pantalla final:', api.app.pantalla);
  if (api.app.pantalla !== 'won') throw new Error('el panel de victoria no se abrió');
  if (documentStub.querySelector('#app').classList.contains('tv-muerte')) {
    throw new Error('el efecto de televisor se coló en la victoria');
  }
  if (documentStub.querySelector('#luto').classList.contains('activo')) {
    throw new Error('el luto se coló en la victoria');
  }
  console.log('victoria sin efecto de televisor ok');

  const best = JSON.parse(localStorageStub.getItem('minesweeper.v1')).best.intermediate;
  console.log('récord intermedia guardado (ms):', best);
  if (!(best > 0)) throw new Error('el récord no se guardó');

  api.ejecutar('toMenu');
  frames(5);
  const pista = elementos.get('#hint')?.textContent;
  console.log('pista home (es):', pista);

  console.log('demo activa en la portada:', !!api.app.demo);
  if (!api.app.demo) throw new Error('la demo no arrancó en la portada');
  listeners.get('keydown');
  api.ejecutar('playCampaign:0');
  frames(5);
  console.log('pantalla tras tocar el nivel 1:', api.app.pantalla);
  if (api.app.pantalla !== 'story') throw new Error('no se abrió la historia');
  console.log('ruta de la historia:', historyStub.last);
  if (!String(historyStub.last).includes('nivel-01')) throw new Error('la ruta no refleja el nivel');
  let historiaHTML = documentStub.querySelector('#overlay').innerHTML;
  if (!historiaHTML.includes('historia-ilustracion') || !historiaHTML.includes('historia-voz')) throw new Error('la escena no trae viñeta y diálogo');
  if (!historiaHTML.includes('¿Y si no voy?')) throw new Error('no se pintó el primer diálogo');
  api.ejecutar('storyNext');
  frames(3);
  historiaHTML = documentStub.querySelector('#overlay').innerHTML;
  if (api.app.historiaDialogo !== 1 || !historiaHTML.includes('Entonces vendrá otra carta')) throw new Error('no avanzó el diálogo de la escena');
  console.log('escena campaña: ilustración, diálogo y avance ok');
  api.ejecutar('descend');
  frames(5);
  if (api.app.pantalla !== 'playing') throw new Error('descend no bajó al tablero');
  const cam = api.app.juego;
  console.log('nivel 1:', cam.columnas, 'x', cam.filas, 'minas:', cam.cfg.minas);

  cam.tablero.celdas.forEach((c, i) => { c.demoSegura = !c.mina; });
  const objetivo = { x: -1, y: -1 };

  api.accion('confirm', false, { x: 0, y: 0, puntero: true });
  let guardiaCam = 5000;
  while (!cam.terminada && guardiaCam > 0) {
    guardiaCam -= 1;
    let avanzo = false;
    for (let y = 0; y < cam.filas && !cam.terminada; y += 1) {
      for (let x = 0; x < cam.columnas && !cam.terminada; x += 1) {
        const i = cam.indice(x, y);
        const c = cam.tablero.celdas[i];
        if (!c.revelada && !c.bandera && !c.mina) {
          api.accion('confirm', false, { x, y, puntero: true });
          frames(1);
          avanzo = true;
        }
      }
    }
    if (!avanzo) break;
  }
  frames(10);
  console.log('campaña nivel 1:', cam.estado);
  if (cam.estado !== 'ganado') throw new Error('no se pudo ganar el nivel 1');
  await dormir(1000);
  frames(10);
  const save = JSON.parse(localStorageStub.getItem('minesweeper.v1'));
  console.log('campaña en guardado: unlocked =', save.campaign.unlocked, 'best[0] =', save.campaign.best[0]);
  if (save.campaign.unlocked !== 2) throw new Error('el nivel 2 no se desbloqueó');
  if (!(save.campaign.best[0] > 0)) throw new Error('el mejor tiempo no se guardó');

  api.accion('restart');
  frames(5);
  if (api.app.pantalla !== 'story') throw new Error('el siguiente capítulo no abrió la historia');
  if (api.app.historia !== 1) throw new Error('la historia no es la del nivel 2');
  console.log('siguiente capítulo: historia del nivel 2 ok');
  api.accion('back');
  frames(3);
  if (api.app.pantalla !== 'campaign') throw new Error('Esc no devolvió al mapa');
  console.log('mapa de la treinta ok');
  const mapa = documentStub.querySelector('#overlay').innerHTML;
  if (mapa.includes('✕')) throw new Error('las filas bloqueadas aún llevan ✕');
  if (!mapa.includes('acento')) throw new Error('la fila de tu posición no lleva marca de acento');
  if (!mapa.includes('→')) throw new Error('la fila de tu posición no lleva la flecha');
  console.log('mapa: posición marcada, bloqueadas en dash ok');

  api.empezarPartida('campaign', 29);
  frames(3);
  const corazon = api.app.juego;
  api.accion('confirm', false, { x: 0, y: 0, puntero: true });
  let guardiaCorazon = 6000;
  while (!corazon.terminada && guardiaCorazon > 0) {
    guardiaCorazon -= 1;
    let avanzo = false;
    for (let y = 0; y < corazon.filas && !corazon.terminada; y += 1) {
      for (let x = 0; x < corazon.columnas && !corazon.terminada; x += 1) {
        const i = corazon.indice(x, y);
        const c = corazon.tablero.celdas[i];
        if (!c.revelada && !c.bandera && !c.mina) {
          api.accion('confirm', false, { x, y, puntero: true });
          frames(1);
          avanzo = true;
        }
      }
    }
    if (!avanzo) break;
  }
  frames(10);
  console.log('nivel final:', corazon.estado);
  if (corazon.estado !== 'ganado') throw new Error('no se pudo cerrar el corazón');
  await dormir(1000);
  frames(10);
  if (api.app.pantalla !== 'won') throw new Error('el epílogo no se abrió');
  console.log('epílogo abierto en la pantalla final ok');
  api.accion('restart');
  frames(5);
  if (api.app.pantalla !== 'home') throw new Error('↵ en el epílogo no devolvió a la portada');
  console.log('epílogo cierra y devuelve a la portada ok');

  api.empezarPartida('campaign', 1);
  frames(3);
  api.accion('pause');
  frames(2);
  api.accion('back');
  frames(2);

  locationStub.pathname = '/';
  listeners.get('popstate').forEach((fn) => fn());
  frames(5);
  console.log('tras popstate a /:', api.app.pantalla);
  if (api.app.pantalla !== 'home') throw new Error('popstate no devolvió a la portada');

  api.ejecutar('campaign');
  frames(5);
  console.log('pantalla campaña:', api.app.pantalla);
  if (api.app.pantalla !== 'campaign') throw new Error('la pantalla de campaña no se abrió');
  const mapaHTML = documentStub.querySelector('#overlay').innerHTML;
  if (!mapaHTML.includes('mapa-nodo')) throw new Error('el mapa no pinta posiciones');
  if ((mapaHTML.match(/mapa-nodo/g) || []).length < 30) throw new Error('el mapa pinta menos de treinta posiciones');
  if (!mapaHTML.includes('mapa-lateral')) throw new Error('el mapa no lleva el acta del campo seleccionado');
  console.log('mapa: treinta posiciones y acta lateral ok');

  api.ejecutar('lockedNode');
  frames(2);
  if (api.app.pantalla !== 'campaign') throw new Error('lockedNode sacó de la campaña');
  api.ejecutar('playCampaign:0');
  frames(2);
  console.log('primer toque sobre pos 1:', api.app.pantalla);
  if (api.app.pantalla !== 'campaign') throw new Error('el primer toque sobre el mapa no seleccionó, marchó');
  api.ejecutar('playCampaign:0');
  frames(2);
  if (api.app.pantalla !== 'story') throw new Error('el segundo toque no abrió la historia');
  console.log('mapa: primer toque inspecciona, segundo marcha ok');
  api.accion('back');
  frames(3);

  api.ejecutar('settings');
  frames(3);
  const ajustesHTML = documentStub.querySelector('#overlay').innerHTML;
  if (api.app.pantalla !== 'settings') throw new Error('ajustes no se abrió');
  if (!ajustesHTML.includes('volumen')) throw new Error('ajustes no lleva el paso de volumen');
  if (!ajustesHTML.includes('doble clic para confirmar') && !ajustesHTML.includes('double-click')) throw new Error('ajustes perdió el doble clic');
  if (!ajustesHTML.includes('intro animada de modificadores') && !ajustesHTML.includes('animated modifiers intro')) throw new Error('ajustes perdió el interruptor de la intro de modificadores');
  if (!ajustesHTML.includes('grupo')) throw new Error('ajustes perdió los grupos');
  console.log('ajustes: grupos audio/imagen/juego/datos y volumen ok');
  api.ejecutar('toggleDobleClick');
  frames(2);
  if (!JSON.parse(localStorageStub.getItem('minesweeper.v1')).dobleClick) throw new Error('el doble clic no persistió');
  api.ejecutar('toggleDobleClick');
  frames(2);
  api.ejecutar('toggleModIntro');
  frames(2);
  if (JSON.parse(localStorageStub.getItem('minesweeper.v1')).animacionMod !== false) throw new Error('la opción para omitir la intro no persistió');
  api.accion('back');
  frames(2);
  api.guardado.best.expert = 1000;
  api.ejecutar('modifiers');
  frames(2);
  if (api.app.pantalla !== 'modes') throw new Error('la selección general de dificultades no debe mostrar previews ni modificadores');
  let tarjetasHTML = documentStub.querySelector('#overlay').innerHTML;
  if (!tarjetasHTML.includes('dificultad-card') || !tarjetasHTML.includes('Master') && !tarjetasHTML.includes('maestro')) throw new Error('faltan tarjetas de dificultades ampliadas');
  if (!tarjetasHTML.includes('dificultad-hard bloqueado') || (tarjetasHTML.match(/<h3>-<\/h3>/g) || []).length !== 1) throw new Error('Hard debe ser la única dificultad final y mostrarse como - sin una tarjeta Void duplicada');
  if (tarjetasHTML.includes('modificador-card') || tarjetasHTML.includes('id="demo"')) throw new Error('la selección general no debe mostrar modificadores ni preview');
  documentStub.querySelector('#overlay').scrollTop = 150;
  api.ejecutar('play:beginner');
  if (documentStub.querySelector('#overlay').scrollTop !== 0) throw new Error('cada página nueva debe comenzar arriba');
  const menuPrincipiante = documentStub.querySelector('#overlay').innerHTML;
  if (api.app.pantalla !== 'difficultyMenu' || !menuPrincipiante.includes('id="demo"') || !menuPrincipiante.includes('modificador-grid')) throw new Error('la primera dificultad debe conservar su preview y ofrecer modificadores en su menú');
  api.accion('back');
  api.ejecutar('play:expert');
  tarjetasHTML = documentStub.querySelector('#overlay').innerHTML;
  const modificadoresBloqueados = (tarjetasHTML.match(/class="[^"]*\bbloqueado\b[^"]*"/g) || []).length;
  const modificadoresAbiertos = (tarjetasHTML.match(/class="[^"]*\bdisponible\b[^"]*"/g) || []).length;
  if (!modificadoresBloqueados || !modificadoresAbiertos) throw new Error('los modificadores del menú de dificultad deben mostrar sus desbloqueos');
  if (!tarjetasHTML.includes('class="play-preview"') || !tarjetasHTML.includes('id="demo"')) throw new Error('cada dificultad debe tener su propia preview viva');
  api.app.demo.estado = 'perdido';
  api.demoJugarUnPaso(api.app.demo);
  if (api.app.demoModo !== 'expert' || api.app.demo.columnas !== 30 || api.app.demo.filas !== 16) throw new Error('si el robot falla, debe reintentar solo la dificultad abierta');
  api.seleccionarDemoDificultad('expert');
  if (api.app.demoModo !== 'expert' || api.app.demo.columnas !== 30 || api.app.demo.filas !== 16) throw new Error('la preview viva no sigue la dificultad abierta');
  api.guardado.best.beginner = 1000;
  api.guardado.best.intermediate = 1000;
  api.guardado.best.master = 1000;
  api.guardado.best.nightmare = 0;
  api.ejecutar('modifiers');
  tarjetasHTML = documentStub.querySelector('#overlay').innerHTML;
  if (!tarjetasHTML.includes('dificultad-hard bloqueado')) throw new Error('Hard debe seguir bloqueado antes de Nightmare');
  api.guardado.best.nightmare = 1000;
  api.ejecutar('modifiers');
  tarjetasHTML = documentStub.querySelector('#overlay').innerHTML;
  if (!tarjetasHTML.includes('dificultad-hard') || tarjetasHTML.includes('dificultad-hard bloqueado')) throw new Error('Hard debe desbloquearse como dificultad tras Nightmare');
  api.ejecutar('play:beginner');
  tarjetasHTML = documentStub.querySelector('#overlay').innerHTML;
  if (!tarjetasHTML.includes('modificador-overload bloqueado')) throw new Error('Sobrecarga debe seguir bloqueada hasta ganar Hard');
  locationStub.pathname = '/modificadores/hard';
  listeners.get('popstate').forEach((fn) => fn());
  if (api.app.pantalla !== 'runPreview') throw new Error('la ruta directa de Hard sigue exigiendo completar Nightmare');
  api.guardado.best['modifier-hard'] = 1000;
  api.ejecutar('play:beginner');
  tarjetasHTML = documentStub.querySelector('#overlay').innerHTML;
  if (/class="[^"]*\bbloqueado\b[^"]*"/.test(tarjetasHTML)) throw new Error('completar Hard y las dificultades no desbloqueó las tarjetas');
  if ((tarjetasHTML.match(/class="modificador-card/g) || []).length !== 7) throw new Error('faltan modificadores o su color individual');
  if (tarjetasHTML.includes('startModifier:modifier-hard')) throw new Error('Hard debe aparecer como dificultad, no como modificador');
  if (tarjetasHTML.includes('<h3>-</h3>') || tarjetasHTML.includes('play:void')) throw new Error('Void/- no debe seguir apareciendo como dificultad');
  api.ejecutar('play:nightmare');
  if (api.app.pantalla !== 'difficultyMenu') throw new Error('Nightmare debe abrir su menú individual');
  api.ejecutar('toggleMenuModifier:modifier-no-flags');
  tarjetasHTML = documentStub.querySelector('#overlay').innerHTML;
  if (!tarjetasHTML.includes('modificador-no-flags disponible seleccionado') || !tarjetasHTML.includes('aria-pressed="true"')) throw new Error('el modificador debe poder seleccionarse antes de empezar');
  api.ejecutar('startSelectedDifficulty:nightmare');
  if (api.app.pantalla !== 'playing') throw new Error('Nightmare debe empezar directamente al pulsar Empezar');
  if (api.app.modo !== 'nightmare' || api.app.juego.filas !== 24 || api.app.juego.columnas !== 30 || api.app.juego.cfg.minas !== 210 || !api.app.juego.cfg.sinBanderas) throw new Error('la dificultad o el modificador seleccionado antes de empezar no se aplicaron');
  if (api.app.juego.cfg.modificadoresActivos.length !== 1) throw new Error('una partida combinada debe registrar los modificadores activos');
  api.ejecutar('toMenu');
  api.ejecutar('play:beginner');
  api.ejecutar('startModifier:modifier-first-click');
  if (api.app.pantalla !== 'runPreview') throw new Error('el modificador debe pasar por preview');
  api.ejecutar('cancelRunPreview');
  if (api.app.pantalla !== 'difficultyMenu' || api.app.dificultadSel !== 'beginner') throw new Error('cancelar un modificador debe volver al menú de dificultad donde se abrió');
  api.ejecutar('startModifier:modifier-first-click');
  api.ejecutar('confirmRunPreview');
  if (api.app.modo !== 'modifier-first-click' || !api.app.juego.cfg.sinProteccion) throw new Error('Primer clic no elimina la protección inicial');
  api.ejecutar('toMenu');
  api.ejecutar('play:beginner');
  api.ejecutar('startModifier:modifier-no-chord');
  api.ejecutar('confirmRunPreview');
  if (api.app.modo !== 'modifier-no-chord' || !api.app.juego.cfg.sinAcordes) throw new Error('Sin acordes no aplica su regla');
  api.ejecutar('toMenu');
  api.ejecutar('play:beginner');
  api.ejecutar('startModifier:modifier-no-flags');
  api.ejecutar('confirmRunPreview');
  if (api.app.modo !== 'modifier-no-flags' || !api.app.juego.cfg.sinBanderas) throw new Error('No Flags no aplica su regla');
  api.ejecutar('toMenu');
  api.ejecutar('play:beginner');
  api.ejecutar('startModifier:modifier-countdown');
  api.ejecutar('confirmRunPreview');
  if (api.app.modo !== 'modifier-countdown' || api.app.juego.cuentaAtrasMs !== 8 * 60 * 1000) throw new Error('Countdown no activa su reloj límite');
  api.ejecutar('toMenu');
  api.ejecutar('play:beginner');
  api.ejecutar('startModifier:modifier-dense');
  api.ejecutar('confirmRunPreview');
  if (api.app.modo !== 'modifier-dense' || api.app.juego.cfg.minas !== 80 || !api.app.juego.cfg.sinAcordes) throw new Error('Campo denso no aplica su configuración');
  api.ejecutar('toMenu');
  api.ejecutar('play:beginner');
  api.ejecutar('startModifier:modifier-iron');
  api.ejecutar('confirmRunPreview');
  if (api.app.modo !== 'modifier-iron' || !api.app.juego.cfg.sinProteccion || !api.app.juego.cfg.sinBanderas) throw new Error('Hierro no aplica sus reglas');
  api.ejecutar('toMenu');
  api.ejecutar('play:beginner');
  api.ejecutar('startModifier:modifier-overload');
  api.ejecutar('confirmRunPreview');
  if (api.app.modo !== 'modifier-overload' || api.app.juego.cuentaAtrasMs !== 5 * 60 * 1000 || !api.app.juego.cfg.sinAcordes) throw new Error('Sobrecarga no aplica su límite y regla');
  api.ejecutar('toMenu');
  api.ejecutar('play:modifier-hard');
  if (api.app.pantalla !== 'difficultyMenu') throw new Error('Hard debe abrir un menú propio de dificultad');
  const menuHardHTML = documentStub.querySelector('#overlay').innerHTML;
  if (!menuHardHTML.includes('sin red, sin marcas') || !menuHardHTML.includes('cinco minutos') || (menuHardHTML.match(/run-preview-pill activo/g) || []).length !== 7) throw new Error('Hard debe presentar sus reglas antes de empezar');
  api.ejecutar('startSelectedDifficulty:modifier-hard');
  frames(3);
  if (api.app.pantalla !== 'playing' || api.app.modo !== 'modifier-hard') throw new Error('Empezar debe entrar directamente en Hard sin una segunda pantalla');
  if (api.app.juego.columnas !== 16 || api.app.juego.filas !== 16 || api.app.juego.cfg.minas !== 80) throw new Error('Hard no carga su tablero final posible');
  if (!api.app.juego.cfg.sinProteccion || !api.app.juego.cfg.sinBanderas || !api.app.juego.cfg.sinAcordes || api.app.juego.cuentaAtrasMs !== 5 * 60 * 1000) throw new Error('Hard debe reunir todas las reglas modificadoras');
  if (api.app.juego.cfg.modificadoresActivos.length !== 7) throw new Error('Hard debe activar todos los modificadores');
  api.ejecutar('toMenu');
  frames(2);
  api.ejecutar('settings');
  frames(2);
  api.ejecutar('toggleModIntro');
  frames(2);
  api.accion('back');
  frames(2);
  api.ejecutar('play:beginner');
  frames(2);
  api.ejecutar('startModifier:modifier-hard');
  if (api.app.pantalla !== 'runPreview') throw new Error('Hard debe mostrar el preview antes de la intro');
  api.ejecutar('confirmRunPreview');
  frames(3);
  if (api.app.pantalla !== 'modifierIntro') throw new Error('la intro de portal no se mostró');
  const introModHTML = documentStub.querySelector('#overlay').innerHTML;
  if (!introModHTML.includes('mod-intro-portal')) throw new Error('la intro perdió su lienzo animado');
  if (introModHTML.includes('<h2') || introModHTML.includes('mod-intro-skip') || !introModHTML.includes('mod-intro-portal')) throw new Error('la intro debe ser visual y sin elementos de interfaz');
  if (!String(historyStub.last).includes('/modificadores/hard')) throw new Error('la ruta profunda de Hard no quedó registrada');
  api.accion('back');
  frames(3);
  if (api.app.pantalla !== 'playing' || api.app.modo !== 'modifier-hard') throw new Error('saltar intro no entra en Hard');
  api.ejecutar('toMenu');
  frames(3);
  console.log('modificadores: Hard, audio/intro omitible y preferencia persistente ok');

  api.ejecutar('profile');
  frames(3);
  const perfilHTML = documentStub.querySelector('#overlay').innerHTML;
  if (api.app.pantalla !== 'profile') throw new Error('perfil no se abrió');
  if (!perfilHTML.includes('perfil-cifras')) throw new Error('perfil perdió las cifras grandes');
  if (!perfilHTML.includes('perfil-ticks')) throw new Error('perfil perdió los ticks de la treinta');
  if (!perfilHTML.includes('statsFieldTime') && !perfilHTML.includes('tiempo en el campo') && !perfilHTML.includes('time in the field')) throw new Error('perfil perdió el tiempo en el campo');
  console.log('perfil: cifras, ticks y tiempo total ok');

  api.ejecutar('campaign');
  frames(3);
  api.accion('back');
  frames(3);
  if (api.app.pantalla !== 'home') throw new Error('Esc desde la campaña no devolvió a la portada');
  console.log('campaña cierra a la portada ok');

  const portada = () => documentStub.querySelector('#overlay').innerHTML;

  let hub = arrancarDeNuevo('/?from=hub');
  if (hub.app.pantalla !== 'home') throw new Error('?from=hub no arranca en la portada');
  if (!portada().includes('hub-volver')) throw new Error('?from=hub no pinta el botón de volver al hub');
  if (!portada().includes(`href="${HUB}"`)) throw new Error('el botón no lleva al hub con ?from=minesweeper');
  if (!portada().includes('volver al hub')) throw new Error('el botón no dice «volver al hub»');
  if (locationStub.search !== '') throw new Error('?from=hub se quedó en la barra de direcciones');
  if (sessionStorageStub.getItem('minesweeper.from') !== 'hub') throw new Error('la pestaña no recuerda que viene del hub');
  hub.ejecutar('play');
  frames(3);
  if (portada().includes('hub-volver')) throw new Error('el botón del hub se coló fuera de la portada');
  hub.accion('back');
  frames(3);
  if (hub.app.pantalla !== 'home' || !portada().includes('hub-volver')) {
    throw new Error('el botón del hub no sobrevive a un paseo por los menús');
  }
  console.log('desde el hub: botón en la portada, URL limpia y origen recordado ok');

  hub = arrancarDeNuevo('/');
  if (!portada().includes('hub-volver')) throw new Error('el botón del hub no sobrevive a una recarga');
  hub = arrancarDeNuevo('/?from=snake');
  if (!portada().includes('hub-volver')) throw new Error('otro origen borró el recuerdo del hub en la misma pestaña');
  console.log('desde el hub: el botón sigue tras recargar ok');

  sessionStorageData.clear();
  hub = arrancarDeNuevo('/?from=snake');
  if (portada().includes('hub-volver')) throw new Error('un origen que no es el hub pinta el botón');
  hub = arrancarDeNuevo('/');
  if (portada().includes('hub-volver')) throw new Error('una pestaña nueva recuerda el hub');
  for (const otro of ['/?from=classic', '/?from=HUB', '/?from=hub2', '/?from=', '/?desde=hub']) {
    hub = arrancarDeNuevo(otro);
    if (portada().includes('hub-volver')) throw new Error(`${otro} pinta el botón sin ser ?from=hub`);
    if (sessionStorageStub.getItem('minesweeper.from') !== null) throw new Error(`${otro} dejó recuerdo del hub`);
  }
  hub = arrancarDeNuevo('/campa%C3%B1a?utm=x&from=hub');
  if (hub.app.pantalla !== 'campaign') throw new Error('?from=hub rompió la ruta profunda');
  hub.accion('back');
  frames(3);
  if (!portada().includes('hub-volver')) throw new Error('?from=hub en una ruta profunda no llega a la portada');
  console.log('desde el hub: otros orígenes, pestaña nueva y rutas profundas ok');

  console.log('ops de lienzo validadas:', opsCanvas);
  console.log('OK humo completo');
  process.exit(0);
} catch (err) {
  console.error('FALLO humo:', err);
  process.exit(1);
}
