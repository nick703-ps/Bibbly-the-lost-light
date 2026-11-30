# Bibbly | The Lost Light

## Run the game

Extract the ZIP and serve the entire `Team 1 Project` folder. Open `bibbly/index.html` through the server so the browser can load the game modules and the neighboring `assets` folder.

- In VS Code, open `Team 1 Project`, then use **Open with Live Server** on `bibbly/index.html` if you have the Live Server extension.
- With Python installed, run `python -m http.server 8000` from `Team 1 Project` and visit [the local game](http://localhost:8000/bibbly/). On Windows, `py -m http.server 8000` also works when the Python launcher is installed.
- To play on a phone, open the URL of a static server the phone can reach. Keep `bibbly` and `assets` next to one another.

## Controls and progress

- Swim with WASD, the arrow keys, or the touch joystick. Hold Space, Shift, or the touch Boost button to swim faster. Boost refills when released.
- Follow the arrow to collect three crystals, reach the gate, then answer five questions to unlock the next zone.
- Use **Pause** or Escape during a dive. **Fullscreen** fills the game viewport and uses the browser's fullscreen mode when available.
- Unlocks and completion are stored in your browser at the address where you opened the game. Reuse the same browser and address to continue. **Settings** includes a progress reset.

The ZIP includes the supplied story panels and character artwork, new cover and zone artwork, and all 25 original quiz questions. Once the page is served, it loads its assets locally and uses no account or cloud save.
