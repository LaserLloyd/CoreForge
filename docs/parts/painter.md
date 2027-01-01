# painter

Asks an image service for a picture: OpenAI and the many services with its interface, MiniMax, a workflow server of the ComfyUI kind,
or an address of your own app. Files: `ui-painter.js`, `ui-painter.css` (for the card). Needs: core. The part [maker](maker.md) builds
characters with it; it works alone too.

```js
const painter = UIComponents.painter({ kind: 'endpoint', url: '/api/avatar', can: { create: true, edit: true } });
const picture = await painter.create({ prompt: 'A lighthouse, watercolour', aspect: '3:2' });    // a data: address
UIComponents.maker(host, { painter, finder, onAccept });                                        // characters from words
```

| `kind` | Options | From a page? |
|---|---|---|
| `endpoint` | `url`, `headers` (also a function), `can`. Posts JSON to `url/create` and `url/edit`; the answer is `{ picture }`, `{ b64_json }`, `{ url }` or the picture, and `{ error, kind }` when it fails | yes, and the key stays on your server ([a server](../AVATARS.md)) |
| `openai` | `key`, `base`, `model`, `mask: false` for a service without masks, `more`: fields to add, or `undefined` to leave one out | OpenAI allows it; others differ |
| `minimax` | `key`, `base`, `model`, `area`, `more` | allowed. No masks, no seed |
| `workflow` | `url`, `create` and `edit` (workflows), `strength`, `avoid` | start ComfyUI with `--enable-cors-header`, or go through your server |

"Allowed" is what the services answered to a browser's question in December 2026. **A key in a page can be read by whoever uses the page:** give it
only where a person types their own. The part keeps it in memory and nowhere else.

For all kinds: `name`, `price` (dollars a picture), `seconds` (how long one takes), `plan` (a subscription pays), `parallel` (requests at once), `fetch` (yours instead of the browser's),
`says`: `'instruction'` for a model that is told what to change, `'caption'` for one that is told what the picture shows.

`between`: a workflow of yours for the pictures between two pictures (slots `{{first}}` `{{second}}` `{{network}}` `{{steps}}`); without it ComfyUI's own nodes do it. `painter.between` has `nets()`
and `pair({ first, last, count, by })`.

## What a painter is

```js
{ name, can: { create, edit, cut, mask, seed, references }, parallel, price, plan, says,
  create({ prompt, aspect, seed, signal }), edit({ image, prompt, avoid, mask, strength, references, aspect, seed, signal }), cut({ image, signal }) }
```

Pictures go in and come out as `data:` addresses; `edit` and `create` may also give a Blob or `{ b64_json }` to the maker. `mask` is a PNG of
the same size that is **clear where the picture may change**. Any object like this is a service of your own, in five lines:

```js
const mine = { name: 'Mine', can: { create: true }, parallel: 2,
  create: async ({ prompt, signal }) => (await fetch('/draw?' + new URLSearchParams({ prompt }), { signal })).blob() };
```

The maker also says what a picture is for in `name` (`base`, `open`, `shut`): for a log of yours, or to answer from a folder.

**Two ways to draw the faces:** with `can.mask` only mouth and eyes are painted new (`mask`, `avoid`, `strength` .9 or 1). With `edit` alone the whole picture is, and the maker fits it back:
better for a grin with teeth. With a painter for each, as `painter` and as the maker's option `faces` (one or a list), people choose; the picture makes the first guess. Turned heads and places go to `painter`.

Each call is one request. It is never sent again by itself, because a picture may have been paid for although no answer came.

`cut` gives the same picture with its background taken away, as a PNG or WebP that is clear there. The kinds `workflow` (option `cut`, a workflow of yours with `{{image}}`) and `endpoint` (`POST <url>/cut`, with `can: { cut: true }`) have it.

**An error** has a `kind`: `key`, `money`, `plan`, `refused`, `busy`, `input`, `service` or `unreachable`, a message for people, and in `text` the service's own words.

## Workflows

Export yours with *Export (API)* and write slots where the values go: `{{prompt}}` `{{avoid}}` `{{seed}}` `{{strength}}` `{{width}}` `{{height}}`
`{{image}}` `{{mask}}`. The last two are names of uploaded files, for *LoadImage*; the mask is that node's second output. Nodes that take pictures as text get
`{{image.base64}}` and `{{mask.base64}}`, white where it may change. What a workflow can do is read from its slots.
Two to start from, with names of models to fill in: [`docs/workflows/`](https://github.com/LaserLloyd/CoreForge/tree/main/docs/workflows).

## The card

`UIComponents.painter.card(host, { kinds, value, more, words, onPainter(painter, settings) })`: a person chooses the service and gives address, model
and key. Nothing is stored; `settings` has the key in it, so where it is kept is your decision. `more` goes to the painter as it is. The texts are `UIComponents.painter.words`.
