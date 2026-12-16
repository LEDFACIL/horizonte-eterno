# Horizonte Eterno

[English](#english) · [Español](#español)

## English

Horizonte Eterno is an endless sunset drive with a synthwave cockpit and your choice of music. The car drives itself while the scenery and weather change along the route.

A project by [Lasso-Tech](https://lasso-tech.com/).

### Start the drive

[Open Horizonte Eterno](https://ledfacil.github.io/horizonte-eterno/)

Open the dashboard media screen, paste a YouTube video or playlist URL, and press Play. You can also open an audio or video file supported by your browser. The dashboard includes playback and volume controls, a local clock, and a stopwatch.

On a smart TV, open the site in its browser and start playback manually. Full screen and media support depend on the browser. To run locally, use `python3 -m http.server 8000` from this directory and open `http://localhost:8000/`.

### Sponsorship

Roadside billboards appear during the drive. Click **AD SPACE AVAILABLE** to open the Lasso-Tech contact form. For sponsorship inquiries, email [info@Lasso-Tech.com](mailto:info@Lasso-Tech.com?subject=Horizonte%20Eterno%20sponsorship) with your project or brand name and a link.

### Copyright

© 2026 Damián G. Lasso · Lasso-Tech. All rights reserved for the original code and elements of Horizonte Eterno. For permission to reuse or distribute them, email [info@Lasso-Tech.com](mailto:info@Lasso-Tech.com). Third-party content remains subject to its respective rights.

### Technology and deployment

The site uses HTML, CSS, JavaScript, Canvas 2D, and WebP textures. The YouTube IFrame Player handles supported embeds. Local media stays in the browser, and the volume preference is stored locally. Full screen uses the browser's Fullscreen API when available.

No dependencies or build step are required. In **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, and save.

## Español

Horizonte Eterno es una experiencia para quienes disfrutan escuchar música mientras recorren una carretera infinita al atardecer. Puedes mirar el paisaje, dejar correr el viaje y escuchar tu música, o ver el video en la pequeña pantalla del tablero cuando quieras. La conducción avanza sola y el clima y el paisaje cambian durante el recorrido.

Proyecto de [Lasso-Tech](https://lasso-tech.com/).

### Cómo iniciar el viaje

[Abrir Horizonte Eterno](https://ledfacil.github.io/horizonte-eterno/)

Abre la pantalla del tablero, pega el enlace de un video o una lista de YouTube y pulsa reproducir. También puedes abrir un archivo de audio o video que tu navegador admita. El tablero ofrece controles de reproducción y volumen, hora local y cronómetro.

En una Smart TV, abre la página con el navegador del televisor. La reproducción empieza con una acción del usuario y la disponibilidad de pantalla completa y del reproductor depende del navegador. Para revisar el proyecto en un computador, ejecuta `python3 -m http.server 8000` desde esta carpeta y abre `http://localhost:8000/`.

### Patrocinios

Durante el viaje aparecen letreros junto a la carretera. Cuando ves **AD SPACE AVAILABLE**, puedes hacer clic en el letrero para abrir el formulario de contacto de Lasso-Tech.

Si te interesa patrocinar un espacio, escribe a [info@Lasso-Tech.com](mailto:info@Lasso-Tech.com?subject=Patrocinio%20Horizonte%20Eterno) e incluye el nombre de tu proyecto o marca y un enlace.

### Derechos de autor

© 2026 Damián G. Lasso · Lasso-Tech. Todos los derechos reservados sobre el código y los elementos originales de Horizonte Eterno. Para solicitar permiso de reutilización o distribución, escribe a [info@Lasso-Tech.com](mailto:info@Lasso-Tech.com). Los contenidos de terceros conservan sus derechos respectivos.

### Tecnologías

| Tecnología | Uso en el proyecto |
| --- | --- |
| HTML5 | Estructura de la cabina, botones, selector de fuente y reproducción de archivos locales. |
| CSS | Diseño adaptable, capas del tablero, encaje del reproductor y estilos de foco para los controles. |
| JavaScript | Movimiento de la carretera, generación del paisaje, clima, instrumentos, reloj y cronómetro. |
| Canvas 2D y `requestAnimationFrame` | Dibujo y animación de la carretera, el retrovisor, el tablero y los efectos atmosféricos. |
| WebP | Texturas de alta resolución para la cabina, el volante y el banco de tormenta. |
| API IFrame Player de YouTube | Reproducción integrada de videos y listas disponibles para inserción. El contenido se sirve desde YouTube. |
| File API, URLs de objeto y Web Storage | Apertura local de archivos sin subirlos a un servidor y guardado del nivel de volumen en el navegador. |
| Fullscreen API | Vista inmersiva cuando el navegador la admite. |
| GitHub Pages | Publicación estática de los archivos desde la raíz del repositorio. |

La página usa HTML, CSS y JavaScript nativos. Se puede servir directamente desde un alojamiento estático, sin instalar dependencias ni ejecutar un proceso de compilación.

### Publicación

En **Settings → Pages**, elige **Deploy from a branch**, la rama `main` y la carpeta `/ (root)`. Guarda y abre la URL que GitHub Pages muestre al terminar el despliegue.
