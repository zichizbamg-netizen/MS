# Mystery Souls

Mystery Souls es un motor de lucha 2D data-driven desarrollado para navegador. Usa datos JSON para organizar personajes, armas, escenarios, interfaz, IA y progreso de la campaña.

## Estado actual

- Temporada 1: **El caos y el sello final**, con nueve misiones.
- Selección de combatiente, apariencia y arma antes de cada misión.
- Combates locales en una sola pantalla contra una CPU.
- Modo de prueba en el laboratorio: duelo espejo de Zichiz contra CPU, con reintento sin tocar el progreso de campaña.
- El foco del prototipo es completar y validar a Zichiz; no se inicia el siguiente personaje hasta cerrar sus controles y sistemas fundamentales.
- Outfits desbloqueables mediante el progreso de la historia.
- Zona de descanso entre misiones y guardado local en `localStorage`.
- Selección libre de misiones disponibles desde el menú.
- La opción **Modo de prueba** del menú abre directamente el combate de laboratorio.
- En las pantallas principal, selección y resultado/descanso, usa **WASD** para recorrer las opciones y **F** para activarlas. En los campos de apariencia y arma, **W/S** cambia el valor.
- El recorrido del menú separa inicio, modo, historia/temporada-capítulos y selección de personaje; los capítulos no alcanzados permanecen bloqueados.
- Durante el combate, **Esc** abre/cierra la pausa; puedes reanudar, reiniciar el combate o salir al menú con **WASD + F**.
- Datos separados por personaje y por arma.
- Interfaz y valores de combate configurables mediante JSON.

La campaña termina actualmente con la misión **El filo del destino**, donde Zichiz Gold Armor o Yulis Gold Armor se enfrentan a Zichiz Corrupto.

## Abrir el juego rápido

Puedes jugar directamente en: **[Mystery Souls](https://zichizbamg-netizen.github.io/MS/)**

## Ejecutar

Sirve el repositorio con HTTP; los módulos JavaScript y los archivos JSON no deben cargarse desde `file://`.

```bash
python -m http.server 8000
```

Abre `http://localhost:8000`.

## Controles

| Acción | Tecla |
| --- | --- |
| Mover | `A` / `D` |
| Saltar | `W` |
| Bloquear / guardia | Mantener `S` |
| Ataque ligero | `F` |
| Ataque pesado | `G` |
| Ultimate | `H` |

El equipo seleccionado se mantiene fijo durante el combate. La guardia detiene el movimiento y orienta a Zichiz hacia el rival; bloquea ataques frontales y reduce su daño. Los ataques débiles y fuertes tienen animaciones y ventanas de impacto distintas. El Ultimate consume ki y muestra su esfera durante la carga. Puedes cambiar el arma y revisar el próximo enfrentamiento en los momentos de selección y descanso.

## Estructura del proyecto

```text
├── index.html                 # Entrada de la aplicación
├── ui/                        # Menús, selección, HUD y renderizado
├── engine/                    # Carga de datos, entrada, IA y coordinación
├── combat/                    # Mundo de combate, colisiones y lógica de pelea
├── camera/                    # Cámara 2D
├── save/                      # Guardado local de la campaña
├── characters/                # Datos principales de Zichiz y Yulis
├── weapons/                   # Weapon, moveset y frame data
├── stages/                    # Configuración del escenario y del motor
├── story/                     # Archivo de campañas
├── data/                      # Catálogo, roster de historia y configuraciones
├── assets/                    # Recursos multimedia previstos
└── MYSTERY_SOULS_DATABASE/    # Base estructurada de personajes y armas
```

## Datos y rutas

Los personajes jugables principales viven en `characters/<id>/` y se registran en `data/catalog.json`. El motor también puede cargar personajes secundarios y rivales desde `data/story_roster.json`.

- Campaña: `story/season_1.json`
- Catálogo: `data/catalog.json`
- Personajes de historia: `data/story_roster.json`
- Outfits: `data/story_outfits.json`
- Interfaz: `data/interface.json`
- IA: `data/ai.json`
- Motor y escenario: `stages/engine_config.json` y `stages/stage_1.json`

Las armas disponibles se agrupan en `weapons/<id>/` y cada una mantiene su configuración, movimientos, frame data, animaciones, efectos y sonidos. Los personajes mantienen sus estadísticas, transformaciones y Ultimate.

La base adicional `MYSTERY_SOULS_DATABASE/` conserva registros estructurados, transformaciones, sistemas de combate, esquemas JSON y plantillas para ampliar el juego.

## Arte y animación

La postura de reposo de Zichiz Normal usa la composición original `assets/characters/zichiz/normal.png` con una única escala uniforme. La Espada de Hierro se ancla a la mano y se dibuja sobre el cuerpo; el brazo que la sostiene se vuelve a dibujar encima de la espada. Para los demás estados se usan las piezas de `assets/characters/zichiz/parts.png` y los pivotes A/B de `characters/zichiz/rig.json`; ambas extremidades y las piernas se renderizan por capas, con profundidad según la dirección. Los otros outfits y personajes siguen con el placeholder mientras se valida visualmente a Zichiz.

El modo de prueba usa `assets/stages/practice_room.png` como escenario temporal. La escala de Zichiz Normal y sus cajas de combate se ajustan mediante `characters/zichiz/rig.json` y `data/story_outfits.json`.

La Espada de Hierro se dibuja en la mano cerrada de Zichiz Normal con el sprite transparente `assets/weapons/iron_sword.png`; su punto de agarre y la posición de la mano están configurados en `weapons/iron_sword/rig.json` y `characters/zichiz/rig.json`. El tamaño visual del personaje y la escala de sus cajas de combate se configuran por separado.

## Desarrollo

El código principal está organizado como módulos ES y consume JSON desde el navegador. Las rutas configuradas usan la raíz del proyecto, por lo que el servidor HTTP debe ejecutarse desde la raíz del repositorio.

Los archivos de imagen y audio pueden existir como referencias o recursos previstos y aún no representan contenido gráfico o sonoro final. Antes de publicar una versión completa se deben sustituir y probar los placeholders de Canvas y los valores temporales de combate.
