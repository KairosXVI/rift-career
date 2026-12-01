# Rift Career

Simulador de carrera de un **jugador** profesional de League of Legends, inspirado en el estilo de MyRiftManager. No llevas un equipo: eres el jugador. Entrenas, compras equipamiento, contratas staff, eliges tus campeones, negocias contratos y subes desde una academia hasta los Worlds.

Proyecto personal sin ánimo de lucro.

## Cómo jugar

Abre `index.html` desde un servidor web (GitHub Pages o, en local, `python3 -m http.server`). Abrir el archivo directamente con doble clic no funciona porque el juego carga sus datos con `fetch`.

### Modos
- **Fichaje de academia (2026, 16 años):** eliges entre tres ofertas de equipos de la liga de tu país.
- **Desde Hierro (2018, 10 años):** etapa amateur por meses. Sube en SoloQ y aprovecha los eventos hasta que te fiche una academia, normalmente entre los 14 y los 18 años. El mundo profesional usa las plantillas reales de 2026.

### Cada semana
- 4 acciones (5 si contratas un entrenador personal): entrenar un atributo, practicar un campeón, SoloQ, stream, descansar o cumplir con un patrocinador.
- Al avanzar se juega la jornada de todas las ligas. Todo se simula: draft, partida y estadísticas.

### Temporada
Pretemporada → Winter Split → Spring Split → MSI (y EMEA Masters para las ERL) → Summer Split → Worlds → mercado de fichajes. Cada split tiene 9 jornadas y playoffs a mejor de 5 con los 6 primeros. Al inicio de cada split sale un parche que cambia el meta.

- **MSI:** Play-In con dos grupos de doble eliminación (Bo3) y Bracket Stage de 8 equipos a doble eliminación (Bo5).
- **Worlds:** Play-In (4º de LCK contra 4º de LPL), fase suiza de 16 equipos y eliminatorias a Bo5.

### Avance rápido
Con un plan de entrenamiento (equilibrado, mecánicas, macro, mental, campeones, SoloQ o dinero) el juego hace tus acciones y avanza solo hasta que pasa algo importante: una decisión, una oferta, un momento clave o un título.

### Extras
Química con tus compañeros (sube con scrims y victorias, baja con peleas), First Stand y Esports World Cup, historia del mundo con palmarés y leyendas, carta de carrera descargable, Marcador completo de los 10 jugadores en cada partida, ranking mundial de jugadores y equipos, logros, patrocinadores por niveles (local, nacional, internacional y global), staff con tres niveles y experiencias de pago como bootcamps.

### Decisiones y minijuegos
- De vez en cuando llegan decisiones a **Mensajes** (exámenes, fiestas, entrevistas, peleas en el vestuario, propuestas turbias…). Siempre eliges entre 3 opciones y cada una tiene consecuencias reales.
- En los **momentos clave** (tu debut con un equipo, finales, partidos a vida o muerte) juegas un minijuego de habilidad. Tu puntuación decide el mapa decisivo de la serie (del 25 % al 85 % de opciones de ganarlo).
- Hay 12 minijuegos: último golpe, puntería, esquivar skillshots, reflejos de Flash, proteger al aliado, ojo al minimapa, robo con Smite, combo de habilidades (Q W E R), kiteo, ruta de jungla, congelar la oleada y elegir objetivo en una pelea. Salen más los de tu rol.
- **Minijuego al entrenar** (opcional, en Inicio): cada entrenamiento lanza un minijuego relacionado y tu nota multiplica lo que mejoras (de ×0,6 a ×1,6). Siempre puedes entrenar sin jugarlo.
- En Jugador ves tu **récord personal** de cada minijuego.

### Seguidores, streams y patrocinadores
- Cada stream te da seguidores en proporción a tu audiencia y dinero según tus seguidores: con 10 M de seguidores un stream ronda los 20.000 €.
- Con muchos seguidores las marcas compiten por ti: llegan varias ofertas a la vez y puedes **pedir más** (si hay otras marcas interesadas es más fácil que suban; si no, pueden retirarse). Tienes más huecos de patrocinio al pasar de 1 M y 5 M de seguidores.

### Vitrina, premios y resúmenes
- **Vitrina de trofeos** (Carrera → Vitrina): las 22 competiciones del juego (Worlds, MSI, EWC, First Stand, EMEA Masters y las 17 ligas) y los 9 premios individuales, cada uno con su trofeo, cuántas veces lo has ganado y en qué años.
- **Premios individuales** en pantalla grande, con seguidores según el premio: equipo ideal, MVP de liga, MVP del MSI, de First Stand y de las Worlds, novato del año, top 20 mundial y jugador del año.
- **Resumen de cada split** (puesto, números, MVP del split) y **resumen de temporada** en tres pantallas: competiciones, tus números y campeones, evolución, nota (S a D) y mejores jugadores del año.
- **Primas por título** en los contratos: elige entre equilibrado, más prima (menos sueldo, prima ×3) o todo fijo. Ligas ×1, First Stand y EWC ×2, MSI ×3, Worlds ×6.
- **Tú y las leyendas**: tu palmarés de Worlds y MSI comparado con los campeones reales hasta 2025 más lo que ganen en tu partida.
- **Salón de la fama**: al retirarte entras si tu carrera suma suficientes puntos, con ceremonia de ingreso.

### Apartado visual y sonido
- Ilustraciones de campeones (splash art de Riot) en la cabecera de Inicio, la carta de jugador, el informe de partido, las celebraciones y el final de carrera.
- Pantallas especiales al ganar un título, fichar por un equipo, subir de rango o debutar. Iconos de rol, de rango y de acciones; los paneles y partidos usan el color de cada equipo.
- Efectos de sonido (botón del altavoz arriba a la derecha para silenciarlos).

### Tu papel en el equipo
Según tu media frente a la de tus compañeros y el tiempo en el club eres promesa, titular, estrella, capitán o jugador franquicia. Cuanto más importante, más caso te hace el club: una petición de fichaje por temporada y, si eres franquicia y el equipo va mal, te consultan a quién fichar. Desde la pestaña Mundo puedes hablar con cualquier jugador para proponerle venir, preguntar si su club te quiere o hacer amistad.

### Mercado
Las ofertas de los clubes suelen llegar en pretemporada, durante el MSI y después de los Worlds, pero puedes ofrecerte a un equipo o aceptar una oferta en cualquier momento. Desde Mundo → Equipos y plantillas, o pulsando cualquier equipo, ves su plantilla y puedes hablar con sus jugadores. Si juegas en una academia (GIANTX Pride, KC Blue Stars, T1 Esports Academy…), su primer equipo te vigila y te pide con menos nivel del habitual. Puedes negociar el sueldo con 3 intentos dentro de un rango, o ofrecerte tú a cualquier equipo de las 17 ligas si cumples su nivel mínimo. Los extranjeros necesitan más nivel en Corea y China.

### Fin de la carrera
Puedes retirarte desde los 27 años. A partir de esa edad los atributos bajan cada año. Si pasas un año entero sin equipo, la carrera termina. Las carreras acabadas se guardan en el Salón de la fama.

### Patrimonio (final de carrera)
Con dinero puedes comprar inmuebles y negocios que pagan cada semana, invertir en fondos (indexado, startups o cripto) y comprar un club entero. Como dueño gestionas su caja, mejoras sus instalaciones y su cuerpo técnico, y fichas jugadores pagando traspasos.

### Partidas
Hay 3 espacios de guardado. En la versión de claude.ai las partidas se guardan también en tu cuenta (en la nube), así que puedes seguirlas desde cualquier dispositivo. Cada partida se guarda sola en su espacio después de cada acción. Desde la pestaña Partida puedes guardar una copia en otro espacio, exportarla a un archivo o importarla.

## Datos
- Plantillas y valoraciones (mecánica, macro, mentalidad) de 889 jugadores: MyRiftManager.
- Iconos de campeones: Riot Data Dragon.
- Logos de equipos: Leaguepedia.

`tools/fetch_assets.py` vuelve a descargarlo todo. `tools/headless.js` simula carreras completas sin interfaz para comprobar el equilibrio:

```bash
node tools/headless.js pro 6 good
```

League of Legends y sus campeones son marcas de Riot Games. Los logos pertenecen a sus equipos.
