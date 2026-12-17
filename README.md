# Mystery Souls

Mystery Souls es un motor de lucha 2D data-driven desarrollado para navegador. Usa datos JSON para organizar personajes, armas, escenarios, interfaz, IA y progreso de la campaña.

## Estado actual

- Temporada 1: **El caos y el sello final**, con nueve misiones.
- Selección de combatiente, apariencia y arma antes de cada misión.
- Combates locales en una sola pantalla contra una CPU.
- Outfits desbloqueables mediante el progreso de la historia.
- Zona de descanso entre misiones y guardado local en `localStorage`.
- Selección libre de misiones disponibles desde el menú.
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
| Bloquear | `S` |
| Ataque ligero | `F` |
| Ataque pesado | `G` |
| Ultimate | `H` |

El equipo seleccionado se mantiene fijo durante el combate. Puedes cambiar el arma y revisar el próximo enfrentamiento en los momentos de selección y descanso.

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

Zichiz usa un rig 2D de Canvas con las piezas de `assets/characters/zichiz/parts.png`. Los recortes y puntos de articulación se configuran en `characters/zichiz/rig.json`; el renderer los anima según el estado de combate. Sus outfits recolorean la ropa sin alterar la piel ni el cabello. Los demás personajes siguen usando el placeholder hasta que tengan sprites propios.

## Desarrollo

El código principal está organizado como módulos ES y consume JSON desde el navegador. Las rutas configuradas usan la raíz del proyecto, por lo que el servidor HTTP debe ejecutarse desde la raíz del repositorio.

Los archivos de imagen y audio pueden existir como referencias o recursos previstos y aún no representan contenido gráfico o sonoro final. Antes de publicar una versión completa se deben sustituir y probar los placeholders de Canvas y los valores temporales de combate.
