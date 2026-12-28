# Mouse Gatito 🐈‍⬛

Un gatito que acompaña a tu cursor en Windows y macOS. Camina, corre, duerme, y da un zarpazo con cada click.

Trae tres colores: **negro**, **blanco** y **gris**.

## Qué hace

| Tú haces | El gato |
| --- | --- |
| Mover el mouse | Camina o corre, girando en cualquier dirección |
| Click izquierdo | Golpea con su pata izquierda |
| Click derecho | Golpea con su pata derecha |
| Click central | Golpea con las dos |
| Arrastrar | Se estira y tira |
| Rueda | Se hace bola y rueda |
| Teclas de volumen | ¡MEOW! más grande o más pequeño |
| Sacudir suave | Ronronea y gira |
| Sacudir fuerte | Se marea y se cae |
| No tocar nada | Se sienta, se acuesta y se duerme |
| El sistema está cargando | Espera sentado (solo Windows) |

Las patas son las *del gato*: si te está mirando, su izquierda queda a tu derecha.

## Apagarlo

- **Al instante:** `Ctrl + Alt + G` en Windows, `Cmd + Option + G` en Mac. El mismo atajo lo vuelve a encender.
- **Desde el icono del gato** (junto al reloj en Windows, arriba en Mac): desmarca **Gatito activado**, o elige **Salir**.
- **Desinstalar:** Windows: Configuración → Aplicaciones → Mouse Gatito. Mac: Salir y arrastrar la app a la Papelera.

No se inicia con el sistema salvo que marques **Abrir al iniciar sesión**.

## Usarlo desde el código

Necesitas [Node.js](https://nodejs.org) 22 o más nuevo.

```
npm install
npm start
```

`npm run studio` abre además la ventana para ver cada animación, cuadro por cuadro y con los huesos.

## Crear el instalador

```
npm run dist:win
npm run dist:mac
```

En Windows, clona el repo en una ruta corta (por ejemplo `C:\gatito`): con rutas muy largas falla el creador de instaladores.

El de Mac se tiene que crear en una Mac. Si subes una etiqueta como `v1.0.0` a GitHub, el flujo incluido crea ambos y los deja en un borrador de *Releases*.

Los instaladores no están firmados, así que Windows y macOS muestran un aviso al abrirlos por primera vez.

## Agregar un color

Crea un archivo en `cats/`, por ejemplo `cats/naranja.json`. Aparece solo en el menú:

```json
{
  "id": "naranja",
  "name": "Naranja",
  "order": 4,
  "body": "#f08a33",
  "shade": "#dd7420",
  "light": "#ffb066",
  "line": "#a3500f",
  "outline": "#ffffff",
  "eyeRing": "#ffffff",
  "eyeFill": "#1b1b1b",
  "nose": "#b5532a",
  "innerEar": "#f7b98a",
  "stripes": "#c9601a"
}
```

`shade`, `light` (brillo), `mouth`, `nose`, `innerEar` y `stripes` son opcionales. Con la app ya instalada, usa **Color → Agregar colores…** y luego **Recargar colores**.

## Permisos y privacidad

- Para detectar clicks, la app escucha el mouse y el teclado del sistema. Del teclado solo usa las teclas de volumen. No guarda ni envía nada.
- En Mac hay que permitirla en Ajustes → Privacidad y seguridad → Accesibilidad, y volver a abrirla. Sin ese permiso el gato sigue al cursor, pero no reacciona a los clicks.
- **Ocultar la flecha del mouse** (Windows) viene apagado. Si la app se cierra de golpe, la flecha vuelve sola.

## Cómo está hecho

- `src/engine/`: esqueleto, animaciones, dibujo y comportamiento. No usa imágenes.
- `src/main/`: ventana, menú, clicks y ajustes.
- `cats/`: los colores.
- `npm test`: pruebas del comportamiento.
