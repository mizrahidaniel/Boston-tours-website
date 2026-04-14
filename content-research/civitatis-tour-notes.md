# Notas de investigación de tours fuente

## Fuente 1: Visita guiada por el MIT

**URL:** https://www.civitatis.com/es/boston/visita-guiada-mit/

| Campo | Contenido extraído |
| --- | --- |
| Nombre del tour | Visita guiada por el MIT |
| Enfoque | Recorrido por el campus del Instituto Tecnológico de Massachusetts |
| Duración | 1h 30m |
| Idioma | Guía en español |
| Punto de inicio | Estación de Kendall/MIT |
| Punto final | MIT Media Lab |
| Hora visible en calendario | 15:00 |
| Política de cancelación en la fuente | Cancelación gratuita hasta 24 horas antes |
| Opiniones visibles | 8,4 / 10 con 68 opiniones |

### Resumen de descripción

La página presenta el tour como una visita guiada en español por el campus del MIT, destacando que permite descubrir una de las universidades más prestigiosas del mundo. El itinerario mencionado recorre el Centro Stata, el Great Dome, Killian Court, el Lobby 7 o Corredor Infinito, la Capilla del MIT, el Auditorio Kresge y el MIT Media Lab.

### Elementos visuales observados

Se muestran imágenes del campus y edificios emblemáticos, incluidos el Great Dome, el Centro Stata y el Auditorio Kresge. La galería visible indica que hay 16 fotos.

## Fuente 2: Visita guiada por Boston

**URL:** https://www.civitatis.com/es/boston/visita-guiada-boston/

| Campo | Contenido extraído |
| --- | --- |
| Nombre del tour | Visita guiada por Boston |
| Enfoque | Recorrido histórico y urbano por el centro de Boston |
| Duración | 2h 30m |
| Idioma | Guía en español |
| Punto de inicio | Biblioteca Pública de Boston |
| Punto final | Paul Revere Mall |
| Hora visible en calendario | 09:45 |
| Política de cancelación en la fuente | Cancelación gratuita hasta 24 horas antes |
| Opiniones visibles | 9,8 / 10 con 52 opiniones |

### Resumen de descripción

La página presenta un recorrido por monumentos, edificios y rincones históricos de Boston. El itinerario visible incluye la Biblioteca Pública de Boston, Copley Square, Commonwealth Avenue, el Jardín de Boston, Beacon Hill, el Freedom Trail, la Casa del Estado de Massachusetts, la Old South Meeting House, North End y el Paul Revere Mall.

### Elementos visuales observados

Se muestran imágenes urbanas y paisajísticas del centro de Boston, con jardines, skyline y arquitectura histórica. La galería visible indica que hay 13 fotos.

## Consideraciones para el producto

| Aspecto | Aplicación al sitio |
| --- | --- |
| Estructura de tours | Conviene separar la entidad `tour` de la entidad `tourSession` para poder agregar más tours en el futuro sin rediseñar la base de datos. |
| Horarios | Las horas visibles en las fichas pueden servir como seed inicial, pero el panel de administración debe permitir crear más salidas y modificar horarios. |
| Política de cancelación | La política observada coincide con el requisito del negocio: reembolso completo hasta 24 horas antes y sin reembolso después de ese límite. |
| Contenido de marketing | Los hitos del itinerario y las imágenes de campus, jardines y skyline sirven como base para la landing page en español. |

## Referencias visuales adicionales extraídas del DOM

### URLs detectadas en la ficha del tour por Boston

| Alt / descripción | URL de imagen |
| --- | --- |
| Visita guiada por Boston | https://www.civitatis.com/f/estados-unidos/boston/visita-guiada-boston-589x392.jpg |
| El lago en el Jardín Público de Boston | https://www.civitatis.com/f/estados-unidos/boston/galeria/fondo-lago-publico-boston.jpg |
| Los altos edificios de Boston | https://www.civitatis.com/f/estados-unidos/boston/galeria/arco-altos-boston.jpg |
| Densa vegetación en el jardín | https://www.civitatis.com/f/estados-unidos/boston/galeria/vegetacion-publico-boston.jpg |

### Confirmación visual del tour del MIT

La revisión posterior de la ficha del MIT volvió a confirmar que las imágenes destacadas representan el campus y varios iconos arquitectónicos del instituto, entre ellos el Great Dome, el Centro Stata y el Auditorio Kresge. La galería visible del proveedor sigue indicando un total de 16 fotos.

### URLs detectadas en la ficha del tour del MIT

| Alt / descripción | URL de imagen |
| --- | --- |
| Visita guiada por el MIT | https://www.civitatis.com/f/estados-unidos/boston/visita-guiada-mit-589x392.jpg |
| El Instituto Tecnológico de Massachusetts | https://www.civitatis.com/f/estados-unidos/boston/galeria/edificio-principal-mit.jpg |
| Admiraremos el Great Dome | https://www.civitatis.com/f/estados-unidos/boston/galeria/great-dome-mit.jpg |
| El Centro Stata | https://www.civitatis.com/f/estados-unidos/boston/galeria/centro-stata.jpg |
| El Auditorio Kresge en MIT | https://www.civitatis.com/f/estados-unidos/boston/galeria/auditorio-kresge.jpg |

### URLs adicionales confirmadas en la ficha del tour por Boston

| Alt / descripción | URL de imagen |
| --- | --- |
| Una histórica iglesia y un moderno edificio en Boston | https://www.civitatis.com/f/estados-unidos/boston/galeria/historica-moderno-boston-arquitectura.jpg |

## Activos preparados para el proyecto web

| Recurso | CDN URL |
| --- | --- |
| MIT hero | https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/mit-hero_ec93af35.jpg |
| MIT campus | https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/mit-campus_559e297e.jpg |
| MIT Great Dome | https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/mit-great-dome_09578206.jpg |
| MIT Stata | https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/mit-stata_cf65da8d.jpg |
| MIT Kresge | https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/mit-kresge_b5669f55.jpg |
| Boston hero | https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/boston-hero_b6852107.jpg |
| Boston lake | https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/boston-lake_a84e0ccc.jpg |
| Boston skyline | https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/boston-arch_d746b37b.jpg |
| Boston garden | https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/boston-garden_41bc66f5.jpg |
| Boston architecture | https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/boston-architecture_da32ba35.jpg |

## Verificación adicional de precios y contenido desplegable

Una inspección más profunda del HTML guardado de ambas fichas permitió recuperar datos que no aparecían en la extracción inicial. En el bloque de precio de la ficha del MIT figura **30 US$** como importe mostrado en la página. En la ficha de la visita guiada por Boston figura **50 US$** como importe mostrado en la página. En ambos casos, las preguntas frecuentes ocultas en el DOM indican que la confirmación de la reserva es inmediata, que la actividad requiere un **mínimo de 3 participantes** y que el operador es **Boston Urban Tours**, con razón social **Maria Olga Isaza Camacho**.

Estos hallazgos permiten alinear el contenido del sitio propio con la información visible y desplegable de las fichas originales, sin necesidad de mantener menciones explícitas al sitio fuente en la experiencia pública.
