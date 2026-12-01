# Learn Retro Play

The duel game at [play.learnretro.com](https://play.learnretro.com): play Edison (April 2010) and Goat (April 2005) format Yu-Gi-Oh! against the computer, in the browser and on phones. Free, no ads, no accounts.

## License

Learn Retro Play is free software under the **GNU Affero General Public License v3.0** (see `LICENSE`). If you run a changed version of it for other people over a network, you must offer them its source code too.

## What it is built on

- **Card rules: YGOPro.** The rules core is [edo9300/ygopro-core](https://github.com/edo9300/ygopro-core) (AGPL-3.0) and the card scripts are [Project Ignis's CardScripts](https://github.com/ProjectIgnis/CardScripts) (AGPL-3.0), the EDOPro versions. They run in the browser through [n1xx1/ocgcore-wasm](https://github.com/n1xx1/ocgcore-wasm) (MIT). Card data comes from [Project Ignis's BabelCDB](https://github.com/ProjectIgnis/BabelCDB). Exact versions are pinned in `engine-ygo/VERSIONS.json`; `engine-ygo/LICENSES.md` lists every part.
- **Period rulings.** Cards that played differently in 2005 or 2010 get changed copies of Project Ignis's scripts (`engine-ygo/scripts/`), also AGPL-3.0, each with a test.
- **Our own code** (AGPL-3.0): the game (`index.html`, `js/`, `css/`), the computer player and hints (`engine/ai.js`), the YGOPro bridge (`engine-ygo/engine-ygo.js`), and the build and test tools (`tools/`).
- **Icons:** board icons by Lorc and Delapouite from game-icons.net (CC BY 3.0); button icons from Lucide (ISC).

## Running it

It is plain HTML, CSS and JavaScript. Serve this folder with any static web server and open `index.html`. To rebuild the YGOPro engine from its pinned sources: `node engine-ygo/vendor.mjs fetch`, then `node engine-ygo/build.mjs`.

## Not included

Card names, text and art are Konami's: Yu-Gi-Oh! is a trademark of Shueisha and Konami, and this fan project is not affiliated with or endorsed by Konami, 4K Media or Shueisha. The AGPL covers the code, not Konami's card text and images. Player reports, saved duels and our planning notes are not part of this repository.
