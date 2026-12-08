import json
from db.database import get_engine
from sqlalchemy import text

def save_prediction(user_id, game_state, play_predictions, prediction_type="manual", home_team=None, away_team=None, game_id=None):

    with get_engine().begin() as conn:
        conn.execute(
            text("""
                INSERT INTO predictions (
                    user_id,
                    game_state,
                    play_predictions,
                    prediction_type,
                    home_team,
                    away_team,
                    game_id
                )
                VALUES (
                    :user_id,
                    CAST(:game_state AS JSONB),
                    CAST(:play_predictions AS JSONB),
                    :prediction_type,
                    :home_team,
                    :away_team,
                    :game_id
                );
            """),
            {
                "user_id": user_id,
                "game_state": json.dumps(game_state),
                "play_predictions": json.dumps(play_predictions),
                "prediction_type": prediction_type,
                "home_team": home_team,
                "away_team": away_team,
                "game_id": game_id

            }
        )