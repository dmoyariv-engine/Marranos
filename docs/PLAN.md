# Plan de desarrollo — *MARRANOS: La Guerra de la Trufa*

Parte de la [investigación](INVESTIGACION.md) sobre *Marranos en Guerra*. Es un **sucesor espiritual**: mismo género
y mismas sensaciones, con mundo, nombres, textos, mapas, música y gráficos propios.

## 1. La idea en una frase

Un cerdo, un reloj y un mapa que quiere matarte: táctica por turnos con control directo, terreno que se rompe y mucha
mala leche, jugable en el navegador sin instalar nada.

## 2. El mundo

En el archipiélago de **Trufalia** ha aparecido una trufa negra del tamaño de una catedral. Ocho potencias porcinas
desembarcan «en defensa de la paz, la libertad y el aperitivo». Te recluta el **General Cochinillo**, el general más
joven, bajito y condecorado de la historia. Quien vende las bombas a los ocho bandos es siempre la misma empresa:
**Lobo Feroz, S. A.**

El humor apunta a la guerra, a la propaganda y a los que mandan, nunca a los pueblos. No hay sangre: los marranos se
hinchan y revientan en embutido, y dejan de lápida un jamón con su casco.

**Bandos:** Tercio Ibérico, Los Bacons de Su Majestad, Légion Jambon, Bratwurst Korps, Barbacoa Boys, Ejército
Cerdoviético, Reggimento Porchetta, División Carnitas y, como enemigo final, los lobos.

**Regiones:** Bellotania (dehesa), Cerdeña (costa), Jamonegro (montaña y trincheras), El Sahocico (desierto),
Puercoslovaquia (nieve) e Isla de la Gran Trufa (volcán).

## 3. Paridad con el original y mejoras

| Área | Original | Nuestra versión |
|---|---|---|
| Control | Giro de tanque | Relativo a la cámara; teclado y ratón, mando y táctil |
| Apuntado | A ciegas | Trayectoria dibujada, ayuda graduable, disparos a la cabeza |
| Terreno | Casi fijo | Cráteres en tiempo real, hielo que se rompe, zanjas con pala |
| Misiones | Siempre eliminar | Eliminar, destruir, proteger, resistir, llegar, rescatar, recoger, jefe final |
| Entorno | Agua, minas, barriles, bordes | Lo mismo, más viento, clima y reacciones en cadena |
| Clases | 4 ramas + oficiales; Leyenda inaccesible | 5 ramas (nueva: Asalto) y rango final alcanzable |
| Marranos | Nombre y clase | Además rasgo de carácter, estadísticas, epitafio y cementerio |
| Armas | ~40 | ~50 entre equivalentes y nuevas |
| Edificios | Refugios y tiendas | Casas de paja, madera y ladrillo con resistencia distinta |
| Vehículos | Tanque, anfibio, artillería, nido | Los mismos, mejor integrados |
| IA | Muy precisa y a veces inmóvil | Se mueve, usa el entorno y falla según la dificultad |
| Ritmo | Turnos de la IA lentos | Avance rápido y turnos de IA breves |
| Entre misiones | Cortos de vídeo | Portada de periódico según lo que ha pasado y noticiarios con el propio motor |
| Multijugador | Local | Local de 2 a 4 bandos con huecos para la IA; en línea como ampliación |
| Mapas | Generador con código | Igual, más reto diario con la misma semilla para todos |
| Accesibilidad | Ninguna | Iconos por bando, subtítulos, tamaño de texto, sin temblor, turnos más largos |

## 4. Reglas

- **Turno:** 45 s (graduable). El reloj no arranca hasta que te mueves. Se elige marrano, pero no el mismo dos veces
  seguidas; hay opción clásica por orden fijo.
- **Acción:** moverse libremente y un ataque. Después, 5 s para ponerse a salvo.
- **Fin del turno:** se resuelven explosiones, caídas y muertes antes de pasar al siguiente.
- **Agua:** nadar cansa y hace daño. En el mar abierto hay tiburones.
- **Estados:** veneno, sueño, locura, fuego y camuflaje.
- **Muerte en campaña:** los caídos pasan una misión en la bodega (si se les lleva antes, salen con media vida) o se pierden
  para siempre, según la opción elegida al empezar.
- **Medallas:** por ganar, por no perder a nadie y por un reto propio de cada misión. Pagan los ascensos.

### Clases

| Rama | Rango 1 | Rango 2 | Rango 3 | Seña |
|---|---|---|---|---|
| Artillería | Artillero | Bombardero | Pirotécnico | Explosivos a distancia |
| Ingenieros | Zapador | Ingeniero | Dinamitero | Minas, TNT, ve las minas ajenas |
| Inteligencia | Explorador | Francotirador | Espía | Oculto en el radar, camuflaje, robo |
| Sanidad | Sanitario | Médico | Cirujano | Curación y gases |
| Asalto | Paracaidista | Asaltante | Húsar | Velocidad, mochila cohete, cuerpo a cuerpo |

Todas convergen en los oficiales: **Comando → Héroe → Pata Negra**.

## 5. Tecnología

| Pieza | Elección | Motivo |
|---|---|---|
| Lenguaje | TypeScript | Tipos en un proyecto con muchos datos |
| 3D | Three.js (WebGL 2) | Funciona en cualquier navegador, móvil incluido |
| Interfaz | HTML y CSS sobre el lienzo | Texto nítido, accesible y adaptable |
| Sonido | Web Audio, todo sintetizado | Sin archivos ni licencias |
| Gráficos | Generados por código | Sin recursos ajenos y descarga pequeña |
| Construcción | Vite, en un solo HTML | Se abre con doble clic o se publica en cualquier sitio |
| Pruebas | Vitest y Playwright | Simulación sin gráficos y capturas reales |

### Estructura

```
src/core    matemáticas, azar con semilla, ruido
src/data    armas, clases, bandos, biomas, frases, logros
src/sim     simulación pura: terreno, físicas, armas, turnos, disparadores
src/ai      navegación y decisiones
src/maps    lenguaje de mapas, campaña, escaramuza y generador
src/render  terreno, agua, cielo, marranos, objetos, efectos, cámara
src/audio   efectos, música y voces
src/ui      menús y HUD
src/game    estados de la partida, controles, guardado
```

**Regla de oro:** `src/sim` y `src/ai` no conocen ni el navegador ni los gráficos. Avanzan a 60 pasos fijos por
segundo con azar controlado y emiten sucesos. Así se pueden jugar miles de turnos en las pruebas, y añadir juego en
línea o repeticiones no obliga a rehacer nada.

## 6. Hitos

| # | Hito | Se da por bueno cuando |
|---|---|---|
| 1 | Simulación | Dos bandos de IA terminan una batalla completa sin gráficos |
| 2 | Motor gráfico | Se ve y se maneja un marrano en un mapa que se rompe |
| 3 | Batalla completa | HUD, todas las armas, vehículos e IA jugando de principio a fin |
| 4 | Campaña | 27 misiones, instrucción, ascensos y guardado |
| 5 | Escaramuza | 2 a 4 bandos, generador de mapas y reto diario |
| 6 | Sonido y humor | Efectos, música, voces, periódico y noticiarios |
| 7 | Pulido | Equilibrado con simulaciones, rendimiento y accesibilidad |
| 8 | En línea | Partidas por enlace (ampliación, fuera de esta primera entrega) |

## 7. Pruebas

- **Unitarias:** terreno, trayectorias, daño, estados, turnos y disparadores.
- **De mapa:** cada misión se carga y se comprueba que los marranos aparecen en suelo firme y pueden moverse.
- **De batalla:** IA contra IA en todos los mapas; ninguna partida puede atascarse.
- **Visuales:** capturas en navegador de menús y batallas en varios tamaños de pantalla.

## 8. Riesgos

| Riesgo | Cómo se controla |
|---|---|
| Marca del original (Urbanscan) | Nada del original: ni nombre, ni textos, ni sonidos, ni mapas. Si algún día se vende, conviene revisar el nombre con un especialista |
| Rendimiento en móviles | Niveles de calidad y resolución adaptable |
| Alcance grande | Hitos jugables por separado; lo opcional va al final |
| Equilibrio de armas | Datos en una sola tabla y simulaciones masivas |
| Voces de calidad | Voces generadas con ElevenLabs para las frases de combate (`tools/guion.ts`, `reparto.json`, `cortar.py`, `empaquetar.py`); lo que no esté grabado se lee en el bocadillo, con un oink corto en combate |
