# OpenSpace Mission Control

A small web-based dashboard I built while learning OpenSpace, an open-source astronomy visualization software. I wanted to experiment with controlling the simulation from a browser.

## Features

- Live simulation time, speed and target display
- Camera navigation between spacecraft
- Time warp controls
- Session recording and playback
- WebSocket communication with OpenSpace
- J2000 to Unix time conversion

The dashboard is built with HTML, CSS and JavaScript. It connects to OpenSpace through a local WebSocket server and sends Lua commands using the OpenSpace API.

## Setup

- Launch OpenSpace with its WebSocket server running on port 4682.
- Download or clone this repository.
- Open `index.html` in your browser.

The spacecraft buttons are configured for the assets in my own OpenSpace scene. These can be changed in `control.js`.

## Development

I've documented some of my progress and the issues I ran into on Substack:

- [Building My Own Star Wars Space Simulation](https://nikhilhathwar.substack.com/p/building-my-own-star-wars-space-simulation)
- [Mission Control: Controlling the Universe](https://nikhilhathwar.substack.com/p/mission-control-controlling-the-universe)
- [Mission Control: Continuing Development](https://nikhilhathwar.substack.com/p/mission-control-continuing-building)

This is an ongoing personal project. I'd like to eventually add automatic spacecraft discovery, distance calculations and improve the dashboard interface.
