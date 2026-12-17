# minesweeper

Buscaminas para navegador, sin dependencias. Interfaz en español e inglés; ratón, teclado, táctil y mando.

![Captura de una partida en curso](screenshots/gameplay.png)

## modos

| dificultad | tablero | minas |
| --- | --- | ---: |
| principiante | 9 × 9 | 10 |
| intermedio | 16 × 16 | 40 |
| experto | 30 × 16 | 99 |
| maestro | 30 × 20 | 150 |
| pesadilla | 30 × 24 | 210 |
| hard | 16 × 16 | 80 + reglas especiales |
| personalizada | 5 × 5 a 24 × 30 | 1–85 % |

El selector general solo muestra las dificultades disponibles. Al abrir una dificultad aparece su menú individual con una partida en miniatura en vivo, detalles del tablero y acceso a los modificadores; la primera dificultad también conserva su propia preview. Hard reemplaza la dificultad «-» y queda como única dificultad final especial; no hay una segunda variante Void. El editor personalizado ofrece tres plantillas, ajuste continuo de minas y una vista previa del campo; sus controles se bloquean al llegar a los límites.

Las dificultades fijas y Hard guardan récords independientes. El primer clic normal siempre es seguro y abre una zona libre alrededor.

Los modificadores solo aparecen dentro de los menús individuales de dificultad. Se eligen antes de empezar; el botón **Empezar** inicia directamente la partida, sin una pantalla de confirmación intermedia. Se desbloquean al superar su requisito; Sobrecarga requiere ganar Hard. Las partidas combinadas no alteran récords clásicos. La miniatura automática reinicia solo la dificultad que está mostrando si el robot pierde.

- **primer clic** — desactiva la protección del primer movimiento.
- **sin acordes** — no permite abrir vecinos desde una casilla numerada.
- **sin banderas** — desactiva las banderas.
- **cuenta atrás** — ocho minutos desde el primer movimiento; perderás al llegar a cero.
- **campo denso** — 80 minas en 16 × 16 y sin acordes.
- **hierro** — sin protección en el primer clic y sin banderas.
- **sobrecarga** — tablero maestro, cinco minutos y sin acordes.
**Hard** es la dificultad final especial: reúne las siete reglas en un campo denso de 16 × 16, sin protección, sin acordes, sin banderas y con cinco minutos. Suena `HardMod.ogg` en bucle y se desbloquea al superar Pesadilla.

La intro de Hard ocupa la pantalla completa, no muestra controles y se puede saltar con Escape, Enter o un toque. Se puede desactivar en ajustes. Los modos modificados usan `WinMod.ogg` y `DeathMod.ogg` al terminar; no guardan récords clásicos.

## campaña

La Treinta es una campaña de 30 niveles en cuatro actos. Se desbloquean en orden y combinan viñetas ilustradas con diálogos breves. El progreso y los mejores tiempos se guardan localmente.

## controles

| acción | teclado | ratón / táctil / mando |
| --- | --- | --- |
| mover | flechas o WASD | — / cruceta o stick |
| abrir | espacio o Enter | clic izquierdo / tocar / A |
| bandera | F | clic derecho / mantener / B |
| acorde | X | clic central / tocar número servido / X |
| reiniciar | R | — / Y |
| pausa | P o Escape | Start |

## desarrollo

```sh
node tools/build.mjs
node tools/check.mjs
node tools/smoke.mjs
node serve.mjs 8123
```

Para una vista local con todos los desbloqueos de prueba activados (solo al usar este servidor):

```sh
MINESWEEPER_PREVIEW_COMPLETA=1 node serve.mjs 8123
```

`minesweeper.js` se genera desde `js/`; no editarlo a mano.
