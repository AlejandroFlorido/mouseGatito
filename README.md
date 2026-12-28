# Mouse Gatito 🐈‍⬛

Un gatito que acompaña a tu cursor en Windows y macOS. Camina, corre, duerme, y da un zarpazo con cada click.

Trae tres gatos (**negro**, **blanco** y **gris**), un **pato** blanco y gordito y un **yorkshire** gris y crema. Se eligen en el menú **Mascota** del icono, o en la ventana de animaciones.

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

### El pato

Hace lo mismo a su manera:

| Tú haces | El pato |
| --- | --- |
| Mover el mouse despacio | Camina balanceándose, con las alitas plegadas |
| Mover el mouse rápido | Corre aleteando; cuanto más rápido, más abre las alitas |
| Click izquierdo, derecho o central | Aletazo con su alita izquierda, la derecha o las dos |
| Arrastrar | Tira con el cuello estirado, aleteando |
| Rueda | Se hace bola y rueda |
| Teclas de volumen | ¡CUAC! más grande o más pequeño |
| Sacudir suave | Baila dando una vuelta |
| Sacudir fuerte | Se marea y patalea panza arriba |
| No tocar nada | Se echa, gira la cabeza sobre el lomo y se duerme |
| El sistema está cargando | Golpea el suelo con la pata (solo Windows) |

### El yorkshire

Se mueve como el gato, pero mueve la cola, corre con la lengua fuera, ladra (¡GUAU!) con las teclas de volumen y ladea la cabeza cuando el sistema está cargando.

## Sonidos

Solo hay dos: un toque suave al apretar y soltar el mouse, y la voz de la mascota (miau, guau o cuac) con las teclas de volumen. Se apagan por separado en el menú **Sonidos** del icono.

## Apagarlo

- **Al instante:** `Ctrl + Alt + G` en Windows, `Cmd + Option + G` en Mac. El mismo atajo lo vuelve a encender.
- **Desde el icono del gato** (junto al reloj en Windows, arriba en Mac): desmarca **Gatito activado** (o **Pato activado**, o **Perrito activado**), o elige **Salir**.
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

`shade`, `light` (brillo), `mouth`, `nose`, `innerEar` y `stripes` son opcionales.

Para un pato, agrega `"model": "duck"`. Sin ese campo es un gato. El pato usa además `beak` (pico), `feet` (patas) y `cheek` (mejillas), todos opcionales; mira `cats/pato.json`.

Para un perro, agrega `"model": "dog"`. `body` es el color del lomo y `tan` el de la cara, el pecho y las patas; además acepta `tanShade`, `ear`, `tongue`, `collar` y `collarStripe`. Mira `cats/yorkshire.json`.

Con la app ya instalada, usa **Mascota → Agregar colores…** y luego **Recargar colores**.

## Permisos y privacidad

- Para detectar clicks, la app escucha el mouse y el teclado del sistema. Del teclado solo usa las teclas de volumen. No guarda ni envía nada.
- En Mac hay que permitirla en Ajustes → Privacidad y seguridad → Accesibilidad, y volver a abrirla. Sin ese permiso el gato sigue al cursor, pero no reacciona a los clicks.
- **Ocultar la flecha del mouse** (Windows) viene apagado. Si la app se cierra de golpe, la flecha vuelve sola.

## Cómo está hecho

- `src/engine/`: esqueleto, animaciones, dibujo y comportamiento. No usa imágenes. `cat.js` mueve a cualquier mascota y `models.js` reúne lo propio de cada una.
- `src/main/`: ventana, menú, clicks y ajustes.
- `cats/`: las mascotas y sus colores.
- `npm test`: pruebas del comportamiento.
