<p align="center"><img width="82" src="docs/media/crest.png" alt="NeoSwarm sailboat"></p>
<h1 align="center">NeoSwarm</h1>
<p align="center"><strong>A little fishing town for your Codex projects</strong><br>Windows x64 · Three.js · MIT</p>
<p align="center"><a href="https://github.com/BeyondRandom/NeoSwarm/releases/latest/download/NeoSwarm-Windows-x64.exe"><b>Download for Windows</b></a> · <a href="https://github.com/BeyondRandom/NeoSwarm/releases/latest">Release notes</a> · <a href="docs/GALLERY.md">Photo album</a> · <a href="#install-with-an-agent">Agent setup</a></p>

![The evening ferry approaches twelve growing workshops at sunset](docs/media/harbor-lights/glow.jpg)

**Watch your Codex projects grow into a town.** Each local project gets its own workshop. Zoom through the roof to see the crew, hover over a worker to check their assignment, or open **Logs** for the conversation and commands.

## Art update · v0.22.6 · Rising Rooflines

Watch the observatory climb as each new room takes shape beneath it. Bands of painted brick and narrow windows return every three or four stories, following the shape of each tower.

Follow the ferry past the painted brick lighthouse. Three arched windows trace the staircase inside. At the market, paper koi sway above the pier. Look up at the workshops after dusk and you might catch a shadow crossing a lit window.

![The striped lighthouse and fishing boats in the last light of the day](docs/media/harbor-lights/dusk.jpg)

| Koi lanterns at the market | Late shift above the docks |
| :---: | :---: |
| ![Glowing paper fish over the pier](docs/media/harbor-lights/line.jpg) | ![Warm windows in a round tower above striped market stalls](docs/media/harbor-lights/paper.jpg) |

[See all 14 photographs](docs/GALLERY.md#harbor-lights) · [Changelog](CHANGELOG.md) · [Get v0.22.6](https://github.com/BeyondRandom/NeoSwarm/releases/tag/v0.22.6)

## After the Rain

<a href="https://github.com/BeyondRandom/NeoSwarm/releases/download/v0.22.4/NeoSwarm-After-the-Rain.mp4"><img width="100%" src="docs/media/harbor/after-rain.gif" alt="Three orcas breach beneath a double rainbow"></a>

[Download the 24-second film](https://github.com/BeyondRandom/NeoSwarm/releases/download/v0.22.4/NeoSwarm-After-the-Rain.mp4) · Includes a brief lightning flash. Watch for the calf between the two adults.

[Watch the original harbor tour](https://github.com/BeyondRandom/NeoSwarm/releases/download/v0.22.4/NeoSwarm-Harbor.mp4)

## From a first message to a skyline

<img width="100%" src="docs/media/growth.gif" alt="A rooftop cherry garden rises with each new floor above the market">

The first conversation and its tools shape the foundation. As messages and actions accumulate, new rooms lift the rooftop garden and the windows light up. Look closely for offset wings, bookshelves and lanterns. The original footprint stays put. After ten additions, only the lookout changes. Your designs are saved locally.

## Inside a workshop

<img width="100%" src="docs/media/crew.jpg" alt="Four workers at their desks around a glowing compass in a lantern-lit workshop">

## Harbor views

| Five projects in autumn | Twelve projects in spring |
| --- | --- |
| ![The ferry approaches a small village](docs/media/harbor/autumn.jpg) | ![Twelve mature projects from above](docs/media/harbor/full.jpg) |
| **Lightning over the channel** | **After the storm** |
| ![A branching bolt lights the water beside the lighthouse](docs/media/harbor/lightning.jpg) | ![A rainbow behind the rooftops](docs/media/harbor/rainbow.jpg) |

All screenshots and video come from NeoSwarm using synthetic project histories. The installer opens your own harbor.

## Around the harbor

- **Find a project.** Open **Harbor** beside Weather to choose 1–12 projects and how long inactive buildings stay. The default is five projects for 48 hours. Working projects come first, then scheduled checks, then recent activity. Crews and schedules can expand a smaller harbor up to 12. Visiting an older project can temporarily replace the last berth.
- **Explore.** Drag to pan, scroll to zoom, and use the arrow keys or right-drag to orbit. Lower the camera to sea level to see the sky. The sailboat returns you home.
- **Set the scene.** Lighting and weather each have an **Auto** setting. Choose a 10-minute day, a 20-minute day or real time with automatic lighting. Try holding sunset while the weather changes.
- **Keep it running.** Closing the window sends NeoSwarm to the Windows system tray. Click the sailboat by the clock to reopen it or right-click and choose **Exit NeoSwarm**.

## Get started

1. Open Codex on Windows and sign in. Start or resume a local thread.
2. [Download the installer](https://github.com/BeyondRandom/NeoSwarm/releases/latest/download/NeoSwarm-Windows-x64.exe) and run it under the same Windows account. The installer is unsigned, so Windows may show a publisher warning. [Checksums](https://github.com/BeyondRandom/NeoSwarm/releases/latest/download/SHA256SUMS.txt) are published with each download.
3. Launch NeoSwarm. It discovers Codex automatically and uses its local app-server. No API key or manual project import is needed. Setup also registers the optional local MCP tools and skill. Start a fresh Codex chat to use them.

If the harbor stays empty, see the [connection guide](SETUP.txt). Cloud-only conversations may have limited or unavailable activity. The app depends on the local Codex version and its available records. Large histories load in pages. Long action outputs may be shortened in the viewer. The original Codex records stay intact.

## Install with an agent

From a reviewed checkout, run this in PowerShell as the intended Windows user. Choose **Exit NeoSwarm** in the system tray before upgrading.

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

Built with OpenAI Codex (GPT-6.3 Astra). Independent community project. The original code, artwork, screenshots and film are available under the [MIT License](LICENSE). Dependencies retain their [own licenses](THIRD-PARTY-NOTICES.txt).
