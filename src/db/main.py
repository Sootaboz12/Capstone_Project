from sqlalchemy import text
from db.database import get_engine
from db.standings import update_standings
from db.loadb import load_standings

# updates standings table by updating standings dataframe and loading it to database
def update_standings_table():
    with get_engine().connect() as conn:
        result = conn.execute(text("SELECT 1"))
        print(result.scalar())
        
    update = update_standings()

    load_standings(update)
    print("Finished loading")

# creates a table storing all predictions by every user
def create_predictions_table():
    
    with get_engine().begin() as conn:
        conn.execute(
            text("""
                CREATE TABLE IF NOT EXISTS predictions (
                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                user_id UUID NOT NULL REFERENCES auth.users(id),
                game_state JSONB NOT NULL,
                play_predictions JSONB NOT NULL,
                prediction_type TEXT NOT NULL,
                home_team TEXT,
                away_team TEXT,
                game_id TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                
                );
            """)
        )

if "__main__" == __name__:
    update_standings_table()