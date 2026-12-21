# AGENTS.md

- Desktop-only web app—design and validate UI for desktop browsers.
- Type-hint new or edited Python code, using structured types (`TypedDict`, Pydantic) instead of bare `dict` for known fields.
- Ask before running model training or validation scripts/notebooks (multi-season downloads and fitting); running FastAPI and pretrained predictions is fine.
- Do not run `python -m db.main` during validation (it truncates `public.standings`). Use `DATABASE_URL=""` to override `.env` for offline import checks.
