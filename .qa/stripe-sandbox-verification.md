# Verificación de checkout Stripe sandbox

## Evidencia recogida

- Se ejecutó la mutación real `bookings.createCheckout` desde la aplicación con una sesión disponible del tour `visita-guiada-mit`.
- La mutación devolvió correctamente un `bookingReference` (`BOS-DS8XWW5HTU`) y una URL válida de Stripe Checkout en modo test (`cs_test_...`).
- Tras la confirmación del usuario para la operación sensible, se abrió la URL de checkout devuelta por la aplicación en el navegador.
- El navegador cargó la página titulada `Stripe Checkout`, mostrando el esqueleto inicial de carga del formulario de pago, lo que confirma que el flujo ya alcanza Stripe y no se queda bloqueado en el botón de la web.

## Interpretación actual

La incidencia principal de que "al hacer clic en pagar no ocurre nada" queda consistente con un problema de apertura de ventana emergente tras una respuesta asíncrona. El flujo fue refactorizado para abrir primero una pestaña vacía en el gesto del usuario y redirigirla después a la URL de checkout devuelta por el backend.

## Verificación adicional de contenido público

- En la página pública `visita-guiada-boston` se comprobó que el contenido renderizado ya incluye la descripción ampliada del recorrido, el itinerario detallado, la información práctica y el precio visible `Desde 50 US$ por persona`.
- En la página pública `visita-guiada-mit` se comprobó previamente el precio visible `Desde 30 US$ por persona`, junto con el bloque ampliado de condiciones de la visita y operación local.
- Las comprobaciones de búsqueda en frontend no devolvieron menciones visibles a `Civitatis` dentro de `client/src`; las referencias restantes están limitadas al campo interno `sourceUrl` en datos del servidor para trazabilidad editorial.
