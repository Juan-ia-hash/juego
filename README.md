# Mi primer día · Descubre tu futuro

RPG de orientación vocacional en español. En **Derecho** empiezas en una calle de Lima, entrevistas a un cliente, revisas cuatro documentos y negocias el primer caso de tu personaje. Medicina y Psicología se muestran como próximas experiencias.

## Ejecutar en Windows PowerShell

Requiere Node.js 22.12+ y npm.

```powershell
npm.cmd ci
npm.cmd run dev
```

Abre la dirección que Vite muestre junto a `Local`. En macOS y Linux usa `npm` en lugar de `npm.cmd`.

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

La compilación genera `dist/`, que puede servirse con un alojamiento estático. El juego funciona en Canvas 2D y guarda una partida y los ajustes de sonido en LocalStorage.

## Controles

| Tecla | Acción |
| --- | --- |
| WASD o flechas | Caminar |
| E, Z o Enter | Interactuar y continuar |
| Flechas y Enter | Navegar y confirmar una respuesta |
| 1, 2 o 3 | Elegir respuesta directamente |
| I | Abrir el expediente |
| Escape | Pausa o volver |

En pantalla táctil se muestran la cruceta y los botones del juego. Los menús y las respuestas también se pueden pulsar con ratón. Usa un alias ficticio para tu protagonista.

## Código y recursos

| Módulo | Responsabilidad |
| --- | --- |
| `src/main.ts`, `src/game/Rpg.ts` | Inicio de Phaser a 480 × 320, menús, controles, transiciones y HUD. |
| `src/game/world.ts`, `floor.ts`, `officeArt.ts`, `streets.ts` | Movimiento, colisiones, cámara y mapas. |
| `src/game/sprites.ts`, `cinematics.ts`, `panels.ts` | Sprites, escenas de conversación y marcos con dibujo procedural original. |
| `src/game/derecho.ts` | Personajes, expedientes, misiones y nodos narrativos de Derecho. |
| `src/game/professions.ts` | Catálogo y selección de profesiones. |
| `src/game/state.ts` | Estado narrativo, reglas de resolución, inventario y guardado. |
| `src/game/audio.ts` | Música y efectos originales, sintetizados con Web Audio. |

Para añadir una profesión, crea un módulo de datos equivalente a `derecho.ts`, define sus mapas e interacciones, y conecta sus datos a la entrada correspondiente del catálogo. La experiencia usa diálogos preescritos y un caso ficticio.
