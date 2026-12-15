
export const ACTOS = [
  { id: 1, inicio: 0, nombreEs: 'alistamiento', nombreEn: 'enlistment', subEs: 'la carta y el juramento', subEn: 'the letter and the oath' },
  { id: 2, inicio: 6, nombreEs: 'el frente', nombreEn: 'the front', subEs: 'la zona minada', subEn: 'the mined zone' },
  { id: 3, inicio: 12, nombreEs: 'la operación', nombreEn: 'the operation', subEs: 'operación puente', subEn: 'operation bridge' },
  { id: 4, inicio: 18, nombreEs: 'el final del campo', nombreEn: 'the end of the field', subEs: 'la vuelta', subEn: 'the way back' },
];

export const NIVELES = [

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

export function nivelCampana(indice) {
  return NIVELES[indice] || null;
}

export function actoDe(indice) {
  const nivel = NIVELES[indice];
  return nivel ? ACTOS.find((a) => a.id === nivel.act) || null : null;
}

export function nombreNivel(indice, idioma) {
  const nivel = NIVELES[indice];
  if (!nivel) return '';
  return idioma === 'en' ? nivel.nombreEn : nivel.nombreEs;
}

export function historiaNivel(indice, idioma) {
  const nivel = NIVELES[indice];
  if (!nivel) return '';
  return idioma === 'en' ? nivel.historiaEn : nivel.historiaEs;
}

export function configNivel(indice) {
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

export function escenaNivel(indice, idioma = 'es') {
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
