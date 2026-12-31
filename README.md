# Fantasy HQ — NFL data integration starter

This version replaces the static sample player list with a small local Express API.

## Requirements
- Node.js 20.19+ or 22.12+
- Internet access

## Run locally
1. Extract this folder.
2. Open the folder in VS Code.
3. In the terminal, run `npm install`.
4. Run `npm run dev`.
5. Open the Vite URL shown in the terminal (normally http://localhost:5173).

The `dev` command starts both Vite (frontend) and Express (API on port 3001).

## Data sources
- Player weekly statistics and schedules: nflverse releases (CC BY 4.0; attribution is shown in the app).
- Stadium forecasts: Open-Meteo forecast API.
- Snap counts: nflverse snap-count release, where a player identifier can be matched. If no matching snap data is available, the UI displays a dash rather than fabricating a value.

## Important limitations in this build
- The projection is a transparent baseline blending the last five-game average and season average. It is not a trained or validated predictive model.
- Matchup grades rank how many fantasy points each defense has allowed to that position this season. Rank 1 is the softest matchup. The projection scales a recent-form baseline by that rate and is still not a trained model.
- Stadium coordinates and roof types are a maintained lookup table. Retractable/covered venues are not treated as fully open-air weather environments.
- The app requests a forecast near kickoff. Open-Meteo's forecast horizon is limited; older game dates may not have a forecast available.
- nflverse updates vary by dataset and season. Some 2026 records may be incomplete depending on publication timing.

## API routes
- `GET /api/health`
- `GET /api/players?season=2026`
- `GET /api/players/:id/gamelogs?season=2026&scoring=ppr|half|standard`
- `GET /api/games?season=2026`
- `GET /api/players/:id/outlook?season=2026&scoring=ppr|half|standard`
- `GET /api/weather?lat=...&lon=...&datetime=...`




# Bloat added upon vite install below, keeping temporarily

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
