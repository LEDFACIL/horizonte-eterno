# Horizonte Eterno

Horizonte Eterno es una experiencia para quienes disfrutan escuchar música mientras recorren una carretera infinita al atardecer. Puedes mirar el paisaje, dejar correr el viaje y escuchar tu música, o ver el video en la pequeña pantalla del tablero cuando quieras. La conducción avanza sola y el clima y el paisaje cambian durante el recorrido.

Proyecto de [Lasso-Tech](https://lasso-tech.com/).

## Cómo iniciar el viaje

[Abrir Horizonte Eterno](https://ledfacil.github.io/horizonte-eterno/)

Abre la pantalla del tablero, pega el enlace de un video o una lista de YouTube y pulsa reproducir. También puedes abrir un archivo de audio o video que tu navegador admita. El tablero ofrece controles de reproducción y volumen, hora local y cronómetro.

En una Smart TV, abre la página con el navegador del televisor. La reproducción empieza con una acción del usuario y la disponibilidad de pantalla completa y del reproductor depende del navegador. Para revisar el proyecto en un computador, ejecuta `python3 -m http.server 8000` desde esta carpeta y abre `http://localhost:8000/`.

## Patrocinios

Durante el viaje aparecen letreros junto a la carretera. Cuando ves **ESPACIO DISPONIBLE**, puedes hacer clic en el letrero para abrir el formulario de contacto de Lasso-Tech.

Si te interesa patrocinar un espacio, escribe a [info@Lasso-Tech.com](mailto:info@Lasso-Tech.com?subject=Patrocinio%20Horizonte%20Eterno) e incluye el nombre de tu proyecto o marca y un enlace.

## Derechos de autor

© 2026 Damián G. Lasso · Lasso-Tech. Todos los derechos reservados sobre el código y los elementos originales de Horizonte Eterno. Para solicitar permiso de reutilización o distribución, escribe a [info@Lasso-Tech.com](mailto:info@Lasso-Tech.com). Los contenidos de terceros conservan sus derechos respectivos.

## Tecnologías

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

## Publicación

En **Settings → Pages**, elige **Deploy from a branch**, la rama `main` y la carpeta `/ (root)`. Guarda y abre la URL que GitHub Pages muestre al terminar el despliegue.
