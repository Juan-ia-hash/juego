# Mi primer día · Descubre tu futuro

RPG de orientación vocacional en español. En **Derecho** llegas a Ciudad Horizonte para investigar El expediente perdido. El caso anterior, El contrato del influencer, sigue disponible con su guardado propio. Medicina y Psicología se muestran como próximas experiencias.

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

## VocaQuest

La ruta principal abre el orientador. La entrevista, los favoritos y el diario se guardan en el navegador. En la pantalla de inicio, **Modo demostración** permite consultar los diez perfiles ficticios en una sesión separada de la aventura personal.

- `src/orientador/data/` contiene las copias originales de los CSV de Manantial.
- `src/orientador/csv.ts`, `model.ts` e `interview.ts` cargan los datos y construyen la ficha vocacional.
- `src/orientador/recommend.ts` implementa el servicio de demostración. `src/orientador/service.ts` define el contrato común y valida las respuestas de un transporte futuro.
- `src/orientador/bridge.ts` vincula la carrera oficial C21 (Derecho) con la misión del RPG. Las otras carreras pueden consultarse en el catálogo.
- Para probar solo el RPG, abre la ruta con `?juego=1`. Desde una misión iniciada en VocaQuest, usa el menú de pausa para guardar y regresar al diario.

La recomendación por reglas se ejecuta localmente. Para integrar un agente futuro, inyecta el transporte en `adaptAgent`, sustituye el mock y actualiza los textos que identifican la demostración.


## Plantilla de simulaciones V2.0

El [caso de Derecho](src/game/stories/expediente.json) describe los personajes, las escenas, los capítulos, las misiones, los objetos, las decisiones y los desenlaces. `campaign.ts` convierte esos datos en reglas de exploración, desbloqueos y progreso. Registra el cargador de cada caso en `availableCampaigns` con el ID oficial de su profesión. Las escenas del estudio y las conversaciones ilustradas se cargan al entrar por primera vez.

Pulsa **I** para abrir el inventario o **M** para consultar la misión. En móvil, usa **Expediente** y **Misiones**. VocaQuest enlaza los dos casos desde la ficha de Derecho. También puedes abrir el anterior directamente con `?juego=1&caso=original`.

Consulta [ARTE.md](ARTE.md) para ver la procedencia de los recursos visuales y las alternativas con licencia compatible.