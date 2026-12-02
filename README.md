# Skyshield

**Hold the horizon.** A playable missile-defense browser game: protect six cities with three interceptor batteries, turn enemy missiles into chain reactions, and survive increasingly difficult waves.

[Play Skyshield](https://gr8tgoose.github.io/skyshield/)

## Play

- Click or tap the sky to fire toward your aim point. Interceptors take time to travel; aim ahead.
- Press **A**, **S**, or **D**, or tap a battery card, to choose your firing position.
- Your explosions intercept incoming missiles and create additional explosions. Chain hits earn bonus points.
- Each battery has 18 rounds and regenerates one round every 2.5 seconds. Ammunition refills between waves.
- Surviving cities earn 250 points each at the end of a wave. From wave four, some missiles split.
- **Space** pauses; **R** restarts. Switching away from the page automatically pauses play.
- Sound is optional and off by default. Your best score is saved locally in your browser.

## Run locally

No install or API keys required. With Python 3 installed:

```sh
python3 -m http.server 4382 --bind 127.0.0.1
```

Open http://127.0.0.1:4382. Alternatively, run `npm start`.

Run the simulation tests with Node.js 22 or later:

```sh
npm test
```

## Engineering

The game uses vanilla JavaScript, HTML Canvas, CSS, and synthesized Web Audio. There are no runtime dependencies, external assets, analytics, accounts, or paid services. After loading, gameplay needs no network connection. Local hosting requires a server because the code uses JavaScript modules.

`engine.js` owns the simulation: missile travel, blast lifetimes, collision checks, ammunition, city damage, and wave progression. `game.js` owns rendering, input, pause state, audio, and browser storage. Frame deltas are capped to prevent background stalls from causing large simulation jumps. The fixed logical coordinate system keeps aiming consistent as the playfield resizes.

Node's built-in test runner checks travel, ammo limits, blast lifecycles, chain scoring, city loss, and wave transitions. GitHub Actions runs these checks before deploying the static site to GitHub Pages. Pull requests run tests without deploying.

The visual playfield requires sight and pointer aiming; it is not fully accessible to screen-reader-only players. Interface controls support keyboard focus, sound is optional, and reduced-motion preferences suppress decorative particles.

## License

MIT. See [LICENSE](LICENSE).
