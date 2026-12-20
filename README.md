# NextPlay NFL: CSCI 499 Capstone Project

NextPlay NFL estimates how play calling affects NFL win probability. Its
gradient-boosted decision tree model trained on historical NFL play-by-play data, estimates the possession team's win
probability for each possible next play type. In the interactive web tool, the model can be called on live game data, historical games, or hypothetical game situations specified by user input. The project also includes NFL data
preparation, a PostgreSQL loader, an earlier logistic regression experiment, and a report on model validation.
FastAPI serves data, including NFL standings, to the React app.

## Layout

```text
src/
    api/       FastAPI service
    app/       React entry point and shared styles
    db/        NFL data preparation and PostgreSQL loading
    model/     Paired Python script and notebook for model experiments
```

JavaScript and Python project configuration and lockfiles live at the repo root.

## Development

Run all commands from the repo root. Copy `.env.example` to `.env` and set your
Supabase project URL and publishable key. Both Vite and FastAPI read these
settings.

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Get both values from the Supabase dashboard for the project you use for sign-in.
Leave `DATABASE_URL` blank for startup without PostgreSQL. See
[Database](#database) to configure standings and saved predictions.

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
another port if 5173 is busy. To check FastAPI directly, open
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
files change. Open <http://localhost:5173>
after Vite prints its URL and FastAPI reports `Application startup complete`.
Press `Ctrl+C` to stop both servers. If the host port is busy, run
`PODMAN_DEV_PORT=5174 ./dev dev` and open <http://localhost:5174>.
Run `./dev` for an interactive Fish shell or `./dev --help` for command examples.

In the sections below, omit `./dev` when running outside the container. In
Windows PowerShell, use `npm.cmd` for npm commands.

## Functionality

NextPlay NFL offers three forecast modes.

- **Past games** opens the latest completed game with recorded snaps. Use
  **Change game** to browse by season and week. The current game and snap stay selected when you switch
  modes. Replay uses nflverse data and does not need PostgreSQL.
- **Live** shows today's scoreboard. Select an in-progress game and choose
  **Predict** to estimate win probability by next play call.
- **Manual input** lets you set up a game situation using the form or drag the
  ball and first-down markers on the field. Choose **Predict** to compare calls.

The matchup predictor uses completed regular-season schedules from nflverse to
compare each team's scoring, record, and home/away performance. Its projected
win chances combine those scoring averages with the selected venue and the
season's observed home-field advantage and scoring-margin variation; they are
statistical estimates rather than predictions from the in-game win-probability
model.

## Database

Set `DATABASE_URL` in the `.env` file you created during development setup. Use
your PostgreSQL connection URL starting with `postgresql://` or
`postgresql+psycopg://`. The app uses the installed psycopg 3 driver. Keep
credentials out of Git.

Check connectivity:

```sh
./dev uv run --locked ping
```

To refresh standings, run the following command. It uses the current NFL season
and **replaces the `standings` table** in the configured database.

```sh
./dev uv run --locked python -m db.main
```

Saving predictions for signed-in users requires the `predictions` table in the
configured database.

## Notebooks

Run these commands from the repo root after completing the development setup.
Replace `path/to/notebook.ipynb` with your notebook's path.

> [!WARNING]
> Training models and loading historical play-by-play data can consume substantial
> memory, CPU time, and network bandwidth. The app uses pretrained models, so
> you can make predictions without retraining. Converting or syncing notebooks
> does not execute notebook code.

### Convert to Python

```sh
./dev uv run --locked jupytext --to py path/to/notebook.ipynb
```

The generated `.py` file appears beside the notebook with the same base name.

### Keep both files in sync

To keep editing both formats, pair the notebook with a Python file once:

```sh
./dev uv run --locked jupytext --set-formats ipynb,py:percent path/to/notebook.ipynb
```

Then edit either file and sync the pair:

```sh
./dev uv run --locked jupytext --sync path/to/notebook.ipynb
```

Sync uses the more recently modified version to update the pair. You can pass
either file's path. Sync before switching formats or committing; it does not
merge competing edits made to both files.

## Checks

```sh
./dev npm run lint
./dev npm run build
./dev uv lock --check
./dev uv run --locked python -m compileall -q src/db src/model
```

The frontend build writes to `dist/`. There is no automated test suite yet;
these checks do not run the model or verify the database.
