# Investigación: «Marranos en Guerra» (*Hogs of War*, 2000)

Informe previo al diseño de nuestro juego. Recoge qué era el original, cómo funcionaba por dentro, qué le
gustó y qué le disgustó a la gente, y qué conclusiones sacamos. Los números entre corchetes remiten a las
[fuentes](#fuentes).

## 1. Ficha

| | |
|---|---|
| Título | *Hogs of War* · **Marranos en Guerra** (España) · *Frontschweine* (Alemania) |
| Estudio | Infogrames Sheffield House, antes Gremlin Interactive [1] |
| Editora | Infogrames |
| Plataformas | PlayStation (junio de 2000 en Europa, 29/09/2000 en EE. UU.) y Windows (03/11/2000) [1] |
| Género | Táctica por turnos en 3D con control directo en tercera persona |
| Jugadores | 1 a 4, solo en local |
| Contenido | Instrucción + 25 misiones, unas 40 armas y accesorios, 25 mapas multijugador y generador de mapas [2][3][4] |
| Nota media | 62/100 en Metacritic (PSX). De 9/10 en Eurogamer a 5,5 en GameSpot [1]; 6,5 en MeriStation [4] |

**Origen.** Empezó en 1997 como «un *Command & Conquer* con cerdos»; la influencia de *Worms* llegó porque el equipo
lo jugaba en los descansos [5]. La sátira bebe de *Blackadder Goes Forth* [1]. La primera versión era «lenta y
horrible» y estuvo a punto de cancelarse; la salvó un prototipo hecho con cubos, *Cubes of War*, que demostró que la
mecánica era divertida antes de tener gráficos [1].

**Doblaje español.** Se grabó en DL Multimedia (Madrid), con Abel Navarro como el General y Julio López Fonseca
como narrador, entre otros [6]. Es una contradicción con la Wikipedia en español, que dice que no hubo doblaje; la
base de datos de doblaje y las reseñas de la época apuntan a que sí. En inglés las voces eran de Rik Mayall y Marc
Silk [1].

**Situación actual.** La marca es de Urbanscan (el fundador de Gremlin, Ian Stewart), que prepara un remaster
oficial, *Lardcore*, para PS4 y PS5 [7]. Su Kickstarter de 2023 recaudó 47.478 £ de 150.000 £ [8]. Se retrasó de 2024 a 2025 y
en 2026 seguía sin publicarse [1][7].

## 2. Cómo se jugaba

- Equipos de cinco cerdos (tres en la primera misión) que alternan turnos. En cada turno se maneja **un solo cerdo, en
  tiempo real y contra reloj** [1][2].
- Se puede correr, saltar y nadar, pero **solo se dispara parado** [1].
- El tiempo por turno baja durante la campaña: 99 s, 60 s, 45 s, 30 s y hasta 15 s [2].
- Usar un arma acaba el turno, salvo excepciones: la primera mina, las manos sanadoras, robar y el *jetpack* [2].
- Al morir, el cerdo suelta una última frase y **explota**, dañando a quien tenga cerca [2].
- **El entorno mata**: agua, campos de minas, barriles, caídas y, sobre todo, el borde del mapa, que es muerte
  instantánea. Empujar al enemigo suele rendir más que dispararle [2].

### Clases y ascensos (un jugador)

Todos empiezan de Recluta (50 de vida: bayoneta, fusil y 3 granadas). Las medallas compran ascensos por cuatro ramas
que convergen en oficiales [2].

| Rama | Nivel 1 | Nivel 2 | Nivel 3 |
|---|---|---|---|
| **Artillería** | Artillero (75): bazuca infinito | Bombardero (90): + 3 morteros | Pirotécnico (120): + 5 morteros, 3 lanzallamas, 1 *airburst* |
| **Ingenieros** (ven las minas) | Zapador (80): escopeta, 3 minas, 1 TNT | Ingeniero (100): 2 TNT, 3 de metralla, suicidio | Saboteador (120): superescopeta, 3 TNT |
| **Espionaje** (no salen en el radar) | Explorador (75): gas, robar, esconderse | Francotirador (90): rifle de precisión, 2 robos | Espía (120): picana, TNT, 3 robos |
| **Médicos** | Ordenanza (60): 3 curas a mano | Médico (80): + dardos y balones de curación | Cirujano (120): + tranquilizante y ráfagas |

**Oficiales:** Comando (130), Héroe (150) y Leyenda (200). La Leyenda solo la usa la máquina en la misión final. Hay
además un rango «As» que se quedó sin usar en el código [2].

### Arsenal [2]

| Tipo | Armas (daño) |
|---|---|
| Cuerpo a cuerpo | Bayoneta (10), puño y cuchillo (15), espada (25), picana (25 y gran empuje) |
| De fuego | Pistola y fusil (20), ráfaga (3×15), ametralladora (11 balas de 20, en barrido), ametralladora pesada (40), escopeta (hasta 30), superescopeta (igual, con empuje enorme), rifle de precisión (40), tranquilizante (20 + pierde turno), lanzallamas (30), lanzacohetes (50) |
| Lanzables | Granada (30), de racimo (30 + 5×15), alto explosivo (60), metralla (30 + 10×20), rodante (40), gases: veneno (15 y 10 por turno), sueño (20) y locura (15 y echa a correr 10 s) |
| Pesadas | Bazuca (40), mortero (50 + 3×20, solo ángulo), *airburst* (40 + 5×20), *super airburst*, lanzagranadas (30), misil guiado (75) y buscador (40) |
| Colocables | Mina (20), mina antipersona (25 + 4×20), TNT (50), super TNT (200), suicidio (50), onda de choque (15 y empuje extremo) |
| Aéreas | Bombardeo (5×50) y lluvia de fuego (3 × 5 llamas de 25) |
| Apoyo | Manos sanadoras (20), dardo (40), balón medicinal (40 en área), autocuración (50), esconderse (absorbe 20), robar, *jetpack* y paracaídas a cualquier punto |

Los blindajes reducen a una quinta parte el daño de las armas de fuego.

### Vehículos y edificios [2]

| | Vida | Notas |
|---|---|---|
| Tanque / tanque anfibio | 150 | Bazuca infinito y 1 *airburst* o mortero; atropella por 20 |
| Camión / pato anfibio | 150 | Transporte; aparecen una sola vez y apenas sirven |
| Artillería | 200 | Seis obuses: largo alcance (60), media tonelada (100), minas, veneno, fuego y choque |
| Nido de ametralladora | 100 | 3 ráfagas pesadas y 3 lanzallamas |
| Refugio / tienda | 100 / 30 | Protegen |
| Tienda médica / hospital | 40 | Curan 50 por turno / curan del todo |

### Campaña [2]

Cinco regiones de cinco misiones, una por cada nación rival. Siempre se gana **eliminando a todos**; lo que cambia es
el planteamiento.

| Región | Misiones | Lo que introducen |
|---|---|---|
| Hogshead | 1-5 | Básico, puentes, trincheras y minas, puntos de entrega, islas |
| Saustralia | 6-10 | Asedio dentro de un campo de minas, nidos, espías disfrazados de árbol, refuerzos en paracaídas, artillería |
| Trotsville | 11-15 | Rescate, tanques en un oasis, cinco nidos en el hielo, proteger un edificio |
| Bellyopolis | 16-20 | Disputa de artillerías, enemigos que se curan, cinco espías ocultos, recinto químico, ocho cirujanos |
| Arstria | 21-24 | Oficiales, objetivo múltiple, cuatro Héroes, ocho enemigos con turnos de 15 s |
| Isle of Swill | 25 | Cinco Leyendas y agua envenenada |

- **Medallas:** una por victoria, otra por no perder a nadie, cinco por región y otras escondidas o ligadas a acciones.
- **Muerte casi permanente:** si en una misión caen tres cerdos, se pierde uno al azar; si caen cuatro, dos.
- **Entre regiones:** cortos satíricos imitando películas educativas de época.
- **Al terminar:** modo difícil y equipo secreto.

### Multijugador [2][3]

Supervivencia o combate a muerte, contra personas o máquina. Seis clases equilibradas aparte (Granadero, Artillero,
Zapador, Explorador, Ordenanza y Paracaidista). El generador ajusta masa de tierra, tema, minas, altura, vehículos,
simetría, cielo y suministros, y **da un código para repetir el mapa**.

### Controles [9]

Cruceta (giro tipo tanque), X dispara y carga la fuerza, □ salta, ○ arsenal, △ entra en vehículos, L1 cámara y puntería,
R1/R2 ángulo.

## 3. Qué funcionaba

1. **El humor y las voces**, lo más citado en todas las reseñas [1][4][10][11].
2. **El empuje como arma**: una TNT junto al agua o a un campo de minas vale más que un disparo.
3. **La progresión**: ver crecer a tus cerdos con nombre propio.
4. **El multijugador en el mismo sofá.**
5. **Una IA que parecía dudar y cambiar de idea.** Usaba A* y a veces se quedaba sin tiempo, lo que la hacía parecer
   humana [5].
6. **El trasfondo antibélico**: el final deja claro que la guerra no sirvió para nada [1][10].

## 4. Qué fallaba

| Problema | Fuente | Nuestra respuesta |
|---|---|---|
| Apuntar era adivinar: no se sabía dónde caería el proyectil | [10][11][12] | Trayectoria dibujada, ayuda graduable y marca del último disparo |
| Control de tanque | [7][13] | Movimiento relativo a la cámara con teclado y ratón, mando o táctil |
| La cámara no miraba hacia abajo | [14] | Cámara orbital libre y vista táctica |
| Terreno que apenas se rompía | [5] | Terreno totalmente deformable |
| Escenarios sosos y repetitivos | [1][4][10] | Biomas con identidad, clima y hora del día |
| Campaña monótona a partir de la quinta misión | [14] | Objetivos distintos: resistir, rescatar, recoger, llegar, proteger, derribar |
| La IA acertaba siempre y el jugador no | [10] | Error de puntería según dificultad |
| Turnos de la máquina lentos | [15] | Avance rápido y turnos de IA concisos |
| En PC la IA no caminaba y el juego no arranca en Windows moderno | [2][16] | Se juega en el navegador, sin instalar |
| Cerdos perdidos al azar | [2] | Regla opcional y clara |
| La Leyenda no se podía alcanzar | [2] | Rango final alcanzable |
| Estereotipos envejecidos. El propio jefe de programación no volvería a incluir al equipo japonés | [5] | Nos reímos de la guerra, no de los pueblos |

**Lo que más pide la comunidad** para un remaster: juego en línea, controles y puntería modernos, mapas nuevos, más
clases, logros y ayudas a la accesibilidad [7][8][13].

## 5. Conclusiones

1. **Sucesor espiritual, no copia.** Las mecánicas de un género son libres; el nombre, los personajes, las frases, la
   música grabada, los mapas y los modelos no. Todo lo nuestro es original o de dominio público.
2. **La base es buena y hay que conservarla**: un cerdo, un reloj y un entorno que mata.
3. **Se mejora en cuatro frentes**: apuntado y control, terreno destructible, variedad de misiones y ritmo.
4. **El humor es una mecánica**, no un adorno, y necesita voz propia.

El plan que sale de aquí está en [PLAN.md](PLAN.md).

## Fuentes

1. [Wikipedia: Hogs of War](https://en.wikipedia.org/wiki/Hogs_of_War) y [Marranos en guerra](https://es.wikipedia.org/wiki/Hogs_of_War)
2. [Hogs of War Wiki (Fandom)](https://hogsofwar.fandom.com/): fichas de armas, clases, edificios y misiones
3. [Fandom: Generated Maps](https://hogsofwar.fandom.com/wiki/Generated_Maps)
4. [Reseña de MeriStation, 28/06/2000, reproducida en Habtium](https://habtium.es/forum/topic/49469)
5. [GamesRadar / Play: entrevista a Jacob Habgood](https://www.gamesradar.com/23-years-later-hogs-of-war-remains-an-unlikely-turn-based-classic-from-the-ps1-era/)
6. [DoblajeVideojuegos: Marranos en guerra](https://www.doblajevideojuegos.es/doblaje/21006)
7. [Steam: anuncio del remaster y comentarios](https://steamcommunity.com/app/389900/discussions/0/601906153570439564/) y [hogsofwar.org: opciones nuevas](https://www.hogsofwar.org/post/lardcore-brings-new-game-control-settings-to-the-battlefield)
8. [GameRant: qué pasó con el Kickstarter](https://gamerant.com/hogs-of-war-kickstarter-struggles-stretch-goals-explained/)
9. [PSX Datacenter: controles y códigos](https://psxdatacenter.com/games/P/H/SLES-02769.html)
10. [kresnik258gaming: análisis](https://kresnik258gaming.wordpress.com/2018/11/09/ps1-hogs-of-war-review/)
11. [HonestGamers: análisis](http://www.honestgamers.com/2070/playstation/hogs-of-war/review.html)
12. [3rd-strike: análisis retro](https://3rd-strike.com/danger-in-the-trenches-hogs-of-war-playstation-1/)
13. [Retro Dodo: entrevista a Owen Mason-Burns](https://retrododo.com/hogs-of-war-lardcore-developer-interview/)
14. Resumen de reseñas de GameSpot y MobyGames obtenido en buscador; las páginas no admiten lectura automática
15. [Foro SpineCard: Marranos en guerra](https://foro.spinecard.com/t/marranos-en-guerra-ps1/17865?page=3)
16. [Steam: reseñas de la versión de PC](https://steamcommunity.com/app/389900/reviews/?browsefilter=toprated)

GameFAQs, StrategyWiki, TCRF y la página del Kickstarter rechazan la lectura automática, así que no se han consultado
directamente. La ficha de misiones de Fandom reproduce en parte la guía de StrategyWiki.
