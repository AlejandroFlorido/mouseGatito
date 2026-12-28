// Modelos disponibles. Los archivos de /cats eligen uno con "model"; sin ese campo, es un gato.
// Todos comparten los nombres de las animaciones, que es lo que usa cat.js para decidir qué hacer.
import { clamp } from './space.js';
import * as catRig from './rig.js';
import * as catAnims from './animations.js';
import { paintCat } from './cat-draw.js';
import * as duckRig from './duck-rig.js';
import * as duckAnims from './duck-animations.js';
import { paintDuck } from './duck-draw.js';
import * as dogRig from './dog-rig.js';
import * as dogAnims from './dog-animations.js';
import { paintDog } from './dog-draw.js';

export const MODELS = {
  cat: {
    REST: catRig.REST, build: catRig.build, ANIMS: catAnims.ANIMS, locomotion: catAnims.locomotion, paint: paintCat,
    voice: 'meow', shout: [['M', 11, -0.04], ['E', 8.6, 0.04], ['O', 10.6, 0], ['W', 11.6, 0.05], ['!', 3, 0.06]],
    cadence: (speed) => clamp(speed / 230, 0.7, 2.7), // pasos por segundo
    /** Movimiento secundario (s = inercias de cat.js) sobre la pose; k = 0 lo apaga al rodar o caer. */
    sway(p, s, k) {
      p.hyaw += s.look.x * k; p.hpitch += s.nod.x * k; p.bend += s.bend.x * k; p.tyc += s.tail.x; p.ty += s.tail.x * 0.35;
      p.roll += s.lean.x * k; p.cz += s.lift.x * k; p.rz -= s.lift.x * 0.6 * k; p.hz += s.lift.x * 1.2 * k;
      p.ear = clamp(p.ear + clamp(s.speed / 5200, 0, 0.3), 0, 1);
    },
  },
  duck: {
    REST: duckRig.REST, build: duckRig.build, ANIMS: duckAnims.ANIMS, locomotion: duckAnims.locomotion, paint: paintDuck,
    voice: 'quack', shout: [['C', 9.8, -0.04], ['U', 10, 0.04], ['A', 10.2, -0.02], ['C', 10.2, 0.05], ['!', 3, 0.06]],
    tuning: { run: 520 },
    cadence: (speed) => clamp(speed / 190, 0.9, 2.8),
    sway(p, s, k) {
      p.hyaw += s.look.x * k; p.hpitch += s.nod.x * k; p.bend += s.bend.x * 0.6 * k; p.ty += s.tail.x * 0.4;
      p.sway += s.lean.x * k; p.lean += s.lift.x * k; p.hz += s.lift.x * 0.6 * k;
    },
  },
};
// El perro se mueve como el gato, pero ladra.
MODELS.dog = {
  ...MODELS.cat, REST: dogRig.REST, build: dogRig.build, ANIMS: dogAnims.ANIMS, locomotion: dogAnims.locomotion, paint: paintDog,
  voice: 'bark', shout: [['G', 9.8, -0.04], ['U', 9.6, 0.04], ['A', 10, -0.02], ['U', 10, 0.05], ['!', 3, 0.06]],
};
/** Modelo de un archivo de color. */
export const modelOf = (skin) => MODELS[skin.model ?? 'cat'];
