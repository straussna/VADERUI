VADERUI - Solute Transport UI
=============================

VADER is a React + TypeScript single-page application backed by the VADERUI
API, an ASP.NET Core Web API that uses the SoluteTransport NuGet package
(https://github.com/straussna/SoluteTransport) to run
one-dimensional solute advection-dispersion simulations. The page plots
breakthrough curves, concentration over time, at stations along the reach for one of three upstream
sources: a pulse, a constant concentration injected from t = 0 for a set
duration and then switched off; a step, a constant concentration switched on
at t = 0 and held; or a slug, a mass dumped in at t = 0. Each control has a
slider over a typical range and a box that accepts any typed value; the
simulation reruns as values change. Grids that would take more than about two
seconds to run wait for the Run button instead.

Observed time, concentration pairs can be pasted or loaded from a CSV file
with the distance they were taken at. Each observed data set is drawn as
markers beside the model curve at that distance, with the root-mean-square
error and the Nash-Sutcliffe efficiency of the fit. Observed data sets are
kept in the browser's local storage.

Every simulation and fit statistic comes from the SoluteTransport package: the
source's boundary concentrations, the grid, the station positions, the solution
and its comparison with observed data. This repository holds the page, which
formats and draws those results, and two thin hosts that pass JSON to the
package: the API and the standalone page's WebAssembly host.

The papers behind the transport model are in the SoluteTransport repository's
documentation site, docs/index.html.


Standalone page
---------------

  npm run build

writes dist/VADER.html, the standalone page: the app as one file that opens
from disk in a desktop browser with no server or install. It carries the
SoluteTransport package and the .NET runtime, compiled ahead of time to
WebAssembly from standalone/, and calls the package in a web worker. The dev server
(npm run dev) calls the API instead.


Tech stack
----------

  Frontend framework   React 18 + TypeScript
  Styling              House documentation style (src/styles/style.css) with a
                       forest-river palette (src/styles/palette.css)
  Build tool           Vite
  Charting             Plotly.js (basic build) via react-plotly.js
  HTTP client          Axios
  Backend framework    ASP.NET Core 10 Minimal API
  Simulation engine    SoluteTransport NuGet package, in the API and, as
                       WebAssembly, in the standalone page


Prerequisites
-------------

  - Node.js 18+ (includes npm)
  - .NET 10 SDK
  - The SDK's wasm-tools workload, to build the standalone page:
    dotnet workload install wasm-tools


Project structure
-----------------

  api/                          ASP.NET Core backend
    VADERUI.Api.csproj
    nuget.config                Includes GitHub Packages + local fallback
    packages/                   Bundled SoluteTransport.1.7.0.nupkg
    Operations.cs               SoluteTransport calls and their JSON, shared
                                with standalone/
    Program.cs                  POST /api/simulate, POST /api/fit
  standalone/                   WebAssembly host for the standalone page
    VADERUI.Standalone.csproj
    Program.cs
  src/                          React page
    solver/                     Runs the WebAssembly host in a web worker


HTTP API
--------

Both endpoints take and return JSON and answer a rejected request with 400 and
the reason as a string.

POST /api/simulate

Solves the one-dimensional advection-dispersion equation and returns the
breakthrough curves at each station. A station's values are those of the segment
containing it; segment i spans [i dx, (i + 1) dx) and its centre is (i + 0.5) * dx. Times are at
most 1001 samples, evenly strided time levels from 0 to totalDuration.

source is "pulse", "step" or "slug". A pulse holds upstreamConcentration
(kg/m3) at the upstream boundary for time levels 0 ... n - 1, where
n = round(pulseDuration / dt), and half of it at level n, so the advective
inflow carries Q upstreamConcentration n dt; the boundary is zero at every
other level, so a pulse with n = 0 injects nothing. A
step holds upstreamConcentration from t = 0. A slug sets the boundary concentration to
2 slugMass / (Q dt) at t = 0 and zero after, so the advective inflow of the
first time step carries slugMass (kg) into the reach; a slug needs Q > 0.

The result holds stationCount evenly spaced stations, at
reachLength * k / stationCount for k = 1 ... stationCount, then one for each
distance in stations. curves is null when the grid's segmentSteps, segments
times time steps, exceed maxSegmentSteps; a null or absent maxSegmentSteps
simulates any grid.

Request body:

  {
    "reachLength": 50.0,
    "totalDuration": 900.0,
    "dt": 0.25,
    "dx": 0.1,
    "source": "slug",
    "upstreamConcentration": 1.0,
    "pulseDuration": 300.0,
    "slugMass": 1.0,
    "stationCount": 4,
    "stations": [30.0],
    "maxSegmentSteps": 250000000,
    "parameters": {
      "a": 1.0,
      "aS": 0.1,
      "cL": 0.0,
      "d": 0.05,
      "q": 0.1,
      "qLin": 0.0,
      "alpha": 0.001,
      "cHatS": 0.0,
      "kd": 0.0,
      "lambda": 0.0,
      "lambdaS": 0.0,
      "lambdaHat": 0.0,
      "lambdaHatS": 0.0,
      "rho": 0.0,
      "qLout": 0.0
    }
  }

Response:

  {
    "grid": { "segmentCount": 500, "timeStepCount": 3600, "segmentSteps": 1800000 },
    "curves": {
      "time": [0.0, 1.0, 2.0, "..."],
      "stations": [
        {
          "distance": 12.5,
          "segmentCentre": 12.55,
          "mainChannel": [0.0, 0.0, 0.0, "..."],
          "storageZone": [0.0, 0.0, 0.0, "..."],
          "sorbed": [0.0, 0.0, 0.0, "..."]
        }
      ]
    }
  }

POST /api/fit

Compares observed points with model curves sampled at time, interpolating each
curve linearly. The response holds one entry per series, in order: the number
of points inside the simulated time span, the root-mean-square error (kg/m3)
and the Nash-Sutcliffe efficiency, which is null when the compared observations
are all equal. An entry is null when no point lies in the time span.

Request body:

  {
    "time": [0.0, 1.0, 2.0],
    "series": [
      {
        "points": [{ "time": 0.5, "concentration": 0.1 }],
        "model": [0.0, 0.2, 0.4]
      }
    ]
  }

Response:

  [{ "compared": 1, "rmse": 0.0, "nse": null }]
