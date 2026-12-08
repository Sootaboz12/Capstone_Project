from sqlalchemy import text
from db.database import get_engine


# stores the engines that loads dataframes into the database

def load_standings(update_standings):

    with get_engine().begin() as conn:

        conn.execute(text("TRUNCATE TABLE public.standings"))

        update_standings.write_database(
            table_name="public.standings",
            connection=conn,
            if_table_exists="append",
            engine="sqlalchemy",
        )


