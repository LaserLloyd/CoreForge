/* The stage without a browser: its source put together and run with stand-ins for the page, for pictures and for the graphics card.
   No picture is drawn. What is real is everything that decides how something moves.

     const kit = kitOf({ root, engine }); kit.S                 // UIComponents.stage.sums
     const one = kit.figure(file, { side, calm });              // a character as the stage runs it, moved by hand
     one.step(dt, { figure, push }); one.at('chest-1')          // → [x, y] in dots of its picture, from rest

   root: a checkout of this kit, this one when left out. engine: a file of plain JavaScript that declares
   `function softsNew(list, f, size, apart, note)`; it is put into the same closure as the files of src/parts/stage, so it may use their
   functions, and takes the place of `softsOf` for everything here. docs/research/soft-parts.md says what it has to give back. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');

const any = (own) => new Proxy({}, { get: (_, key) => own(String(key)), set: () => true });
const paper = any((k) => (k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(255) })
  : k === 'createImageData' ? (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) })
    : /Gradient$/.test(k) ? () => ({ addColorStop() {} }) : () => ({})));
const card = any((k) => (k === 'getActiveUniform' ? () => ({ name: '' }) : /^get(Program|Shader)Parameter$/.test(k) ? () => true : k === 'isContextLost' ? () => false
  : /^drawingBuffer/.test(k) ? 700 : /^[A-Z_0-9]+$/.test(k) ? 1 : () => ({})));
const element = () => ({
  style: {}, dataset: {}, width: 0, height: 0, classList: { add() {}, remove() {} },
  setAttribute() {}, append() {}, addEventListener() {}, toDataURL: () => '', getContext: (kind) => (/webgl/.test(kind) ? card : paper)
});

export function kitOf({ root = ROOT, engine = '' } = {}) {
  const read = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
  const put = /^ {2}\/\*@include ([\w-]+)\*\/\n/gm, hook = '  UI.stage.sums = {';
  const whole = read('src/parts/ui-stage.js').replace(put, (_, name) => read(`src/parts/stage/${name}.js`));
  if (whole.split(hook).length !== 2) throw new Error('src/parts/ui-stage.js no longer has the line this looks for: ' + hook);
  const other = engine ? fs.readFileSync(engine, 'utf8') + '\n  softsOf = softsNew;\n' : '';
  const watch = '  softsOf = ((make) => (...given) => global.madeSofts(make(...given), given))(softsOf);\n';
  let made = null;
  const page = {
    console, setTimeout, clearTimeout, performance, URL, addEventListener() {}, navigator: {},
    Image: class {}, Path2D: class {}, WebGLTexture: class {}, matchMedia: () => ({ matches: false, addEventListener() {} }),
    madeSofts: (soft, given) => { made = { soft, given }; return soft; },
    document: { createElement: element, addEventListener() {}, documentElement: element(), querySelector: () => null, baseURI: 'http://localhost/' },
    UIComponents: { part() {}, node: element, t: (word) => word, words: {} }
  };
  page.window = page.globalThis = page;
  vm.createContext(page);
  vm.runInContext(whole.replace(hook, () => other + watch + hook), page, { filename: 'ui-stage.js' });
  const UI = page.UIComponents, S = UI.stage.sums;

  /* A character file as the stage runs it: the same reader, the same mind, the same puppet, the same calls.
     side: how large it is seen, in dots of the screen: a part that is seen small is moved by more. calm: no breath, no glance, no sway;
     only what is done to it. seed: of its mind, as the stage takes it. sheets: { name: { width, height, data } }, its masks as numbers from
     0 to 1, 128 by 128; without them each mask is white all over. */
  function figure(file, { side = 360, calm = true, seed = 1, sheets = {} } = {}) {
    const { rig } = UI.stage.check(JSON.parse(JSON.stringify(file)), {}), pictures = {};
    Object.keys(rig.images).forEach((name) => {
      pictures[name] = Object.assign(element(), { naturalWidth: rig.size[0], naturalHeight: rig.size[1] });
    });
    made = null;
    const doll = S.puppet(rig, pictures);
    if (!made) throw new Error('there is no soft part in this file');
    const { soft, given: [list, face] } = made, halves = list.filter((s) => s.body);
    soft.load(Object.assign({}, pictures, sheets));
    const mind = S.mind({
      seed, soft: true, has: doll.has, lips: () => doll.lips, clips: rig.clips, personality: { sleep: false, life: calm ? 0 : 1 }
    });
    /* How the picture itself is moved at a place, by the head and the trunk as they are drawn: what a soft part does is added to that. */
    let drives = [[0, 0, 0, 0], [0, 0, 0, 0]];
    const goes = soft.step;
    soft.step = (dt, pose, body, ...more) => { drives = [pose, body]; return goes(dt, pose, body, ...more); };
    const trunk = (at) => S.carried('body', at, face, rig.size, ...drives).slice(0, 2);
    const nothing = { ch: {}, art: {}, hide: {}, order: {}, mask: {}, mouth: 'closed' };
    /* What the map that shows a part says of a place: its own map when it is drawn by itself, that of the cloth over it when that is,
       else that of the whole picture. Read between the four places around it. */
    const mapOf = (name) => {
      const half = halves.find((s) => s.name === name), over = list.filter((s) => s.cloth && half && (!s.over.length || s.over.some((n) => n === name || n === half.group || n === half.kind)));
      return [name].concat(over.map((s) => s.name)).map((n) => soft.mapFor(n)).find(Boolean) || soft.map;
    };
    const read = (name, [x, y]) => {
      const { width: w, height: h, data } = mapOf(name), u = x / rig.size[0] * w - .5, v = y / rig.size[1] * h - .5;
      const left = Math.floor(u), top = Math.floor(v), a = u - left, b = v - top, within = (n, end) => Math.min(end - 1, Math.max(0, n));
      const at = (i, j, n) => data[(within(j, h) * w + within(i, w)) * 2 + n];
      return [0, 1].map((n) => (at(left, top, n) * (1 - a) + at(left + 1, top, n) * a) * (1 - b)
        + (at(left, top + 1, n) * (1 - a) + at(left + 1, top + 1, n) * a) * b);
    };
    return {
      rig, soft, mind, halves, head: face.head, read, trunk,
      /* figure: how the host has moved it, [x, y, angle, turned], in dots and radians. push: the way of an event (events.js), in heights
         of the head. thinks: the time its mind takes in this step, where the host has stepped the mind before. */
      step(dt, { figure: place, push = [0, 0], thinks = dt } = {}) {
        if (!calm) mind.step(thinks);
        const moment = Object.assign(calm ? nothing : mind.out, { push, world: { figure: place, anchors: {} } });
        doll.draw(paper, side, moment, dt, true);
        soft.draw();
      },
      hit: doll.hit, press: doll.press,
      /* How far the middle of a part has come, as the picture shows it. */
      at: (name) => read(name, halves.find((s) => s.name === name).at)
    };
  }
  /* One more file of the kit in the same page, such as a file of checks. Gives the page. */
  const load = (file) => { vm.runInContext(read(file), page, { filename: file }); return page; };
  /* The maker beside it: what it works out in numbers, such as `bustOf`. What needs a canvas does not run here. */
  const maker = () => {
    if (!UI.maker) vm.runInContext(read('src/parts/ui-maker.js').replace(put, (_, name) => read(`src/parts/maker/${name}.js`)), page, { filename: 'ui-maker.js' });
    return UI.maker.sums;
  };
  return { S, UI, figure, load, maker };
}
