import json
from db.database import get_engine
from sqlalchemy import text

def save_prediction(user_id, game_state, play_predictions):

    with get_engine().begin() as conn:
        conn.execute(
            text("""
                INSERT INTO predictions (
                    user_id,
                    game_state,
                    play_predictions
                )
                VALUES (
                    :user_id,
                    CAST(:game_state AS JSONB),
                    CAST(:play_predictions AS JSONB)
                );
            """),
            {
                "user_id": user_id,
                "game_state": json.dumps(game_state),
                "play_predictions": json.dumps(play_predictions)
            }
        )