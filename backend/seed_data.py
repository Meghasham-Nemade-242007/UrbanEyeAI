import logging
from backend.database import init_db

logger = logging.getLogger("urbaneye.seed")

def seed_database_if_empty():
    """
    Initializes database tables.
    Seed data generation disabled per user specification.
    The system starts with 0 pre-loaded videos and 0 fake detections.
    """
    init_db()
    logger.info("Database initialized. Ready for user video upload.")
