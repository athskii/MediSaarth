import logging
from datetime import date, timedelta
from sqlalchemy import text
from app.database import Base
import app.models  # Ensure all models are registered on Base.metadata

logger = logging.getLogger("medisource.migrations")


def run_migrations(engine) -> None:
    """Safely apply incremental SQLite migrations and ensure all tables & columns exist."""
    with engine.connect() as conn:
        # Check medicines table columns
        try:
            med_columns = [row[1] for row in conn.execute(text("PRAGMA table_info(medicines)")).fetchall()]
            if med_columns:
                if "verification_status" not in med_columns:
                    logger.info("Migrating medicines table: adding verification_status column")
                    conn.execute(text("ALTER TABLE medicines ADD COLUMN verification_status VARCHAR(50) DEFAULT 'VERIFIED'"))
                    conn.commit()

                if "updated_at" not in med_columns:
                    logger.info("Migrating medicines table: adding updated_at column")
                    conn.execute(text("ALTER TABLE medicines ADD COLUMN updated_at DATETIME"))
                    conn.commit()
        except Exception as e:
            logger.warning(f"Error checking/migrating medicines table: {e}")

        # Check medicine_batches table columns
        try:
            batch_columns = [row[1] for row in conn.execute(text("PRAGMA table_info(medicine_batches)")).fetchall()]
            if batch_columns:
                if "stock_quantity" not in batch_columns:
                    logger.info("Migrating medicine_batches table: adding stock_quantity column")
                    conn.execute(text("ALTER TABLE medicine_batches ADD COLUMN stock_quantity INTEGER DEFAULT 100"))
                    conn.commit()

                if "supplier" not in batch_columns:
                    logger.info("Migrating medicine_batches table: adding supplier column")
                    conn.execute(text("ALTER TABLE medicine_batches ADD COLUMN supplier VARCHAR(200) DEFAULT 'Direct Manufacturer'"))
                    conn.commit()

                if "reorder_level" not in batch_columns:
                    logger.info("Migrating medicine_batches table: adding reorder_level column")
                    conn.execute(text("ALTER TABLE medicine_batches ADD COLUMN reorder_level INTEGER DEFAULT 20"))
                    conn.commit()
        except Exception as e:
            logger.warning(f"Error checking/migrating medicine_batches table: {e}")

        # Check orders table columns
        try:
            order_columns = [row[1] for row in conn.execute(text("PRAGMA table_info(orders)")).fetchall()]
            if order_columns:
                if "store_id" not in order_columns:
                    logger.info("Migrating orders table: adding store_id column")
                    conn.execute(text("ALTER TABLE orders ADD COLUMN store_id VARCHAR(60)"))
                if "store_name" not in order_columns:
                    logger.info("Migrating orders table: adding store_name column")
                    conn.execute(text("ALTER TABLE orders ADD COLUMN store_name VARCHAR(200)"))
                if "doctor_id" not in order_columns:
                    logger.info("Migrating orders table: adding doctor_id column")
                    conn.execute(text("ALTER TABLE orders ADD COLUMN doctor_id VARCHAR(36)"))
                if "doctor_name" not in order_columns:
                    logger.info("Migrating orders table: adding doctor_name column")
                    conn.execute(text("ALTER TABLE orders ADD COLUMN doctor_name VARCHAR(200)"))
                if "doctor_registration" not in order_columns:
                    logger.info("Migrating orders table: adding doctor_registration column")
                    conn.execute(text("ALTER TABLE orders ADD COLUMN doctor_registration VARCHAR(100)"))
                if "order_source" not in order_columns:
                    logger.info("Migrating orders table: adding order_source column")
                    conn.execute(text("ALTER TABLE orders ADD COLUMN order_source VARCHAR(50) DEFAULT 'PATIENT'"))
                conn.commit()
        except Exception as e:
            logger.warning(f"Error checking/migrating orders table: {e}")

    # Create any missing tables (e.g. stores, store_reservations, store_inventories)
    Base.metadata.create_all(bind=engine)
    logger.info("Database schema verification and migrations completed successfully.")
