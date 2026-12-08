# Agent context

Read `README.md` for the project layout, setup, and validation commands.

NextPlay NFL is a desktop-only web app. Design and validate the UI for desktop
browsers.

Use type hints in new or edited Python code, including structured types for
dictionary inputs with known fields rather than a bare `dict`.

**Running the model requires explicit user permission because it uses substantial
resources.** This includes running experiment scripts, executing model notebook
cells, and importing scripts that run the model at import time. Cleanup, refactoring,
and validation requests do not grant that permission. Syntax checks and Jupytext
synchronization are allowed. FastAPI startup loads saved model files. Play
prediction requests run the model, including those sent by the past-game replay UI.

Keep repo cleanup to layout, documentation, and required path/import updates. The
user does not own subsystem implementations. Preserve source behavior, dependency
lists, package and command names, UI, and notebook contents unless explicitly
asked to change them.

The standings refresh (`python -m db.main`) truncates and repopulates
`public.standings`. Skip it during validation. `ping` opens a PostgreSQL
connection. For offline import checks, explicitly set `DATABASE_URL` to an
empty string to override any connection URL in `.env`.

`src/model/model_testing.py` and `src/model/model_testing.ipynb` are a Jupytext
pair. Sync after editing either file using the README command.
