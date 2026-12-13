# Mi Reset Saludable

App web instalable (PWA) para registrar entrenamientos de gimnasio, casa y viaje,
con plan de progresión, nutrición, hábitos y medidas. Pensada para iPhone/Safari.

## Cómo está hecha

- `index.html`: toda la app (estilos, programa de ejercicios y lógica). Sin framework ni dependencias de compilación.
- `sw.js`: service worker para abrir la app sin conexión. **Sube `CACHE` en cada publicación.**
- `vendor/body-muscles.umd.min.js`: mapa muscular (Apache 2.0).
- `img/ex/`: ilustraciones de los ejercicios (CC BY-SA 4.0, ver `img/ex/ATTRIBUTION.md`).
- `img/src/`: originales de las ilustraciones; la app no los usa.

## Datos

Todo se guarda en el propio dispositivo (`localStorage`, claves `reset_gym_*_v1`).
Opcionalmente se copia a un Gist privado de GitHub con un token que solo vive en el dispositivo.
Al añadir un dato nuevo hay que incluirlo en tres funciones de `index.html`:
`cloudPayload`, `mergeSecondary` y `fullSnapshot`.

## Pruebas

`node tests/sync.test.js` abre la app en Chromium (Playwright) como dos móviles que
sincronizan contra un Gist simulado: no toca GitHub ni datos reales.

## Publicar

1. Cambiar `APP_VERSION` en `index.html` y `CACHE` en `sw.js`.
2. Ejecutar `node tests/sync.test.js` y probar la app en un navegador.
3. Subir a `main`.
