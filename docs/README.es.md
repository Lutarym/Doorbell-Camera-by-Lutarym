# Doorbell Camera Card by Lutarym

[English](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/README.md) | [Deutsch](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.de.md) | [Français](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.fr.md) | **Español** | [日本語](https://github.com/Lutarym/Doorbell-Camera-by-Lutarym/blob/main/docs/README.ja.md)

Versión: 1.4.0

![Doorbell Camera Card by Lutarym](Doorbell.png)

Una tarjeta Lovelace para Home Assistant que muestra cuándo han llamado al timbre, con la imagen de la cámara de cada visita en un fichero giratorio en 3D, como los antiguos ficheros telefónicos de escritorio. Cuando alguien llama, abre la imagen en directo de la cámara a pantalla completa.

## Funciones

- Muestra las últimas 30 visitas como fichas en un eje horizontal, en 3D real, con la más reciente delante
- Las fichas se pasan hacia arriba y hacia abajo: deslizando con el dedo, arrastrando con el ratón, con la rueda del ratón, los botones de flecha o las teclas de flecha. La ficha delantera se abate hacia abajo y aparece la siguiente
- Cada ficha tiene una pestaña con la hora. Al tocar una pestaña se pasa directamente a esa ficha
- Al tocar la ficha delantera se abre su imagen a pantalla completa. Se cierra al tocarla de nuevo, con la X o con la tecla Escape
- A pantalla completa, desliza a la izquierda o a la derecha para ver visitas anteriores y posteriores
- Se adapta al ancho y al alto de la tarjeta, también en la vista de secciones
- Tras un minuto sin uso, el fichero vuelve a la visita más reciente
- Al tocar el icono del reloj se abre el historial con todas las visitas del último día, semana, mes o año
- Abre la imagen en directo de la cámara a pantalla completa cuando suena el timbre, con duración configurable
- Cada visita muestra la hora, el día y la imagen guardada de la cámara (las imágenes requieren la integración indicada abajo)
- Configuración completa en el editor visual de tarjetas
- Contiene solo código propio: sin bibliotecas, fuentes ni archivos externos

## Fotos

Para guardar una foto de la cámara en cada llamada, instala la integración [Event Snapshot Recorder by Lutarym](https://github.com/Lutarym/Event-Snapshot-Recorder-by-Lutarym) y configúrala para la misma entidad del timbre. La tarjeta la detecta automáticamente. Con la integración, el historial también se conserva durante un año, sin depender de los ajustes del recorder.

## Instalación

### HACS (repositorio personalizado)

1. Abre HACS en Home Assistant.
2. Abre el menú (tres puntos, arriba a la derecha) y elige **Repositorios personalizados**.
3. Añade la URL `https://github.com/Lutarym/Doorbell-Camera-by-Lutarym` y selecciona el tipo **Panel de control**.
4. Busca **Doorbell Camera Card by Lutarym** y descarga la tarjeta.
5. Recarga el navegador.

### Instalación manual

1. Copia `dist/doorbell-camera-card-by-lutarym.js` en `/config/www/`.
2. Ve a **Configuración > Paneles de control > Recursos** y añade `/local/doorbell-camera-card-by-lutarym.js?v=1.4.0` como **Módulo JavaScript**.
3. Recarga el navegador.

## Actualización

Con HACS, instala la actualización ofrecida y recarga el navegador. Si la instalaste manualmente, reemplaza el archivo y pon la nueva versión después de `?v=` en el recurso, para que el navegador no use el archivo antiguo.

## Configuración

Edita tu panel de control, elige **Añadir tarjeta** y selecciona **Doorbell Camera Card by Lutarym**. Todas las opciones se pueden ajustar en el editor visual. La tarjeta y su editor están disponibles en alemán, inglés, francés y japonés, según el idioma de Home Assistant. En español se muestran en inglés, por eso la tabla incluye los nombres de los campos en inglés.

| Opción | Campo en el editor | Obligatorio | Predeterminado | Descripción |
| --- | --- | --- | --- | --- |
| `name` | Card name | no | `Doorbell Camera Card by Lutarym` | Nombre que aparece a pantalla completa y en el historial. El nombre predeterminado no se muestra |
| `entity` | Doorbell entity | sí |  | Entidad del timbre (`binary_sensor` o `event`) |
| `camera_entity` | Camera entity | no |  | Entidad de la cámara que se muestra a pantalla completa |
| `duration` | Camera image display time (seconds) | no | `30` | Duración de la imagen de la cámara en segundos (de 1 a 600) |

### Ejemplo en YAML

```yaml
type: custom:doorbell-camera-card-by-lutarym
name: Doorbell Camera Card by Lutarym
entity: binary_sensor.doorbell
camera_entity: camera.front_door
duration: 30
```

## Notas

- En las entidades `binary_sensor` y similares, solo el cambio a `on` cuenta como llamada.
- En las entidades `event` decide el tipo de evento: si la entidad ofrece un tipo de timbre (por ejemplo, `ring`), solo cuenta ese. En caso contrario, se ignoran las liberaciones del botón y las detecciones (por ejemplo, `released`, `motion`).
- La pantalla completa solo aparece en los dispositivos que tienen abierto el panel con esta tarjeta, y solo durante los 30 segundos posteriores a la llamada. El reloj del dispositivo debe estar en hora.
- Las llamadas perdidas mientras el dispositivo estaba sin conexión o había otra vista abierta se añaden después a la lista.
- Si la cámara no está disponible, la pantalla completa muestra un mensaje en lugar de la imagen.
- Las llamadas se cargan del historial de Home Assistant, hasta 365 días atrás.
- Sin la integración, los datos proceden del recorder, que por defecto solo conserva 10 días. Para ver un mes o un año completo, aumenta `purge_keep_days` en la configuración del recorder.
- Si no hay imagen guardada, la visita aparece como una tarjeta con una campana, la hora y el día. El fichero sigue siendo tridimensional.
- Deslizar o usar la rueda del ratón sobre las fichas pasa las fichas. Junto a las fichas, y al llegar al principio o al final del fichero, el mismo gesto desplaza el panel.
- Si el dispositivo tiene activado el movimiento reducido, el fichero sigue siendo tridimensional y se puede hojear, pero sin animación.
- La tarjeta siempre tiene un fondo oscuro, sea cual sea el tema de Home Assistant.

## Licencia

GNU General Public License v3.0 (GPL-3.0), consulta [LICENSE](../LICENSE).
