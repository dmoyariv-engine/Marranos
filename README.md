# MARRANOS: La Guerra de la Trufa

Juego de tácticas por turnos en 3D para el navegador. Ocho ejércitos de cerdos se pelean por la trufa negra del
archipiélago de Trufalia. Es un sucesor espiritual de *Marranos en Guerra* (2000), hecho desde cero: comparte género y
humor, pero no usa sus nombres, textos, mapas, gráficos ni sonidos.

## Jugar

```bash
npm install
npm run dev       # servidor de desarrollo
npm run build     # deja el juego entero en dist/index.html
```

`dist/index.html` es un único fichero sin dependencias: se abre con doble clic o se sube a cualquier alojamiento. Hace
falta un navegador con WebGL 2.

## Qué trae

- **Campaña** de 27 misiones en seis regiones, con instrucción, ascensos, medallas y tres dificultades.
- **Escaramuza** con generador de mapas y código para compartirlos, contra la máquina o por turnos en el mismo equipo.
- **Batalla del día**, igual para todo el mundo.
- **Terreno que se rompe**, edificios que caen, tanques, anfibios, artillería, clima y agua que ahoga.
- **Teclado y ratón, mando y pantalla táctil.**
- Todo el arte, la música y los sonidos se generan con código al vuelo.

## Controles básicos

| Acción | Teclado y ratón |
|---|---|
| Moverse / saltar | WASD o flechas / Espacio |
| Apuntar / disparar | Ratón / botón izquierdo (mantener da potencia) |
| Armas | Q o Tab |
| Cambiar de marrano | C (antes de moverse) |
| Subir a un vehículo | E |
| Mapa | M |
| Pausa y ayuda | Esc |

## El código

| Carpeta | Contenido |
|---|---|
| `src/sim` | Simulación sin gráficos: terreno, física, armas, turnos, vehículos y objetivos |
| `src/ai` | La IA: camina, busca posición, calcula tiros y conduce |
| `src/campaign`, `src/maps` | Misiones y mapas, hechos a mano o generados |
| `src/render`, `src/audio`, `src/ui` | Imagen, sonido e interfaz |
| `src/game` | Pantallas, partida guardada y progreso |

```bash
npm test                                   # pruebas
npx tsx scripts/campaign.ts 1/1 5 1        # la IA juega la campaña: parte, partidas y dificultad (0 a 2)
```

El origen de cada decisión está en [docs/INVESTIGACION.md](docs/INVESTIGACION.md) y [docs/PLAN.md](docs/PLAN.md).

## App de Android

La carpeta `android/` envuelve el juego con [Capacitor](https://capacitorjs.com). Hace falta el SDK de Android (plataforma 36) y Java 21.

```bash
npm run android                          # compila el juego y lo copia a la app
cd android && ./gradlew assembleRelease  # deja un APK sin firmar en app/build/outputs/apk/release
```

El APK se firma aparte con `apksigner`; la clave no está en el repositorio. El identificador `com.trufalia.prueba` es provisional: hay que elegir el definitivo antes de subirla a una tienda, porque después no se puede cambiar.

## Voces

Las frases de combate grabadas están generadas con [ElevenLabs](https://elevenlabs.io) y viven en `src/audio/voces`. Se hicieron con una cuenta gratuita: antes de cualquier uso comercial hay que revisar su licencia. Los ejércitos sin grabar gruñen.
