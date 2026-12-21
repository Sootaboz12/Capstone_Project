# NextPlay NFL

**CSCI 499 Capstone Project**

On fourth and two, how does the offense's chance of winning compare across a
run, a pass, a punt, and a field goal attempt? NextPlay NFL lets you explore
that question in a desktop browser using historical games, live NFL data, or
a situation you set up yourself.

The app estimates the probability that the team with the ball wins the game.
It compares each play call with a baseline estimate for the same game state.
A higher estimate reflects patterns in historical games and does not establish
that switching calls would cause a team to win more often.

## Features

- **Past games** opens the latest completed game with recorded snaps. Choose
  **Change game** to browse by season and week. The selected game and snap
  persist when you switch forecast modes.
- **Live** shows today's ESPN scoreboard. Select an in-progress game and
  choose **Predict** to compare the next play calls.
- **Manual input** lets you change the score, clock, down, distance, timeouts,
  pregame spread, and field position, or start from a preset. Drag the ball
  and first-down markers to adjust the field.
- **Saved predictions** lets signed-in users sort, export to CSV, or delete
  their manual and live forecasts. Accounts support email sign-up, login,
  and password recovery.

## Technology stack

| Area | Tools |
| --- | --- |
| Web app | React, TypeScript, Vite |
| API | Python, FastAPI, Uvicorn |
| Data preparation | nflreadpy, Polars, pandas, PyArrow |
| Modeling | scikit-learn, NumPy, joblib |
| Accounts and storage | Supabase Auth, PostgreSQL, SQLAlchemy, psycopg 3 |

See [package.json](package.json) and [pyproject.toml](pyproject.toml) for
dependencies. The setup commands install the versions recorded in
[package-lock.json](package-lock.json) and [uv.lock](uv.lock).

## Repository layout

```text
public/              Favicons and static assets
report/              Project proposal, abstract, and LaTeX resources
src/
    api/             FastAPI endpoints, authentication, and prediction storage
    app/             React frontend entry point, routes, and shared styles
        components/  Shared UI, field visualization, and replay controls
        lib/         API client, Supabase client, auth hook, team data, and CSV export
        pages/       Forecast, saved predictions, and account pages
    db/              Standings calculations and PostgreSQL helpers
    model/           Training, validation, pretrained models, inference, and obsolete-models/
```

## Installation and setup

Use a desktop browser and run commands from the repository root. Choose
[direct setup](#run-directly-on-linux-or-windows) with Node.js 24, uv, and
Python 3.12 or [Podman on Linux](#run-with-podman-on-linux). Both options
use the bundled models. No training is required.

Internet access is needed to install dependencies, sign in, and fetch NFL data.
Replay downloads a season's play-by-play data from nflverse. For a demo without
a live game or PostgreSQL, try the [manual walkthrough](#usage).

### Environment variables

Copy [.env.example](.env.example) once, before starting either server.

| Linux | Windows PowerShell |
| --- | --- |
| `cp .env.example .env` | `Copy-Item .env.example .env` |

Set the following values in `.env` using your Supabase project's dashboard.
Both the frontend and API read the Supabase settings at startup, even for
guest use.

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
DATABASE_URL=
```

Leave `DATABASE_URL` blank for a guest demo. Sign out before making predictions
without a database because the API automatically saves signed-in manual and
live predictions. See [Database](#database) to enable saved predictions and
database utilities.

### Run directly on Linux or Windows

Install Node.js 24 and [uv](https://docs.astral.sh/uv/getting-started/installation/).
Set up Python and install the locked Python dependencies on either platform.
If your checkout is in a OneDrive folder, run `$env:UV_LINK_MODE = "copy"` in
Windows PowerShell before `uv sync --locked`.

```sh
uv python install 3.12
uv sync --locked
```

Install the frontend dependencies using the command for your shell.

| Linux | Windows PowerShell |
| --- | --- |
| `npm ci` | `npm.cmd ci` |

Start FastAPI in one terminal and wait for `Application startup complete`.
Keep this terminal running. Vite expects the API on port 8000.

```sh
uv run --locked uvicorn src.api.main:app --reload --host 127.0.0.1 --port 8000
```

Start Vite in a second terminal, also from the repo root.

| Linux | Windows PowerShell |
| --- | --- |
| `npm run dev` | `npm.cmd run dev` |

Open the URL Vite prints. The default is <http://localhost:5173>, and Vite picks
another port if 5173 is busy. To choose a port explicitly, use
`npm run dev -- --port 5174` (PowerShell: `npm.cmd run dev -- --port 5174`).
Keep FastAPI on port 8000 to match the [Vite proxy](vite.config.ts).

To check FastAPI directly, open
<http://127.0.0.1:8000/> and look for `NFL Win Probability API is running`.
Press `Ctrl+C` in each terminal to stop both servers.

### Run with Podman on Linux

The development container provides Node.js 24, Python 3.12, uv, and Fish.
Install Podman and run these commands as your regular user.

```bash
podman info
podman build --tag localhost/capstone-dev:latest --file Containerfile.dev .
./dev npm ci
./dev uv sync --locked
./dev dev
```

`./dev dev` starts both servers in one container and reloads FastAPI when Python
files change. Wait for Vite to start **and** FastAPI to report
`Application startup complete`. Open <http://localhost:5173> by default.
Press `Ctrl+C` to stop both servers.

If the host port is busy, Podman requires an explicit alternative. For example,
run `PODMAN_DEV_PORT=5174 ./dev dev` and open <http://localhost:5174>.
Vite still prints its internal port 5173. Use the **host port** in your browser.
FastAPI stays inside the container on port 8000. Open `/api/` on the same
host port to check that the proxy returns `NFL Win Probability API is running`.

Run `./dev` for an interactive Fish shell or `./dev --help` for command examples.

In the sections below, omit `./dev` when running outside the container. In
Windows PowerShell, use `npm.cmd` for npm commands.

## Usage

Use the app address from your setup above for every page. For example,
if your app runs at `http://localhost:5174`, the manual forecast is at
`http://localhost:5174/manual-input`.

1. Select **Manual input** or go to `/manual-input`.
2. Set **Down** to 4 and **Yards to go** to 2. Put the ball on the opponent's
   35-yard line and give the offense a three-point deficit.
3. Choose **Predict**. Compare the run, pass, punt, and field goal estimates
   with the baseline. Each percentage describes the chance of winning the
   game. The four estimates represent different choices and need not sum to 100%.
4. Change **Down** to 3 and predict again. Only run and pass are available
   on the first three downs.

With storage configured, log in and make a manual or live prediction. Open
**Saved predictions** from the account menu and choose **Export CSV** to
download the current list.

FastAPI exposes [interactive API documentation](http://127.0.0.1:8000/docs)
when running directly. Calling prediction endpoints runs the model.

## Database

For saved predictions, use the PostgreSQL database belonging to your Supabase
Auth project so that `public.predictions` can reference `auth.users`. Set
`DATABASE_URL` in `.env` to a `postgresql://` or `postgresql+psycopg://`
connection URL and restart FastAPI. Keep this credential out of Git and out of
browser-facing `VITE_` variables.

### Initialize a fresh database

Run the following SQL once in the Supabase SQL editor for a new project.
`public.predictions` is required for saved predictions; `public.standings` is
only needed if you run the standings loader or call the FastAPI `/standings`
endpoint. The API connects directly as a database role with access to these
tables, while row-level security keeps them closed to direct browser access by
default.

```sql
CREATE TABLE public.standings (
    team text PRIMARY KEY,
    team_name text,
    team_conf text,
    team_division text,
    wins integer,
    losses integer,
    ties integer,
    winning_percent double precision,
    pf integer,
    pa integer,
    home_record text,
    away_record text,
    streak text
);

CREATE TABLE public.predictions (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth.users(id),
    game_state jsonb NOT NULL,
    play_predictions jsonb NOT NULL,
    prediction_type text NOT NULL,
    home_team text,
    away_team text,
    game_id text,
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.standings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;
```

The backend connection needs permission to read and write these tables
under row-level security (for example, as the table owner). For existing
databases, compare the columns before making changes.
`create_predictions_table()` in [src/db/main.py](src/db/main.py) creates
`predictions` without enabling row-level security, and running
`python -m db.main` only refreshes `public.standings` without creating either
table.

### Check connectivity and load standings

```sh
./dev uv run --locked ping
```

> [!WARNING]
> The next command **truncates and repopulates** `public.standings` using
> completed regular-season games from the current NFL season. Check the target
> database before running it. Skip this step if you only need saved predictions.

```sh
./dev uv run --locked python -m db.main
```

## Machine learning

FastAPI loads two pretrained models from [src/model/](src/model/) at startup.
The [inference code](src/model/predict_play.py) uses the game and half clocks,
down, yards to go, field position, score differential, remaining timeouts,
home possession, and pregame point spread. Earlier archived model experiments
are kept in [src/model/obsolete-models/](src/model/obsolete-models/).

| File | Question answered |
| --- | --- |
| `wp_baseline_model.joblib` | How likely is the offense to win given the current game state? |
| `wp_play_model.joblib` | How does that estimate vary with the next play type? |

### Training and validation

The [training script](src/model/point_spread_updated_model.py) requests
2006–2026 play-by-play data from [nflverse](https://github.com/nflverse/nflverse-data)
through nflreadpy. It trains through 2024 and tests on 2025 and later games.
It fits and saves two histogram-based gradient boosting classifiers. The
script also defines a logistic regression baseline, but its training step
is commented out.

The [validation report](src/model/model_validation_report.ipynb) compares
two ways of dividing the data. Both keep all plays from a game together so
the same game's outcome cannot appear in both training and test data.

| Split | Training | Validation | Test | Reported test Brier score |
| --- | --- | --- | --- | --- |
| By season | 2006–2022 | 2023–2024 | 2025 onward | 0.1584 |
| Random by game | 70% | 15% | 15% | 0.1524 |

These are the report's December 2026 results for the state-only model.
Lower Brier scores indicate smaller squared probability errors. A constant
50% forecast scores 0.25. The report also examines calibration, log loss,
ROC AUC, and overfitting. New games and data corrections can change the results.

### Reproduce the experiments

> [!WARNING]
> Training and historical data downloads can consume substantial memory,
> CPU time, and network bandwidth. Work in a separate checkout to avoid
> overwriting the bundled models.

After direct setup, open the notebooks in a Jupyter-compatible editor and
select the project's `.venv` Python kernel. To repeat training, open the
[point-spread notebook](src/model/point_spread_updated_model.ipynb) with
`src/model/` as the kernel's working directory. Run the cells in order
through **both** `joblib.dump` calls. The notebook writes the files in its
working directory. Later cells demonstrate live data access.

To repeat the validation report, install its additional plotting dependency
with `uv pip install matplotlib` in the project environment, then run the
report's cells in order. Matplotlib is outside the project's locked dependencies.

## Notebook development

The archived experiment pair
[model_testing.ipynb](src/model/obsolete-models/model_testing.ipynb) and
[model_testing.py](src/model/obsolete-models/model_testing.py) is paired with
Jupytext. After editing either file in a Jupytext pair, sync before switching
formats or committing.

```sh
./dev uv run --locked jupytext --sync src/model/obsolete-models/model_testing.ipynb
```

Sync copies the newer version to its partner without executing the notebook.
It cannot merge competing edits. [point_spread_updated_model.ipynb](src/model/point_spread_updated_model.ipynb)
and [point_spread_updated_model.py](src/model/point_spread_updated_model.py)
are not paired with Jupytext. For another notebook, substitute its path in one
of the following commands.

```sh
# Create a standalone Python copy.
./dev uv run --locked jupytext --to py path/to/notebook.ipynb

# Or pair the two formats for ongoing edits.
./dev uv run --locked jupytext --set-formats ipynb,py:percent path/to/notebook.ipynb
```

## Checks

```sh
./dev npm run lint
./dev npm run build
./dev uv lock --check
./dev uv run --locked python -m compileall -q src/api src/db src/model
```

The frontend build writes to `dist/`. There is no automated test suite yet.
These checks do not run the model or verify the database.
