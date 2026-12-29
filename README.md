# Collector's Demise

A card-collecting game. Play it at https://collectorsdemise.com

Current version: **1.8** (see the Updates page in the game).

## Files

```
index.html          Page markup only
privacy.html        Privacy policy
favicon.svg         Browser tab icon

css/
  base.css          Colours, typography, buttons, shared animations
  cards.css         The card component and holographic foils
  layout.css        Header, menu (drawer on phones, sidebar on desktop), panels
  start.css         Start screen and login/register forms
  screens.css       Binder, packs, quests, market, profile, leaderboards, updates
  duel.css          Duels & Minigames: Card Switcher, Coinflip, Binder Maker
  modal.css         Modal window, card details, pack reveal

js/                 Loaded in this order (see the bottom of index.html)
  config.js         Version number and Supabase settings
  util.js           Small helpers
  data.js           Cards, sets, rarities, packs, bots, release notes
  art.js            Procedural SVG card art
  state.js          Player state and offline game rules
  ui.js             Toasts, modal, effects
  audio.js          Synthesized music and sound effects
  online.js         Accounts; server-side actions when signed in
  income.js         Coin income: coins every hour from cards found and score
  packs.js          Buying and opening packs
  duel.js           Duels & Minigames page, bot duels
  switcher.js       Card Switcher minigame
  coinflip.js       Coinflip minigame
  bindermaker.js    Binder Maker minigame and Bindermaker level
  views.js          Every screen, the header and the menu
  main.js           Actions, events and start-up

grave-six/          Grave Six, a first-person shooter on its own page (Babylon.js, ES modules)
  index.html        Page, menu and in-game display
  sim.js            Rules, map, bots and weapons; no graphics
  main.js           Scene, input, animation, armory and loot boxes
  models.js         Yard, fighters and starter weapons
  graphics.js       The four graphics levels and everything above Medium
  skins.js          Unlockable weapons and the loot box
  loot.js           Souls, odds and prices
  audio.js          Synthesized sound
  tr.js             Turkish

supabase/
  game_server.sql   All game rules that run on the server
  cards_seed.sql    Card list for the server
```

## Adding a release

Add an entry at the top of `UPDATES` in `js/data.js` and raise `version` in `js/config.js`.

## Formatting

Code is formatted with Prettier (`npx prettier --write "js/*.js" "css/*.css"`), using `.prettierrc.json`.
