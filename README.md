# REPLAY · YouTube Edition

Convierte tu historial de YouTube en un resumen interactivo por año o de toda tu cuenta. Explora tus canales favoritos, tus videos más repetidos y las búsquedas que marcaron cada etapa. Para probarlo sin archivos, pulsa **Probar con datos ficticios**.

## Cómo obtener tu historial

1. Entra en [Google Takeout](https://takeout.google.com/) con la cuenta que usas en YouTube.
2. Desmarca todo y selecciona **YouTube y YouTube Music**.
3. En los datos incluidos, elige **Historial**. En **Varios formatos**, cambia Historial a **JSON**.
4. Crea una exportación en ZIP y descarga el archivo cuando esté listo.
5. En REPLAY, pulsa **Elegir ZIP o JSON de Takeout**. Selecciona el ZIP o los JSON de reproducciones y búsquedas. Puedes cargar uno solo si solo te interesa esa parte.

En iPhone, busca la descarga en **Archivos**. Si el navegador no logra abrir el ZIP, tócalo en Archivos para extraerlo y selecciona los JSON de historial. El límite combinado de los JSON es de 320 MB sin comprimir. La capacidad efectiva depende de la memoria del dispositivo.

## Explora tus datos

- **Resumen** presenta tarjetas con tu primer video disponible, racha más larga, hora más activa y principales canales.
- **Canales, Videos y Búsquedas** muestran los resultados por frecuencia y permiten buscar y abrir el detalle de cada resultado.
- **Recuerdos** reúne los videos de un mismo día y mes a través de los años.
- **Historial** conserva la actividad original y permite consultar por separado las reproducciones, búsquedas, publicidad y otras acciones.

La zona horaria inicial es Guatemala. Puedes cambiarla a UTC o a la zona del dispositivo. El filtro de año usa la zona seleccionada.

Cada aparición de un video identificado en el historial cuenta como una reproducción, incluso si fue parcial o automática. Los anuncios identificados se excluyen del resumen. Takeout no incluye el tiempo exacto de visualización. Los datos disponibles dependen del historial que Google haya conservado. Algunos videos pueden carecer de título o canal.

## Privacidad

El navegador procesa los archivos en memoria. REPLAY no envía tu historial a ningún servidor, ni usa cuentas, analítica o almacenamiento persistente. **Salir y borrar** limpia la sesión de la aplicación. Los enlaces a videos abren YouTube.

Comparte la dirección de la aplicación y conserva tu ZIP en tu dispositivo. Los archivos ZIP y JSON están excluidos de Git mediante las reglas de este repositorio.

## Ejecutar en tu equipo

Con Python 3, ejecuta desde la raíz del proyecto.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Abre [localhost:8000](http://localhost:8000). El sitio usa HTML, CSS y JavaScript sin compilación ni dependencias externas.

## Publicar en GitHub Pages

1. Abre [Settings → Pages](https://github.com/Tonymen22/replaypersonalYT/settings/pages).
2. En **Build and deployment**, selecciona **Deploy from a branch**.
3. Selecciona la rama `main` y la carpeta `/ (root)`. Pulsa **Save**.
4. Cuando termine el despliegue, abre [REPLAY en GitHub Pages](https://tonymen22.github.io/replaypersonalYT/).

[Guía de publicación de GitHub Pages](https://docs.github.com/es/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
