"""
database.py - Database Management for Customer Support Assistant.

Supports:
1. Google Cloud SQL (PostgreSQL) in production / Cloud Run via Unix socket or TCP.
2. Local SQLite fallback for seamless local development and automated testing.

Environment Variables for Cloud SQL / PostgreSQL:
- INSTANCE_CONNECTION_NAME: e.g. "learned-falcon-448716-b2:us-central1:customer-postgres-db"
- DB_USER: PostgreSQL username (default: "postgres")
- DB_PASS: PostgreSQL password
- DB_NAME: PostgreSQL database name (default: "customer_db")
- DB_HOST: Host or socket dir (default: "/cloudsql/<INSTANCE_CONNECTION_NAME>" if instance given, or "127.0.0.1")
- DB_PORT: Port (default: "5432")
- DATABASE_URL: Alternative full connection URI (e.g. "postgresql://user:pass@host:port/dbname")
"""

import os
import sqlite3
from typing import Any, Dict, List, Optional

try:
    import psycopg2
    import psycopg2.extras
    PSYCOPG2_AVAILABLE = True
except ImportError:
    PSYCOPG2_AVAILABLE = False


# Compute default local SQLite path
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data")
DEFAULT_DB_PATH = os.path.join(DATA_DIR, "customer.db")


def is_postgres_configured() -> bool:
    """Returns True if PostgreSQL or Cloud SQL environment variables are defined."""
    if not PSYCOPG2_AVAILABLE:
        return False
    return bool(
        os.getenv("DATABASE_URL")
        or os.getenv("INSTANCE_CONNECTION_NAME")
        or os.getenv("DB_NAME")
    )


def get_db_connection():
    """
    Returns an active database connection and engine type ('postgres' or 'sqlite').
    """
    if is_postgres_configured():
        try:
            db_url = os.getenv("DATABASE_URL")
            if db_url:
                conn = psycopg2.connect(db_url)
                return conn, "postgres"
            else:
                instance_connection_name = os.getenv("INSTANCE_CONNECTION_NAME")
                user = os.getenv("DB_USER", "postgres")
                password = os.getenv("DB_PASS", "")
                dbname = os.getenv("DB_NAME", "customer_db")
                port = os.getenv("DB_PORT", "5432")

                # Cloud Run attaches Cloud SQL instances to /cloudsql/<INSTANCE_CONNECTION_NAME>
                if instance_connection_name:
                    host = os.getenv("DB_HOST", f"/cloudsql/{instance_connection_name}")
                    # In local development outside Cloud Run, the /cloudsql socket will not exist
                    if not (host.startswith("/cloudsql/") and not os.path.exists(host)):
                        conn = psycopg2.connect(
                            dbname=dbname,
                            user=user,
                            password=password,
                            host=host,
                        )
                        return conn, "postgres"
                elif os.getenv("DB_HOST"):
                    host = os.getenv("DB_HOST", "127.0.0.1")
                    conn = psycopg2.connect(
                        dbname=dbname,
                        user=user,
                        password=password,
                        host=host,
                        port=port,
                    )
                    return conn, "postgres"
        except psycopg2.OperationalError:
            # Fall back to SQLite if PostgreSQL is unreachable (e.g. offline local dev)
            pass

    # SQLite fallback
    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DEFAULT_DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn, "sqlite"


def execute_query(
    sql: str,
    params: tuple = (),
    fetch: Optional[str] = None,
    commit: bool = False,
) -> Any:
    """
    Executes a parameterized SQL query across PostgreSQL or SQLite.
    Automatically adapts placeholders (%s for PostgreSQL, ? for SQLite).
    """
    conn, engine = get_db_connection()
    try:
        # Adapt SQL placeholders: SQL written with %s
        if engine == "sqlite":
            adapted_sql = sql.replace("%s", "?")
            cursor = conn.cursor()
        else:
            adapted_sql = sql
            cursor = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)

        cursor.execute(adapted_sql, params)

        result = None
        if fetch == "one":
            row = cursor.fetchone()
            result = dict(row) if row else None
        elif fetch == "all":
            rows = cursor.fetchall()
            result = [dict(row) for row in rows]
        elif fetch == "count":
            row = cursor.fetchone()
            if row:
                result = list(row.values())[0] if isinstance(row, dict) else row[0]
            else:
                result = 0

        if commit:
            conn.commit()

        cursor.close()
        return result
    finally:
        conn.close()


def init_db(db_path: str = DEFAULT_DB_PATH) -> None:
    """
    Initializes the database tables and sample data.
    Works for both Cloud SQL PostgreSQL and SQLite.
    """
    conn, engine = get_db_connection()
    try:
        cursor = conn.cursor()

        # 1. Customers Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS customers (
                customer_id VARCHAR(50) PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                email VARCHAR(100) NOT NULL
            )
        """)

        # 2. Orders Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS orders (
                order_id VARCHAR(50) PRIMARY KEY,
                customer_id VARCHAR(50) NOT NULL,
                product VARCHAR(150) NOT NULL,
                status VARCHAR(50) NOT NULL,
                expected_delivery VARCHAR(100) NOT NULL,
                FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
            )
        """)

        # 3. Support Tickets Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS support_tickets (
                ticket_id VARCHAR(50) PRIMARY KEY,
                customer_id VARCHAR(50) NOT NULL,
                order_id VARCHAR(50),
                issue TEXT NOT NULL,
                status VARCHAR(50) NOT NULL
            )
        """)
        conn.commit()

        # Check if seeding is needed
        cursor.execute("SELECT COUNT(*) FROM customers")
        count_row = cursor.fetchone()
        count = count_row[0] if count_row else 0

        if count == 0:
            _seed_sample_data(conn, engine)

        cursor.close()
    finally:
        conn.close()


def _seed_sample_data(conn, engine: str) -> None:
    """Seeds sample customers, orders, and tickets."""
    cursor = conn.cursor()

    customers = [
        ("C101", "Alex Johnson", "alex@example.com"),
        ("C102", "Brenda Smith", "brenda@example.com"),
        ("C103", "Carlos Ruiz", "carlos@example.com"),
        ("C104", "Diana Prince", "diana@example.com"),
        ("C105", "Evan Wright", "evan@example.com"),
    ]
    orders = [
        ("101", "C101", "Laptop", "Shipped", "tomorrow"),
        ("102", "C101", "Wireless Mouse", "Delivered", "Delivered 2 days ago"),
        ("103", "C102", "Noise-Cancelling Headphones", "Processing", "in 3 days"),
        ("104", "C103", "Smartwatch", "Delivered", "Delivered yesterday"),
        ("105", "C104", "Mechanical Keyboard", "Shipped", "Friday"),
    ]
    tickets = [
        ("TKT-1001", "C102", "103", "Package delayed beyond estimated date", "Open"),
        ("TKT-1002", "C103", "104", "Bluetooth pairing issue with smartwatch", "Resolved"),
    ]

    placeholder = "%s" if engine == "postgres" else "?"

    cursor.executemany(
        f"INSERT INTO customers (customer_id, name, email) VALUES ({placeholder}, {placeholder}, {placeholder})",
        customers,
    )
    cursor.executemany(
        f"INSERT INTO orders (order_id, customer_id, product, status, expected_delivery) VALUES ({placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder})",
        orders,
    )
    cursor.executemany(
        f"INSERT INTO support_tickets (ticket_id, customer_id, order_id, issue, status) VALUES ({placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder})",
        tickets,
    )

    conn.commit()
    cursor.close()


# ---------------------------------------------------------
# Parameterized Query Helper Functions (Used by Agent Tools)
# ---------------------------------------------------------

def get_customer_by_id(customer_id: str, db_path: str = DEFAULT_DB_PATH) -> Optional[Dict[str, Any]]:
    """Fetches customer details by customer_id."""
    return execute_query(
        "SELECT customer_id, name, email FROM customers WHERE customer_id = %s",
        (customer_id.strip(),),
        fetch="one",
    )


def get_order_by_id(order_id: str, db_path: str = DEFAULT_DB_PATH) -> Optional[Dict[str, Any]]:
    """Fetches order details by order_id."""
    return execute_query(
        "SELECT order_id, customer_id, product, status, expected_delivery FROM orders WHERE order_id = %s",
        (order_id.strip(),),
        fetch="one",
    )


def get_orders_by_customer(customer_id: str, db_path: str = DEFAULT_DB_PATH) -> List[Dict[str, Any]]:
    """Fetches all orders placed by a specific customer."""
    return execute_query(
        "SELECT order_id, customer_id, product, status, expected_delivery FROM orders WHERE customer_id = %s",
        (customer_id.strip(),),
        fetch="all",
    )


def create_ticket(
    customer_id: str,
    order_id: Optional[str],
    issue: str,
    db_path: str = DEFAULT_DB_PATH,
) -> Dict[str, Any]:
    """Creates a new support ticket and returns the created ticket details."""
    count = execute_query(
        "SELECT COUNT(*) FROM support_tickets",
        fetch="count",
    )
    next_num = 1001 + (count or 0)
    ticket_id = f"TKT-{next_num}"
    clean_order_id = order_id.strip() if order_id else None

    execute_query(
        "INSERT INTO support_tickets (ticket_id, customer_id, order_id, issue, status) VALUES (%s, %s, %s, %s, %s)",
        (ticket_id, customer_id.strip(), clean_order_id, issue.strip(), "Open"),
        commit=True,
    )

    return {
        "ticket_id": ticket_id,
        "customer_id": customer_id,
        "order_id": clean_order_id,
        "issue": issue,
        "status": "Open",
    }


def get_ticket_by_id(ticket_id: str, db_path: str = DEFAULT_DB_PATH) -> Optional[Dict[str, Any]]:
    """Fetches support ticket details by ticket_id."""
    return execute_query(
        "SELECT ticket_id, customer_id, order_id, issue, status FROM support_tickets WHERE ticket_id = %s",
        (ticket_id.strip(),),
        fetch="one",
    )


def get_all_customers() -> List[Dict[str, Any]]:
    """Fetches all customers ordered by customer_id."""
    return execute_query(
        "SELECT customer_id, name, email FROM customers ORDER BY customer_id",
        fetch="all",
    ) or []


def get_all_orders() -> List[Dict[str, Any]]:
    """Fetches all orders ordered by order_id."""
    return execute_query(
        "SELECT order_id, customer_id, product, status, expected_delivery FROM orders ORDER BY order_id",
        fetch="all",
    ) or []


def get_all_tickets() -> List[Dict[str, Any]]:
    """Fetches all support tickets ordered newest first."""
    return execute_query(
        "SELECT ticket_id, customer_id, order_id, issue, status FROM support_tickets ORDER BY ticket_id DESC",
        fetch="all",
    ) or []


if __name__ == "__main__":
    print(f"Postgres configured: {is_postgres_configured()}")
    init_db()
    sample = get_order_by_id("101")
    print("Sample order 101:", sample)
