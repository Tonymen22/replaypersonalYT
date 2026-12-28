# REPLAY · Spotify y YouTube

[**Abrir REPLAY**](https://tonymen22.github.io/replaypersonalYT/) · [Mi música](https://tonymen22.github.io/replaypersonalYT/spotify.html) · [Mis videos](https://tonymen22.github.io/replaypersonalYT/youtube.html)

¿Qué canción escuchabas hace cinco años? ¿Cuál fue el primer canal que aparece en tu historial? REPLAY convierte tus descargas de Spotify y YouTube en historias, rankings y recuerdos por año. Funciona en el navegador del teléfono y de la computadora.

**Para probarlo ahora**, elige una plataforma y pulsa **Ver un ejemplo**. Las dos demos usan datos ficticios. Cuando tengas tu descarga, pulsa **Usar mi archivo** y luego **Elegir mi archivo**.

## Guía rápida

1. Descarga tu historial siguiendo los pasos de Spotify o YouTube que aparecen abajo.
2. Abre [REPLAY](https://tonymen22.github.io/replaypersonalYT/), elige la plataforma y pulsa **Elegir mi archivo**. Selecciona el ZIP tal como lo recibiste.
3. Avanza con **Siguiente**. Cambia **Todos los años** por un año concreto para ver su resumen. Puedes ajustar la zona horaria en **Horario**.
4. Para compartir solo una tarjeta, pulsa **Guardar o compartir**. Revisa su contenido antes de enviarla. Dependiendo del navegador, se abrirá el menú de compartir o se descargará una imagen PNG.
5. Pulsa **Cerrar resumen** para limpiar la sesión. Tu descarga original se conserva.

> Para compartir la experiencia con amigos, envíales el [enlace de REPLAY](https://tonymen22.github.io/replaypersonalYT/). Cada persona abre su propio archivo.

### Spotify

1. Entra en [Privacidad de tu cuenta de Spotify](https://www.spotify.com/account/privacy/).
2. En el apartado para descargar tus datos, solicita el **historial de reproducción ampliado**. Confirma la solicitud si recibes un correo.
3. Cuando Spotify te avise, descarga el ZIP y ábrelo en [Mi música](https://tonymen22.github.io/replaypersonalYT/spotify.html). También puedes seleccionar juntos los JSON de historial ya extraídos.

El historial básico puede incluir menos meses y carecer de datos sobre álbumes, saltos y finales de canciones. Para explorar varios años, usa el ampliado.

### YouTube

1. En [Google Takeout](https://takeout.google.com/), pulsa **Desmarcar todo** y marca **YouTube y YouTube Music**.
2. En los datos incluidos, deja solo **Historial**. En **Varios formatos**, elige **JSON** para el historial.
3. Pulsa **Siguiente paso**, elige una exportación en ZIP y descárgala cuando esté lista.
4. Ábrela en [Mis videos](https://tonymen22.github.io/replaypersonalYT/youtube.html). También puedes elegir los JSON de reproducciones y búsquedas, juntos o por separado.

## Qué puedes descubrir

| Vista               | Spotify                                                                                                                                                                                  | YouTube                                                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Resumen             | Minutos, horas, días, primera canción disponible, artista y canción favoritos, artista más constante, día más intenso, repeticiones en un día, racha, regresos y saltos cuando hay datos | Primera reproducción disponible, videos distintos, canal favorito, repeticiones, racha, día más activo, hora punta y búsquedas |
| Clasificaciones     | Canciones, artistas y álbumes por tiempo o escuchas, canciones más saltadas y siempre terminadas. Puedes explorar más allá del top 100                                                   | Canales, videos y búsquedas por frecuencia. Elige un resultado para ver el detalle                                             |
| A través del tiempo | **Hábitos** muestra un mapa semanal, la hora punta y totales mensuales. **Épocas** compara el top 3 de cada año, los cambios de artistas y las canciones que dejaste de escuchar         | Gráficas por año o por mes en la primera tarjeta del resumen                                                                   |
| Recuerdos           | Escuchas del mismo día y mes de años anteriores, con destacados a 1, 3, 5 y 10 años                                                                                                      | Videos de ese día y mes en los años seleccionados                                                                              |
| Historial           | Música, pódcasts, audiolibros, otras entradas y reproducciones sin tiempo. Busca títulos, artistas, álbumes o fechas                                                                     | Reproducciones, búsquedas, publicidad y otras acciones con su detalle original                                                 |

## Cómo interpretar las cifras

- Los resultados cubren únicamente los datos disponibles. No se reconstruyen períodos eliminados, pausados o ausentes. Los cálculos propios pueden diferir de los resúmenes oficiales.
- Spotify aporta la hora de fin y el tiempo reproducido en milisegundos. Cada canción con tiempo positivo cuenta una vez, incluso si la escucha fue breve. El resumen musical excluye otros contenidos y las entradas sin tiempo. Puedes consultar su duración en Historial.
- El lector revisa los JSON de audio y video según sus campos. Identifica canciones por URI y, si falta, por título y artista. Agrupa álbumes por nombre y artista. Las coincidencias de hora, duración e identificador entre archivos de Spotify se cuentan una vez. Las entradas sin fecha o duración válidas se omiten y se indica la cantidad.
- Los saltos usan la señal `skipped`. **Siempre completas** exige un mínimo de tres escuchas, todas con `reason_end` igual a `trackdone` y sin saltos marcados. La constancia se mide por meses distintos. Un regreso exige al menos 365 días entre escuchas. Las canciones olvidadas suman tres o más escuchas y un año de ausencia respecto a la última canción del archivo.
- **Épocas** y **Recuerdos** de Spotify recorren todos los años. El mapa muestra franjas de tres horas en pantallas pequeñas y de una hora en escritorio. La hora punta siempre se calcula por hora.
- YouTube cuenta las apariciones con identificador de video, incluidas las parciales o automáticas. Separa anuncios identificables y conserva la actividad de ambos historiales aunque se solapen. Takeout no indica cuántos minutos viste.

## Privacidad

El navegador lee los archivos en memoria. REPLAY no envía el historial a un servidor, no requiere una cuenta propia y no utiliza analítica ni almacenamiento persistente. Las ilustraciones se generan localmente. Los enlaces externos abren el servicio correspondiente. Solo se crea una imagen de los resultados al pedirla.

El ZIP puede contener información personal. Mantenlo fuera del repositorio. Las reglas de Git excluyen ZIP, JSON y carpetas de exportación habituales.

## Si el archivo no abre

- **En el teléfono**, busca el ZIP en Descargas o en la app Archivos. Si el navegador no lo descomprime, extrae su contenido y selecciona los JSON del historial.
- **Spotify** reconoce archivos como `Streaming_History_Audio_2024.json`, `Streaming_History_Video_2024.json` y `StreamingHistory_music_0.json`. Selecciona una sola copia de cada período.
- **YouTube** requiere el historial en JSON. Si recibiste HTML, repite la exportación con el formato indicado.
- El límite de los JSON seleccionados es de 320 MiB sin comprimir por sesión. En teléfonos con poca memoria, prueba con menos años. Para ZIP cifrados, ZIP64 o compresión incompatible, extrae primero los JSON. Usa una versión reciente de tu navegador.

## Desarrollo y publicación

Sitio estático en HTML, CSS y JavaScript. No requiere compilación, claves de API, dependencias externas ni base de datos.

Desde la raíz del proyecto, inicia un servidor local con Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Abre [localhost:8000](http://localhost:8000). Para ejecutar las pruebas de Spotify con datos inventados, usa Node.js 22 o posterior.

```sh
node --test tests/music.test.cjs
```

| Archivos                                 | Responsabilidad                                           |
| ---------------------------------------- | --------------------------------------------------------- |
| `index.html`, `menu.js`                  | Inicio y ayuda                                            |
| `spotify.html`, `music.js`, `spotify.js` | Lectura, estadísticas e interfaz musical                  |
| `youtube.html`, `app.js`                 | Lectura y exploración de Takeout                          |
| `archive.js`, `share.js`                 | Extracción de archivos y tarjetas PNG                     |
| `styles.css`, `replay.css`               | Componentes compartidos, ilustraciones y diseño adaptable |

En [Settings → Pages](https://github.com/Tonymen22/replaypersonalYT/settings/pages), selecciona **Deploy from a branch**, rama `main` y carpeta `/ (root)`. Los enlaces relativos permiten servir el proyecto bajo la ruta actual. Comprueba ambas demos tras publicar.

Proyecto independiente, sin afiliación con Spotify, YouTube ni Google.
