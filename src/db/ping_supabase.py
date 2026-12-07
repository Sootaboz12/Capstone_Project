from sqlalchemy import text
from db.database import get_engine

def main():
    with get_engine().connect() as conn:
        conn.execute(text("SELECT 1"))
        print("Supabase ping successful")
        
if __name__ == "__main__":
    main()