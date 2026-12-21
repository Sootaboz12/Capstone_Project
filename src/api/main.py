from __future__ import annotations
import logging
import os
import re
import sys
import time
from datetime import date
from math import erf, sqrt
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Annotated, TypedDict

import httpx
import joblib
import nflreadpy as nfl
import polars as pl
import requests
from fastapi import FastAPI, HTTPException, Query, Depends
from nflreadpy.config import get_config, update_config
from nflreadpy.utils_date import get_current_season
from pydantic import BaseModel, Field, ValidationError, model_validator
from sqlalchemy import text


PROJECT_ROOT = Path(__file__).resolve().parents[2]

SRC_ROOT = PROJECT_ROOT / "src"

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))
if str(SRC_ROOT) not in sys.path:
    sys.path.insert(0, str(SRC_ROOT))

from db.database import get_engine
from model.get_live_state import get_live_state
from model.predict_play import PLAY_TYPES, predict_wp_by_play, predict_wp_baseline
from api.auth import get_optional_user
from api.save_prediction import save_prediction
from api.get_predictions import get_predictions
from api.delete_predictions import delete_prediction, clear_predictions
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()
logger = logging.getLogger(__name__)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://nextplaynfl.onrender.com",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

# A full season of play-by-play data is too large to retain for every season visited.
if "cache_mode" not in get_config().model_fields_set:
    update_config(cache_mode="filesystem")

base_line = joblib.load(SRC_ROOT / "model" / "wp_baseline_model.joblib")

model = joblib.load(SRC_ROOT / "model" / "wp_play_model.joblib")

ESPN_URL = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard"

    
class GameState(BaseModel):

    game_seconds_remaining: int = Field(ge = 0, le = 3600)
    half_seconds_remaining: int | None = Field(default = None, ge = 0, le = 1800)
    down: int = Field(ge = 0, le = 4)
    ydstogo: int = Field(ge = 1)
    yardline_100: int = Field(ge = 0, le = 100)
    score_differential: int
    posteam_timeouts_remaining: int = Field(ge=0, le=3)
    defteam_timeouts_remaining: int = Field(ge=0, le=3)
    posteam_is_home: bool
    posteam_spread: float
    
    @model_validator(mode="after")
    def _fill_half_seconds_remaining(self) -> GameState:
        if self.half_seconds_remaining is None:
            if self.game_seconds_remaining > 1800:
                self.half_seconds_remaining = self.game_seconds_remaining - 1800
            else:
                self.half_seconds_remaining = self.game_seconds_remaining

        return self

@app.get("/")
def root():
    return {"message": "NFL Win Probability API is running"}

@app.post("/predict/baseline")
def baseline_predict(game_state : GameState):
    game_dict = game_state.model_dump()
        
    result = predict_wp_baseline(base_line, game_dict)

    return {"baseline": result}

class GameStatePayload(TypedDict):
    game_seconds_remaining: int
    half_seconds_remaining: int
    down: int
    ydstogo: int
    yardline_100: int
    score_differential: int
    posteam_timeouts_remaining: int
    defteam_timeouts_remaining: int
    posteam_is_home: bool
    posteam_spread: float


def _try_save_prediction(
    user_id: str,
    game_state: GameStatePayload,
    play_predictions: dict[str, float],
    *,
    prediction_type: Literal["manual", "live"],
    home_team: str | None = None,
    away_team: str | None = None,
    game_id: str | None = None,
) -> None:
    try:
        save_prediction(
            user_id,
            game_state,
            play_predictions,
            prediction_type=prediction_type,
            home_team=home_team,
            away_team=away_team,
            game_id=game_id,
        )
    except (RuntimeError, SQLAlchemyError) as exc:
        logger.warning("Skipping %s prediction save: %s", prediction_type, exc)


@app.post("/predict")
def predict(game_state : GameState, user_id: str | None = Depends(get_optional_user)):
    game_dict: GameStatePayload = game_state.model_dump()
        
    state = predict_wp_by_play(model, game_dict).to_dict()
        
    result = {
        play: float(probability)
        for play, probability in state.items()
    }

    print("Authenticated user:", user_id)
        
    if user_id is not None:
        print("Saving prediction...")
        _try_save_prediction(user_id, game_dict, result, prediction_type="manual")

    return result

class LiveGameStateResponse(TypedDict):
    game_state: GameState
    home_team: str | None
    away_team: str | None
    game_id: str


# Live game input prediction on model in next_play_model
@app.post("/games/{event_id}/predict")
def predict_live_game(event_id: str, user_id: str | None = Depends(get_optional_user)):

    live_game = import_live_game(event_id)

    game_dict: GameStatePayload = live_game["game_state"].model_dump()
    
    predictions = predict_wp_by_play(model, game_dict).to_dict()

    result = {
        play: float(probability)
        for play, probability in predictions.items()
    }

    print("Authenticated user:", user_id)

    if user_id is not None:
        print("Saving live prediction...")
        _try_save_prediction(
            user_id,
            game_dict,
            result,
            prediction_type="live",
            home_team=live_game["home_team"],
            away_team=live_game["away_team"],
            game_id=event_id,
        )

    return {
        "game_state": game_dict,
        "play_predictions": result
    }


# import live game state and turns it into game state model ready for model
@app.get("/games/{event_id}/state")
def import_live_game(event_id: str) -> LiveGameStateResponse:

    try:
        result = get_live_state(event_id)
        
        print("Available keys:", result.keys())
        print("Returned data:", result)

    except requests.RequestException as exc:
        raise HTTPException(
            status_code=502,
            detail="Could not load live game data from ESPN.",
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=404,
            detail="Invalid game ID. Please select a valid NFL game.",
        ) from exc

    if result["state"] is None:
        raise HTTPException(
            status_code=422,
            detail=result["problems"]
        )

    try:
        validated_state = GameState.model_validate(result["state"])
    except ValidationError as exc:
        raise HTTPException(
            status_code=422,
            detail="Current live game situation is incomplete.",
        ) from exc

    return {
        "game_state": validated_state,
        "home_team": result["meta"]["home"],
        "away_team": result["meta"]["away"],
        "game_id": event_id
    }
    


class LiveGameTeam(BaseModel):
    abbreviation: str
    name: str


class LiveGame(BaseModel):
    id: str
    name: str
    away_team: LiveGameTeam
    home_team: LiveGameTeam
    state: str
    away_score: int
    home_score: int
    status: str
    period: int | None
    clock: str | None


# Return live games by default; include the full current scoreboard on request.
@app.get("/live_games")
def get_live_games(include_all: bool = False) -> list[LiveGame]:
    try:
        response = httpx.get(ESPN_URL, timeout=10)
        response.raise_for_status()
        payload = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(
            status_code=502,
            detail="Could not load the live scoreboard.",
        ) from exc

    events = payload.get("events", []) if isinstance(payload, dict) else []
    live_games: list[LiveGame] = []
    for game in events:
        status = game["status"]
        game_state = status["type"]["state"]
        if game_state not in {"in", "pre", "post"}:
            continue
        if not include_all and game_state != "in":
            continue

        competitors = game["competitions"][0]["competitors"]
        away = next(competitor for competitor in competitors if competitor["homeAway"] == "away")
        home = next(competitor for competitor in competitors if competitor["homeAway"] == "home")
        live_games.append(
            LiveGame(
                id=game["id"],
                name=game["name"],
                away_team=LiveGameTeam(
                    abbreviation=away["team"]["abbreviation"],
                    name=away["team"]["displayName"],
                ),
                home_team=LiveGameTeam(
                    abbreviation=home["team"]["abbreviation"],
                    name=home["team"]["displayName"],
                ),
                state=game_state,
                away_score=int(away.get("score") or 0),
                home_score=int(home.get("score") or 0),
                status=(
                    status["type"].get("shortDetail")
                    or ("Final" if game_state == "post" else "Live")
                ),
                period=int(status["period"]) if status.get("period") is not None else None,
                clock=status.get("displayClock"),
            )
        )

    return live_games


class PastGame(BaseModel):
    game_id: str
    week: int
    gameday: date
    gametime: str | None = None
    away_team: str
    home_team: str


class PastPlay(BaseModel):
    play_id: int
    quarter: int
    clock: str
    away_score: int
    home_score: int
    state: GameState


class AvailableReplay(BaseModel):
    season: int
    game: PastGame
    plays: list[PastPlay]


class MatchupTeamStats(BaseModel):
    team: str
    games: int
    wins: int
    losses: int
    ties: int
    points_for: int
    points_against: int
    points_for_per_game: float
    points_against_per_game: float
    win_pct: float
    home_wins: int
    home_losses: int
    home_ties: int
    away_wins: int
    away_losses: int
    away_ties: int


class MatchupPrediction(BaseModel):
    season: int
    games_sampled: int
    team_a: MatchupTeamStats
    team_b: MatchupTeamStats
    home_team: str
    probability_a: float
    probability_b: float
    expected_points_a: float
    expected_points_b: float
    expected_margin_a: float
    home_field_advantage: float
    margin_std_dev: float


class TeamSeasonRecord(TypedDict):
    games: int
    wins: int
    losses: int
    ties: int
    points_for: int
    points_against: int
    home_wins: int
    home_losses: int
    home_ties: int
    away_wins: int
    away_losses: int
    away_ties: int


SCHEDULE_TEAM_ALIASES = {"LAR": "LA"}
DEFAULT_MARGIN_STD_DEV = 13.5


def _new_team_season_record() -> TeamSeasonRecord:
    return {
        "games": 0,
        "wins": 0,
        "losses": 0,
        "ties": 0,
        "points_for": 0,
        "points_against": 0,
        "home_wins": 0,
        "home_losses": 0,
        "home_ties": 0,
        "away_wins": 0,
        "away_losses": 0,
        "away_ties": 0,
    }


def _matchup_team_stats(team: str, record: TeamSeasonRecord) -> MatchupTeamStats:
    games = record["games"]
    return MatchupTeamStats(
        team=team,
        games=games,
        wins=record["wins"],
        losses=record["losses"],
        ties=record["ties"],
        points_for=record["points_for"],
        points_against=record["points_against"],
        points_for_per_game=record["points_for"] / games,
        points_against_per_game=record["points_against"] / games,
        win_pct=(record["wins"] + record["ties"] / 2) / games,
        home_wins=record["home_wins"],
        home_losses=record["home_losses"],
        home_ties=record["home_ties"],
        away_wins=record["away_wins"],
        away_losses=record["away_losses"],
        away_ties=record["away_ties"],
    )


def load_completed_schedule(season: int) -> pl.DataFrame:
    try:
        schedule = nfl.load_schedules(season)
    except (ConnectionError, ValueError) as exc:
        raise HTTPException(status_code=502, detail="Could not load the NFL schedule.") from exc

    return schedule.filter(pl.col("home_score").is_not_null() & pl.col("away_score").is_not_null())


@app.get("/past_games")
def get_past_games(season: Annotated[int, Query(ge=1999)]) -> list[PastGame]:
    completed = (
        load_completed_schedule(season)
        .select(*PastGame.model_fields)
        .sort(["week", "gameday", "game_id"], descending=[True, False, False])
    )
    return [PastGame.model_validate(row) for row in completed.iter_rows(named=True)]

REPLAY_COLUMNS = [
    "game_id",
    "play_id",
    "qtr",
    "time",
    "posteam",
    "home_team",
    "posteam_score",
    "defteam_score",
    "spread_line",
    "play_type",
    "down",
    "game_seconds_remaining",
    "half_seconds_remaining",
    "ydstogo",
    "yardline_100",
    "score_differential",
    "posteam_timeouts_remaining",
    "defteam_timeouts_remaining",
]

CURRENT_SEASON_PBP_TTL_SECONDS = 3600


def _replay_pbp_cache_path(season: int) -> Path:
    return Path(get_config().cache_dir) / "replay_pbp" / f"play_by_play_{season}.parquet"


def _is_cached_pbp_fresh(cache_path: Path, season: int) -> bool:
    if not cache_path.is_file():
        return False
    stat = cache_path.stat()
    if stat.st_size == 0:
        return False
    if season < get_current_season():
        return True
    ttl = min(int(get_config().cache_duration), CURRENT_SEASON_PBP_TTL_SECONDS)
    return (time.time() - stat.st_mtime) < ttl


def load_replay_pbp(
    season: int,
    *,
    allow_missing: bool = False
) -> pl.DataFrame | None:

    cache_path = _replay_pbp_cache_path(season)
    if _is_cached_pbp_fresh(cache_path, season):
        try:
            return pl.read_parquet(
                cache_path,
                columns=REPLAY_COLUMNS,
                low_memory=True,
            )
        except (OSError, pl.exceptions.PolarsError):
            cache_path.unlink(missing_ok=True)

    url = (
        "https://github.com/nflverse/nflverse-data/"
        f"releases/download/pbp/play_by_play_{season}.parquet"
    )

    tmp_path: Path | None = None
    try:
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        with httpx.stream(
            "GET",
            url,
            follow_redirects=True,
            timeout=60,
        ) as response:
            if allow_missing and response.status_code == 404:
                return None

            response.raise_for_status()

            with NamedTemporaryFile(
                dir=cache_path.parent,
                prefix=f".pbp_{season}_",
                suffix=".parquet.tmp",
                delete=False,
            ) as tmp_file:
                tmp_path = Path(tmp_file.name)
                for chunk in response.iter_bytes():
                    tmp_file.write(chunk)

        os.replace(tmp_path, cache_path)
        tmp_path = None

        return pl.read_parquet(
            cache_path,
            columns=REPLAY_COLUMNS,
            low_memory=True,
        )

    except (httpx.HTTPError, OSError, pl.exceptions.PolarsError) as exc:
        if tmp_path is not None:
            tmp_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=502,
            detail="Could not load NFL play-by-play data."
        ) from exc


def replay_rows(pbp: pl.DataFrame) -> pl.DataFrame:
    # The possessing and defending teams' scores are recorded before the play.
    home_has_ball = pl.col("posteam") == pl.col("home_team")
    scrimmage_plays = [*PLAY_TYPES, "qb_kneel", "qb_spike"]
    return (
        pbp.filter(
            pl.col("play_type").is_in(scrimmage_plays)
            & pl.col("down").is_between(1, 4)
        )
        .with_columns(
            home_has_ball.alias("posteam_is_home"),
            pl.when(home_has_ball)
            .then(pl.col("posteam_score"))
            .otherwise(pl.col("defteam_score"))
            .alias("home_score"),
            pl.when(home_has_ball)
            .then(pl.col("defteam_score"))
            .otherwise(pl.col("posteam_score"))
            .alias("away_score"),
            pl.when(home_has_ball)
            .then(pl.col("spread_line"))
            .otherwise(-pl.col("spread_line"))
            .alias("posteam_spread"),
        )
        .select("game_id", "play_id", "qtr", "time", "home_score", "away_score", *GameState.model_fields)
    )


def validate_replay(rows: pl.DataFrame) -> list[PastPlay]:
    replay: list[PastPlay] = []
    for row in rows.sort("play_id").iter_rows(named=True):
        try:
            play = PastPlay(
                play_id=row["play_id"],
                quarter=row["qtr"],
                clock=row["time"],
                home_score=row["home_score"],
                away_score=row["away_score"],
                state=GameState.model_validate(row),
            )
        except ValidationError:
            # Some recorded plays lack a usable pre-snap situation.
            continue
        replay.append(play)
    return replay


@app.get("/past_games/latest")
def get_latest_replay() -> AvailableReplay | None:
    for season in range(get_current_season(), 1998, -1):
        completed = load_completed_schedule(season).select(*PastGame.model_fields)
        if completed.is_empty():
            continue

        pbp = load_replay_pbp(season, allow_missing=True)
        if pbp is None:
            continue

        rows = replay_rows(pbp)
        candidates = completed.join(rows.select("game_id").unique(), on="game_id", how="semi").sort(
            "gameday", pl.col("gametime").str.pad_start(5, "0"), "game_id",
            descending=[True, True, False], nulls_last=True,
        )
        for candidate in candidates.iter_rows(named=True):
            game = PastGame.model_validate(candidate)
            plays = validate_replay(rows.filter(pl.col("game_id") == game.game_id))
            if plays:
                return AvailableReplay(season=season, game=game, plays=plays)
    return None


@app.get("/past_games/{game_id}/plays")
def get_past_plays(game_id: str) -> list[PastPlay]:
    if re.fullmatch(r"[0-9]{4}_[0-9]{2}_[A-Z]{2,3}_[A-Z]{2,3}", game_id) is None:
        raise HTTPException(status_code=404, detail="Completed game not found.")

    season = int(game_id[:4])
    if season < 1999 or (
        load_completed_schedule(season).filter(pl.col("game_id") == game_id).is_empty()
    ):
        raise HTTPException(status_code=404, detail="Completed game not found.")

    if season > get_current_season():
        return []

    pbp = load_replay_pbp(season)
    if pbp is None:
        return []
    return validate_replay(replay_rows(pbp.filter(pl.col("game_id") == game_id)))


@app.get("/predict/matchup")
def predict_matchup(
    team_a: Annotated[str, Query(min_length=2, max_length=3, pattern=r"^[A-Z]{2,3}$")],
    team_b: Annotated[str, Query(min_length=2, max_length=3, pattern=r"^[A-Z]{2,3}$")],
    season: Annotated[int, Query(ge=1999)],
    home_team: Annotated[str, Query(min_length=2, max_length=3, pattern=r"^[A-Z]{2,3}$")],
) -> MatchupPrediction:
    if team_a == team_b:
        raise HTTPException(status_code=422, detail="Choose two different teams.")
    if home_team not in (team_a, team_b):
        raise HTTPException(status_code=422, detail="The home team must be one of the selected teams.")

    completed = load_completed_schedule(season).filter(pl.col("game_type") == "REG")
    if completed.is_empty():
        raise HTTPException(
            status_code=422,
            detail=f"No completed regular-season games are available for {season}.",
        )

    records: dict[str, TeamSeasonRecord] = {}
    game_margins: list[float] = []
    for game in completed.iter_rows(named=True):
        home_code = game["home_team"]
        away_code = game["away_team"]
        home_score = int(game["home_score"])
        away_score = int(game["away_score"])
        game_margins.append(float(home_score - away_score))

        home_record = records.setdefault(home_code, _new_team_season_record())
        away_record = records.setdefault(away_code, _new_team_season_record())
        home_record["games"] += 1
        away_record["games"] += 1
        home_record["points_for"] += home_score
        home_record["points_against"] += away_score
        away_record["points_for"] += away_score
        away_record["points_against"] += home_score

        if home_score == away_score:
            home_record["ties"] += 1
            home_record["home_ties"] += 1
            away_record["ties"] += 1
            away_record["away_ties"] += 1
        elif home_score > away_score:
            home_record["wins"] += 1
            home_record["home_wins"] += 1
            away_record["losses"] += 1
            away_record["away_losses"] += 1
        else:
            away_record["wins"] += 1
            away_record["away_wins"] += 1
            home_record["losses"] += 1
            home_record["home_losses"] += 1

    schedule_team_a = SCHEDULE_TEAM_ALIASES.get(team_a, team_a)
    schedule_team_b = SCHEDULE_TEAM_ALIASES.get(team_b, team_b)
    if schedule_team_a not in records or schedule_team_b not in records:
        raise HTTPException(
            status_code=422,
            detail=f"Both teams need at least one completed regular-season game in {season}.",
        )

    stats_a = _matchup_team_stats(team_a, records[schedule_team_a])
    stats_b = _matchup_team_stats(team_b, records[schedule_team_b])
    home_advantage = sum(game_margins) / len(game_margins)
    margin_std_dev = (
        sqrt(sum((margin - home_advantage) ** 2 for margin in game_margins) / len(game_margins))
        if len(game_margins) > 1
        else DEFAULT_MARGIN_STD_DEV
    )
    if margin_std_dev == 0:
        margin_std_dev = DEFAULT_MARGIN_STD_DEV

    neutral_points_a = (stats_a.points_for_per_game + stats_b.points_against_per_game) / 2
    neutral_points_b = (stats_b.points_for_per_game + stats_a.points_against_per_game) / 2
    home_adjustment = home_advantage / 2
    expected_points_a = neutral_points_a + (home_adjustment if home_team == team_a else -home_adjustment)
    expected_points_b = neutral_points_b + (home_adjustment if home_team == team_b else -home_adjustment)
    expected_margin_a = expected_points_a - expected_points_b
    probability_a = 0.5 * (1 + erf(expected_margin_a / (margin_std_dev * sqrt(2))))
    probability_a_pct = round(probability_a * 100, 1)

    return MatchupPrediction(
        season=season,
        games_sampled=len(game_margins),
        team_a=stats_a,
        team_b=stats_b,
        home_team=home_team,
        probability_a=probability_a_pct,
        probability_b=round(100 - probability_a_pct, 1),
        expected_points_a=round(expected_points_a, 1),
        expected_points_b=round(expected_points_b, 1),
        expected_margin_a=round(expected_margin_a, 1),
        home_field_advantage=round(home_advantage, 1),
        margin_std_dev=round(margin_std_dev, 1),
    )


# get standings data, the format is the same of Google NFL standings widget
@app.get("/standings")
def get_standings() -> list[dict[str, object]]:
    try:
        engine = get_engine()
    except RuntimeError:
        return []

    with engine.connect() as conn:
        result = conn.execute(
            text("SELECT * FROM standings")
        )
        return [dict(row) for row in result.mappings()]

# get predictions data from user id
@app.get("/predictions")
def prediction_history(
    user_id: str | None = Depends(get_optional_user)
):

    if user_id is None:
        raise HTTPException(
            status_code=401,
            detail="Authentication required"
        )

    return get_predictions(user_id)


# clear a single prediction given user_id and prediction_id
@app.delete("/predictions/{prediction_id}")
def remove_prediction(prediction_id: int, user_id: str | None = Depends(get_optional_user)
):

    if user_id is None:
        raise HTTPException(
            status_code=401,
            detail="Authentication required"
        )

    deleted = delete_prediction(user_id, prediction_id)

    if deleted == 0:
        raise HTTPException(
            status_code=404,
            detail="Prediction not found"
        )

    return {"message": "Prediction deleted successfully"}


# clear all predictions given user_id
@app.delete("/predictions")
def remove_all_predictions(user_id: str | None = Depends(get_optional_user)):

    if user_id is None:
        raise HTTPException(
            status_code=401,
            detail="Authentication required"
        )

    deleted = clear_predictions(user_id)

    return {
        "message": "Prediction history cleared",
        "deleted_count": deleted
    }


