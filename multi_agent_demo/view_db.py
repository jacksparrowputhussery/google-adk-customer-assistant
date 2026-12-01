"""
view_db.py - Helper script to view the contents of the local SQLite database.

Run this at any time from your terminal to inspect:
- Customers
- Orders
- Support Tickets (including tickets newly created by the agent!)
"""

import os
import sqlite3

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "customer.db")


def print_table(title: str, query: str):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute(query)
    rows = cursor.fetchall()
    conn.close()

    print(f"\n{'=' * 65}")
    print(f" {title.upper()} ({len(rows)} records)")
    print(f"{'=' * 65}")

    if not rows:
        print("  (Table is currently empty)")
        return

    # Print column headers
    columns = rows[0].keys()
    header_line = " | ".join(f"{col:18}" for col in columns)
    print(header_line)
    print("-" * len(header_line))

    # Print rows
    for row in rows:
        row_line = " | ".join(f"{str(row[col] if row[col] is not None else ''):18}" for col in columns)
        print(row_line)


def main():
    if not os.path.exists(DB_PATH):
        print(f"Database file not found at: {DB_PATH}")
        print("Run 'python3 -m customer_assistant.database' to initialize it.")
        return

    print(f"Inspecting SQLite Database at: {DB_PATH}")
    print_table("Customers Table", "SELECT * FROM customers")
    print_table("Orders Table", "SELECT * FROM orders")
    print_table("Support Tickets Table", "SELECT * FROM support_tickets")
    print("\n" + "=" * 65)


if __name__ == "__main__":
    main()
