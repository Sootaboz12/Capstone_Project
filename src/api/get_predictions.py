from db.database import get_engine
from sqlalchemy import text


def get_predictions(user_id):

    with get_engine().connect() as conn:
        result = conn.execute(
            text("""
                SELECT *
                FROM public.predictions
                WHERE user_id = :user_id
                ORDER BY created_at DESC, id DESC;
            """),
            {
                "user_id": user_id
            }
        )

        return [dict(row) for row in result.mappings()]
    
    