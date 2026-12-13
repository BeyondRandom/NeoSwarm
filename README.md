<p align="center"><img width="82" src="docs/media/crest.png" alt="NeoSwarm sailboat"></p>
<h1 align="center">NeoSwarm</h1>
<p align="center"><strong>A little fishing town for your Codex projects</strong><br>Windows x64 · Three.js · MIT</p>
<p align="center"><a href="https://github.com/BeyondRandom/NeoSwarm/releases/latest/download/NeoSwarm-Windows-x64.exe"><b>Download for Windows</b></a> · <a href="https://github.com/BeyondRandom/NeoSwarm/releases/latest">Release notes</a> · <a href="docs/GALLERY.md">Photo album</a> · <a href="#install-with-an-agent">Agent setup</a></p>

![Seventeen synthetic projects share the harbor at golden hour](docs/media/festival1.jpg)

Every active project gets a waterfront workshop. Look across the bay to see where people are working, click a building to meet its crew, or open **Logs** to read the conversation and inspect commands. You can also just leave the camera by the fish market and watch the ferries come in.

| Inside a workshop | After the rain |
| --- | --- |
| ![Four workers at their desks](docs/media/crew.jpg) | ![A rainbow spans the island](docs/media/weather8.jpg) |

## From a first message to a skyline

The first prompt sets the proportions. Word length, punctuation and line breaks shape the footprint. Sequences of reads, edits, tests, reviews and handoffs influence roof shapes, terraces and wings. The same project history produces the same plan. Polling it again adds no extra floors.

Recent projects can stay for **48 hours**. When space gets tight, older inactive projects give way first. The town grows past five berths when more projects are staffed. A scheduled check can keep a resting worker around. An empty building on its own adds no workers to the count.

| Five projects | Eight projects | Seventeen projects |
| --- | --- | --- |
| ![A small bay](docs/media/bay.jpg) | ![Tall workshops](docs/media/skyline0.jpg) | ![A dense canal district](docs/media/festival6.jpg) |

All images and the film were captured in the renderer using synthetic projects. The larger cities are stress tests. The installer opens your own harbor.

## Take a trip around the bay

[![A whale breaches in front of the village](docs/media/breach.gif)](https://github.com/BeyondRandom/NeoSwarm/releases/latest/download/NeoSwarm-Harbor.mp4)

[Download the 24-second tour](https://github.com/BeyondRandom/NeoSwarm/releases/latest/download/NeoSwarm-Harbor.mp4) · [Browse the weather, streets and skylines](docs/GALLERY.md)

Drag to pan, scroll to zoom, and use the arrow keys or right-drag to orbit. Lower the camera to the waterline for the best view of the sky. **Home** returns to the harbor. Hover over a workshop or worker for details.

## Get started

1. Open Codex on Windows and sign in. Start or resume a local thread.
2. [Download the installer](https://github.com/BeyondRandom/NeoSwarm/releases/latest/download/NeoSwarm-Windows-x64.exe) and run it under the same Windows account. The installer is unsigned, so Windows may show a publisher warning. [Checksums](https://github.com/BeyondRandom/NeoSwarm/releases/latest/download/SHA256SUMS.txt) are published with each download.
3. Launch NeoSwarm. It discovers Codex automatically and uses its local app-server. No API key or manual project import is needed. Setup also registers the optional local MCP tools and skill. Start a fresh Codex chat to use them.

If the harbor stays empty, see the [connection guide](SETUP.txt). Cloud-only conversations may have limited or unavailable activity. The app depends on the local Codex version and its available records. Status changes can take a few seconds.

## Install with an agent

From a reviewed checkout, run this in PowerShell as the intended Windows user. Close NeoSwarm before upgrading.

~~~powershell
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File .\scripts\Install-NeoSwarm.ps1
~~~

The [script](scripts/Install-NeoSwarm.ps1) resolves the latest release once, checks the download against its SHA-256 manifest and GitHub digest when available, runs setup silently and checks the installed version and Codex connection. It never launches the harbor. For deployment with a preverified installer, run the EXE with the uppercase switch `/S`. The EXE alone reports setup success independently of Codex availability.

| Script exit | Meaning |
| --- | --- |
| 0 | Installed, observer reachable, MCP entry and skill detected |
| 1 | Download, verification or installation error |
| 2 | Installed, Codex executable unavailable |
| 3 | Installed, local Codex observer unavailable |
| 4 | Observer available, review optional MCP or skill configuration |

The check reports status only. It cannot sign in for the user or guarantee that an account has local projects. Existing custom registrations are preserved. Uninstall from Windows Settings to remove the app and its managed integration.

## Privacy

NeoSwarm reads local Codex project assignments, activity, schedules and conversation records. Your display may include paths, chat text and command output. Review captures before sharing. Preferences and optional registrations live under `%LOCALAPPDATA%\NeoSwarm`. The optional location search sends the entered place to Open-Meteo. Codex manages its own account and network connections.

## Build from source

Use Windows x64 with Node.js 22.13 or newer and npm. Run `npm ci`, then `npm test`. Use `npm start` to open your local harbor or `npm run dist` to build the Windows installer in `release/`.

Explore the [activity sampler](src/activity.cjs), [architecture](src/village.mjs), [harbor](src/harbor.js) and [weather](src/marineWeather.mjs).

Built with OpenAI Codex (GPT-6). Independent community project. The original code, artwork, screenshots and film are available under the [MIT License](LICENSE). Dependencies retain their [own licenses](THIRD-PARTY-NOTICES.txt).
