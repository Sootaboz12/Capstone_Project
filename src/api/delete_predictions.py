from db.database import get_engine
from sqlalchemy import text


def delete_prediction(user_id, prediction_id):

    with get_engine().begin() as conn:
        result = conn.execute(
            text("""
                DELETE FROM public.predictions
                WHERE user_id = :user_id
                AND id = :prediction_id;
            """),
            {
                "user_id": user_id,
                "prediction_id": prediction_id
            }
        )

        return result.rowcount


def clear_predictions(user_id):

    with get_engine().begin() as conn:
        result = conn.execute(
            text("""
                DELETE FROM public.predictions
                WHERE user_id = :user_id;
            """),
            {
                "user_id": user_id
            }
        )

        return result.rowcount