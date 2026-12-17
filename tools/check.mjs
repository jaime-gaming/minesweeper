
import fs from 'node:fs';
import { Tablero } from '../js/board.js';
import { Game } from '../js/engine.js';
import {
  DIFICULTADES,
  LIMITES_PERSONALIZADA,
  dificultadPorId,
  esDificultadFija,
  limitesMinas,
  normalizarPersonalizada,
} from '../js/presets.js';
import { __testClaves, t, unitMinas } from '../js/i18n.js';
import { ACTOS, NIVELES, configNivel, nivelCampana, actoDe, escenaNivel } from '../js/campaign.js';

let fallos = 0;
let pruebas = 0;

function prueba(nombre, fn) {
  pruebas += 1;
  try {
    fn();
    process.stdout.write(`  ✓ ${nombre}\n`);
  } catch (err) {
    fallos += 1;
    process.stderr.write(`  ✗ ${nombre}: ${err && err.message ? err.message : err}\n`);
  }
}

function afirma(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje || 'condición falsa');
}

function mulberry32(semilla) {
  let a = semilla >>> 0;
  return function next() {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tableroConMinas(filas, columnas, minasIdx) {
  const tablero = new Tablero({ filas, columnas, minas: minasIdx.length });
  for (const i of minasIdx) tablero.celdas[i].mina = true;
  tablero.sembradas = true;
  for (let i = 0; i < tablero.total; i += 1) {
    if (tablero.celdas[i].mina) continue;
    let n = 0;
    for (const v of tablero.vecinos(i)) if (tablero.celdas[v].mina) n += 1;
    tablero.celdas[i].adj = n;
  }
  return tablero;
}

process.stdout.write('dificultades\n');

prueba('páginas con scroll arriba y páginas cortas centradas', () => {
  const estilos = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  afirma(/\.panel\s*\{[^}]*margin:\s*auto 0;/.test(estilos), 'los paneles cortos deben centrarse verticalmente');
  afirma(/#overlay\.scrollable\s*>\s*\.panel\s*\{[^}]*margin-block:\s*0;/.test(estilos), 'los paneles largos deben empezar arriba');
});

prueba('la cabecera ocupa el borde superior sin desplazar la app', () => {
  const estilos = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  afirma(/#app\s*\{[^}]*inset:\s*0;[^}]*padding:\s*\n\s*0/.test(estilos), 'la app no debe añadir un hueco sobre la cabecera');
  afirma(/#topbar\s*\{[^}]*padding-top:\s*max\(6px,\s*env\(safe-area-inset-top\)\)/.test(estilos), 'la cabecera debe respetar el área segura del dispositivo');
});

prueba('hay cinco dificultades clásicas y Hard es la única dificultad final', () => {
  afirma(DIFICULTADES.length === 5, 'deben quedar cinco dificultades clásicas');
  afirma(esDificultadFija('beginner') && esDificultadFija('intermediate') && esDificultadFija('expert'), 'ids originales');
  afirma(esDificultadFija('master') && esDificultadFija('nightmare'), 'ids de alta dificultad');
  afirma(!esDificultadFija('void') && !dificultadPorId('void'), 'Void/- ya no debe ser una dificultad separada');
});

prueba('los tableros fijos son coherentes', () => {
  for (const d of DIFICULTADES) {
    afirma(d.filas >= 2 && d.columnas >= 2, `${d.id} dimensiones`);
    afirma(d.minas >= 1, `${d.id} minas`);
    afirma(d.minas < d.filas * d.columnas, `${d.id} demasiadas minas`);
  }
  const expert = dificultadPorId('expert');
  afirma(expert.filas === 16 && expert.columnas === 30 && expert.minas === 99, 'experto clásico');
});

prueba('Master y Nightmare escalan sin una dificultad - duplicada', () => {
  const master = dificultadPorId('master');
  const nightmare = dificultadPorId('nightmare');
  afirma(master.filas === 20 && master.columnas === 30 && master.minas === 150, 'Master 30 × 20 / 150');
  afirma(nightmare.filas === 24 && nightmare.columnas === 30 && nightmare.minas === 210, 'Nightmare 30 × 24 / 210');
  afirma([master, nightmare].every((d) => d.minas < d.filas * d.columnas), 'hay celdas seguras');
});

prueba('la cuenta atrás derrota al agotarse y se congela al pausar', () => {
  const eventos = [];
  const juego = new Game({ filas: 5, columnas: 5, minas: 5, cuentaAtrasMs: 100 }, (tipo) => eventos.push(tipo));
  juego.estado = 'jugando';
  juego.tablero.sembradas = true;
  juego.update(50);
  afirma(juego.estado === 'jugando' && juego.tiempoRestanteMs === 50, 'queda medio tiempo');
  juego.pausado = true;
  juego.update(100);
  afirma(juego.estado === 'jugando' && juego.tiempoRestanteMs === 50, 'pausar no consume tiempo');
  juego.pausado = false;
  juego.update(60);
  afirma(juego.estado === 'perdido' && juego.tiempoRestanteMs === 0, 'derrota exacta al llegar a cero');
  afirma(eventos.includes('timeout'), 'emite el evento timeout');
});

prueba('el modificador sin banderas rechaza banderas', () => {
  const juego = new Game({ filas: 5, columnas: 5, minas: 5, sinBanderas: true });
  juego.estado = 'jugando';
  juego.tablero.estado = 'jugando';
  juego.tablero.sembradas = true;
  juego.alternarBanderaEn(0, 0);
  afirma(juego.tablero.celdas[0].bandera === false, 'la bandera queda deshabilitada');
});

prueba('el modificador primer clic puede estallar en el primer movimiento', () => {
  let huboImpacto = false;
  for (let semilla = 1; semilla <= 120 && !huboImpacto; semilla += 1) {
    const tablero = new Tablero({ filas: 9, columnas: 9, minas: 10, sinProteccion: true }, mulberry32(semilla));
    huboImpacto = tablero.revelar(0).explosion === 0;
  }
  afirma(huboImpacto, 'la protección inicial debe estar desactivada en este modificador');
});

prueba('el modificador sin acordes impide revelar vecinos de un número', () => {
  const juego = new Game({ filas: 5, columnas: 5, minas: 5, sinAcordes: true });
  juego.estado = 'jugando';
  juego.tablero.estado = 'jugando';
  juego.tablero.sembradas = true;
  juego.tablero.celdas[12].revelada = true;
  juego.tablero.celdas[12].adj = 1;
  juego.tablero.celdas[7].mina = true;
  juego.tablero.celdas[7].bandera = true;
  juego.tablero.banderas = 1;
  juego.pulsar(2, 2);
  afirma(juego.tablero.celdas[11].revelada === false, 'las casillas vecinas siguen cerradas');
});

prueba('la personalizada respeta los límites', () => {
  const c = normalizarPersonalizada({ filas: 999, columnas: 999, minas: 99999 });
  afirma(c.filas === LIMITES_PERSONALIZADA.filasMax, 'filas al máximo');
  afirma(c.columnas === LIMITES_PERSONALIZADA.columnasMax, 'columnas al máximo');
  const { max } = limitesMinas(c.filas, c.columnas);
  afirma(c.minas === max, 'minas al máximo permitido');
  const chico = normalizarPersonalizada({ filas: 1, columnas: 1, minas: 0 });
  afirma(chico.filas === LIMITES_PERSONALIZADA.filasMin, 'filas al mínimo');
  afirma(chico.minas >= 1, 'al menos una mina');
});

process.stdout.write('tablero: creación\n');

prueba('rechaza configuraciones imposibles', () => {
  for (const cfg of [
    { filas: 0, columnas: 9, minas: 1 },
    { filas: 9, columnas: 0, minas: 1 },
    { filas: 9, columnas: 9, minas: 0 },
    { filas: 3, columnas: 3, minas: 9 },
  ]) {
    let lanzo = false;
    try {
      new Tablero(cfg);
    } catch (err) {
      lanzo = true;
    }
    afirma(lanzo, `debía fallar ${JSON.stringify(cfg)}`);
  }
});

prueba('siembra exactamente las minas pedidas', () => {
  const rng = mulberry32(42);
  const tablero = new Tablero({ filas: 16, columnas: 30, minas: 99 }, rng);
  tablero.revelar(tablero.indice(0, 0));
  const minas = tablero.celdas.filter((c) => c.mina).length;
  afirma(minas === 99, `esperaba 99 minas y hay ${minas}`);
});

prueba('la adyacencia está bien calculada', () => {
  for (let semilla = 1; semilla <= 120; semilla += 1) {
    const rng = mulberry32(semilla);
    const tablero = new Tablero({ filas: 12, columnas: 14, minas: 24 }, rng);
    tablero.revelar(tablero.indice(0, 0));
    for (let i = 0; i < tablero.total; i += 1) {
      if (tablero.celdas[i].mina) continue;
      let n = 0;
      for (const v of tablero.vecinos(i)) if (tablero.celdas[v].mina) n += 1;
      afirma(tablero.celdas[i].adj === n, `adyacencia incorrecta en ${i} (semilla ${semilla})`);
    }
  }
});

prueba('el primer clic nunca estalla', () => {
  for (let semilla = 1; semilla <= 250; semilla += 1) {
    const rng = mulberry32(semilla * 7919);
    const tablero = new Tablero({ filas: 9, columnas: 9, minas: 10 }, rng);
    const destino = Math.floor(rng() * tablero.total);
    const resultado = tablero.revelar(destino);
    afirma(resultado.explosion === -1, `estalló en la primera jugada (semilla ${semilla})`);
    afirma(tablero.estado === 'jugando' || tablero.estado === 'ganado', `estado ${tablero.estado}`);
  }
});

prueba('la zona segura evita las vecinas del primer clic', () => {

  for (let semilla = 1; semilla <= 40; semilla += 1) {
    const rng = mulberry32(semilla * 31337);
    const tablero = new Tablero({ filas: 16, columnas: 30, minas: 99 }, rng);
    const x = 5 + Math.floor(rng() * 20);
    const y = 5 + Math.floor(rng() * 6);
    tablero.revelar(tablero.indice(x, y));
    const zona = [tablero.indice(x, y), ...tablero.vecinos(tablero.indice(x, y))];
    for (const i of zona) afirma(!tablero.celdas[i].mina, 'mina dentro de la zona segura');
  }
});

process.stdout.write('tablero: reglas\n');

prueba('destapar una región vacía abre en oleada sin minas', () => {
  const tablero = tableroConMinas(5, 5, [24]);
  const resultado = tablero.revelar(0);
  afirma(resultado.explosion === -1, 'no puede estallar');
  afirma(resultado.reveladas.length === 24, `debía abrir 24 casillas y abrió ${resultado.reveladas.length}`);
  afirma(tablero.estado === 'ganado', 'un clic resuelve el tablero vacío');
  afirma(tablero.celdas[24].bandera, 'al ganar se izan las banderas');
});

prueba('revelar una mina pierde la partida', () => {
  const tablero = tableroConMinas(3, 3, [0, 4]);
  const resultado = tablero.revelar(0);
  afirma(resultado.explosion === 0, 'devuelve la mina que estalló');
  afirma(tablero.estado === 'perdido', 'estado perdido');
  afirma(tablero.explosionIndice === 0, 'guarda la casilla de la explosión');
  const despues = tablero.revelar(1);
  afirma(despues.reveladas.length === 0, 'no se puede jugar tras perder');
});

prueba('las banderas no se destapan y se cuentan', () => {
  const tablero = tableroConMinas(4, 4, [0]);
  afirma(tablero.alternarBandera(1) === 'bandera', 'pone bandera');
  afirma(tablero.restantesMinas() === 0, 'quedan cero minas aparentes');
  const r = tablero.revelar(1);
  afirma(r.reveladas.length === 0, 'una bandera no se puede destapar');
  afirma(tablero.alternarBandera(1) === 'sin-bandera', 'quita la bandera');
  afirma(tablero.alternarBandera(1) === 'bandera', 'y la vuelve a poner');
});

prueba('se pueden agotar las minas en negativo', () => {
  const tablero = tableroConMinas(3, 3, [0]);
  tablero.alternarBandera(1);
  tablero.alternarBandera(2);
  tablero.alternarBandera(3);
  afirma(tablero.restantesMinas() === -2, 'el contador baja de cero');
});

prueba('el acorde sin banderas suficientes no abre nada', () => {
  const tablero = tableroConMinas(3, 3, [0]);
  tablero.revelar(4);
  const r = tablero.acorde(4);
  afirma(r.reveladas.length === 0, 'acorde sin marcar no hace nada');
  afirma(tablero.celdas[1].revelada === false, 'las vecinas siguen cerradas');
});

prueba('el acorde correcto abre lo que queda sin minas ni banderas', () => {
  const tablero = tableroConMinas(3, 3, [0]);
  tablero.revelar(4);
  tablero.alternarBandera(0);
  const r = tablero.acorde(4);
  afirma(r.explosion === -1, 'sin explosión');
  afirma(tablero.estado === 'ganado', 'acorde cierra la partida');
  afirma(tablero.celdas[2].revelada && tablero.celdas[6].revelada, 'abre las vecinas lejanas');
  afirma(tablero.celdas[0].revelada === false, 'la mina sigue tapada');
});

prueba('el acorde con una bandera mal puesta destapa la mina', () => {
  const tablero = tableroConMinas(3, 3, [0]);
  tablero.revelar(4);
  tablero.alternarBandera(1);
  const r = tablero.acorde(4);
  afirma(r.explosion === 0, 'estalla la mina sin marcar');
  afirma(tablero.estado === 'perdido', 'estado perdido');
});

prueba('la victoria exige destapar todas las casillas sin minas', () => {
  const tablero = tableroConMinas(2, 2, [0]);
  tablero.revelar(1);
  tablero.revelar(2);
  afirma(tablero.estado === 'jugando', 'aún queda una');
  tablero.revelar(3);
  afirma(tablero.estado === 'ganado', 'victoria exacta');
  afirma(tablero.celdas[0].bandera, 'la mina queda marcada');
  const despues = tablero.revelar(0);
  afirma(despues.reveladas.length === 0, 'no se juega tras ganar');
});

prueba('pulsar abre o hace acorde según el estado de la casilla', () => {
  const tablero = tableroConMinas(3, 3, [0]);
  const r1 = tablero.pulsar(4);
  afirma(r1.reveladas.length === 1, 'pulsar abre la casilla cerrada');
  tablero.alternarBandera(0);
  const r2 = tablero.pulsar(4);
  afirma(r2.reveladas.length > 0, 'pulsar sobre número abierto hace acorde');
  afirma(tablero.estado === 'ganado', 'y cierra la partida');
});

process.stdout.write('campaña\n');

prueba('la treinta son 30 niveles en 4 actos', () => {
  afirma(NIVELES.length === 30, `esperaba 30 niveles y hay ${NIVELES.length}`);
  afirma(ACTOS.length === 4, 'cuatro actos');
  const total = ACTOS.reduce((n, a) => n + NIVELES.filter((niv) => niv.act === a.id).length, 0);
  afirma(total === 30, 'todos los niveles caen en un acto');
  afirma(nivelCampana(0) && nivelCampana(29) && !nivelCampana(30), 'nivelCampana acota');
  afirma(actoDe(0).id === 1 && actoDe(29).id === 4, 'actoDe reparte bien');
  for (const a of ACTOS) {
    for (const niv of NIVELES.filter((x) => x.act === a.id)) afirma(niv.act === a.id, 'acto coherente');
  }
});

prueba('cada nivel de campaña es jugable y progresivo en actos', () => {
  for (const n of NIVELES) {
    afirma(n.filas >= 5 && n.filas <= 30, `filas ${n.filas}`);
    afirma(n.columnas >= 5 && n.columnas <= 30, `columnas ${n.columnas}`);
    afirma(n.minas >= 1 && n.minas < n.filas * n.columnas * 0.6, `minas ${n.minas}`);
    afirma(n.nombreEs.trim() && n.nombreEn.trim(), 'nombre en ambos idiomas');
    if (n.reloj) afirma(n.reloj >= 60 && n.reloj <= 900, `reloj ${n.reloj}s razonable`);
    if (n.senal) afirma(n.senal >= 1 && n.senal < n.minas, `señal ${n.senal} < minas`);
  }

  const maxMinas = (act) => Math.max(...NIVELES.filter((n) => n.act === act).map((n) => n.minas));
  afirma(maxMinas(4) > maxMinas(1), 'el último acto muerde más que el primero');
});

prueba('configNivel entrega una configuración limpia de motor', () => {
  const plano = configNivel(0);
  afirma(plano.filas === 6 && plano.columnas === 6 && plano.minas === 6, 'nivel 1 tal cual');
  afirma(Object.keys(plano).length === 3, 'sin campos extra');
  for (let i = 0; i < NIVELES.length; i += 1) {
    const cfg = configNivel(i);
    const nivel = NIVELES[i];
    afirma(cfg.minas === nivel.minas && cfg.filas === nivel.filas && cfg.columnas === nivel.columnas, `nivel ${i + 1} mapea exacto`);
  }
  afirma(configNivel(99) === null, 'índice fuera de rango devuelve null');
});

prueba('cada nivel trae su línea de la historia en ES y EN', () => {
  for (const [i, n] of NIVELES.entries()) {
    afirma(typeof n.historiaEs === 'string' && n.historiaEs.trim().length > 12, `historiaEs nivel ${i + 1}`);
    afirma(typeof n.historiaEn === 'string' && n.historiaEn.trim().length > 12, `historiaEn nivel ${i + 1}`);
  }
});

prueba('la campaña alterna viñetas y escenas con diálogo bilingüe', () => {
  const dialogada = escenaNivel(0, 'es');
  const inglesa = escenaNivel(0, 'en');
  const narrada = escenaNivel(1, 'es');
  afirma(dialogada.esDialogo && dialogada.dialogo.length >= 2, 'escena inicial con varios turnos');
  afirma(dialogada.arte === 'letter' && dialogada.dialogo[0].speaker === 'RECLUTA', 'escena y voz inicial');
  afirma(inglesa.dialogo[0].text !== dialogada.dialogo[0].text && inglesa.dialogo[0].speaker === 'RECRUIT', 'diálogo traducido');
  afirma(!narrada.esDialogo && narrada.dialogo[0].text === NIVELES[1].historiaEs, 'parte narrado para niveles de transición');
  afirma(escenaNivel(99) === null, 'no hay escena fuera de campaña');
});

prueba('los cuatro audios de Modificadores están presentes', () => {
  for (const nombre of ['IntroMod.ogg', 'HardMod.ogg', 'WinMod.ogg', 'DeathMod.ogg']) {
    const archivo = new URL(`../audio/${nombre}`, import.meta.url);
    afirma(fs.existsSync(archivo), `falta audio/${nombre}`);
    afirma(fs.statSync(archivo).size > 1000, `audio/${nombre} vacío`);
  }
});

prueba('el sello de lore existe, pero no se publica ni aparece en la interfaz', () => {
  const archivo = new URL('../lore/hardmod-sigil.svg', import.meta.url);
  afirma(fs.existsSync(archivo), 'falta el sello de lore');
  afirma(fs.readFileSync(new URL('../.assetsignore', import.meta.url), 'utf8').includes('/lore/'), 'la carpeta de lore debe quedar fuera de la publicación');
  for (const ruta of ['../index.html', '../styles.css', '../js/main.js']) {
    afirma(!fs.readFileSync(new URL(ruta, import.meta.url), 'utf8').includes('hardmod-sigil'), `la interfaz enlaza el sello desde ${ruta}`);
  }
});

prueba('HardMod mantiene su bucle sonoro y golpea la reentrada musical', () => {
  const audio = fs.readFileSync(new URL('../js/audio.js', import.meta.url), 'utf8');
  const juego = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  afirma(/hardMod:\s*\{[^}]*bucle:\s*true[^}]*vol:\s*0\.68[^}]*fundidoBucle:\s*1\.45/.test(audio), 'HardMod debe sonar más alto y enlazar el bucle con fundido');
  afirma(audio.includes('pulsoHard(intensidad') && audio.includes('retornoHard()'), 'faltan los golpes propios de HardMod');
  afirma(juego.includes('audio.retornoHard();') && juego.includes('audio.pulsoHard(audioFrame.transiente);'), 'los golpes no siguen el pulso y la vuelta de la pista');
  afirma(juego.includes('fxHard.horaAnterior = null;'), 'reiniciar Hard debe volver a sincronizar la pista y su animación');
});

process.stdout.write('idiomas\n');

prueba('español e inglés tienen las mismas claves', () => {
  const { es, en } = __testClaves();
  const soloEs = es.filter((k) => !en.includes(k));
  const soloEn = en.filter((k) => !es.includes(k));
  afirma(soloEs.length === 0, `faltan en inglés: ${soloEs.join(', ')}`);
  afirma(soloEn.length === 0, `faltan en español: ${soloEn.join(', ')}`);
});

prueba('Hard se muestra como guion en español e inglés', () => {
  const { esValores, enValores } = __testClaves();
  afirma(esValores.hardModName === '-' && enValores.hardModName === '-', 'el nombre visible de Hard debe ser - en ambos idiomas');
});

prueba('ningún texto está vacío y los placeholders coinciden', () => {
  const { esValores, enValores } = __testClaves();
  const placeholders = (s) => (String(s).match(/\{[a-zA-Z0-9_]+\}/g) || []).sort().join(',');
  for (const clave of Object.keys(esValores)) {
    afirma(String(esValores[clave]).trim().length > 0, `es.${clave} vacío`);
    afirma(String(enValores[clave]).trim().length > 0, `en.${clave} vacío`);
    afirma(
      placeholders(esValores[clave]) === placeholders(enValores[clave]),
      `placeholders distintos en ${clave}`,
    );
  }
});

prueba('toda clave usada existe (js e index.html)', () => {
  const archivos = ['js/main.js', 'js/board.js', 'js/presets.js', 'js/audio.js', 'js/input.js', 'js/engine.js', 'js/campaign.js', 'js/i18n.js', 'index.html'];
  const definidas = new Set(__testClaves().es);
  const faltan = [];
  for (const archivo of archivos) {
    const fuente = fs.readFileSync(new URL(`../${archivo}`, import.meta.url), 'utf8');
    for (const m of fuente.matchAll(/\bt\('([A-Za-z0-9_]+)'/g)) {
      if (!definidas.has(m[1])) faltan.push(`${archivo}: ${m[1]}`);
    }
    for (const m of fuente.matchAll(/data-i18n(?:-aria)?="([A-Za-z0-9_]+)"/g)) {
      if (!definidas.has(m[1])) faltan.push(`${archivo}: ${m[1]}`);
    }
  }
  afirma(faltan.length === 0, `claves usadas pero no definidas: ${faltan.join(', ')}`);
});

prueba('las unidades de mina concuerdan', () => {
  afirma(unitMinas(1) === 'mina', 'singular en español');
  afirma(unitMinas(5) === 'minas', 'plural en español');
});

prueba('t() interpola y sobrevive a claves desconocidas', () => {
  afirma(typeof t('play') === 'string' && t('play').length > 0, 'clave conocida');
  afirma(t('__no_existe__') === '__no_existe__', 'clave desconocida se devuelve tal cual');
});

process.stdout.write(`\n${pruebas} pruebas · ${fallos} fallos\n`);
process.exit(fallos === 0 ? 0 : 1);
