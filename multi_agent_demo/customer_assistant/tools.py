"""
tools.py - Google ADK Tools for Customer Support Multi-Agent System.

This module defines Python functions that the ADK agents call as tools.
It demonstrates:
1. SQLite database integration with parameterized queries.
2. ADK State Management using ToolContext.
3. State Scopes:
   - Session scope: 'order_id', 'customer_id', 'customer_name', 'current_issue'
   - User scope: 'user:name' (persists across sessions for the same user)
   - Application scope: 'app:company' (shared across all users and sessions)
   - Temporary scope: 'temp:lookup_result' (ephemeral per turn)
"""

from typing import Any, Dict, List, Optional
from google.adk.tools import ToolContext

# Import database operations
from . import database


# Ensure database is initialized whenever tools module is loaded
database.init_db()


# =========================================================
# ROOT AGENT TOOLS (Identification & Context Setup)
# =========================================================

def save_customer_info(
    customer_id: str,
    name: str,
    tool_context: Optional[ToolContext] = None,
) -> Dict[str, Any]:
    """
    Saves and verifies customer identity in the conversation session state.

    Args:
        customer_id: The unique customer identifier (e.g., 'C101').
        name: The customer's full name (e.g., 'Alex').
        tool_context: Injected by Google ADK to access and mutate state.

    Returns:
        A dictionary with the customer information and verification status.
    """
    clean_id = customer_id.strip().upper()
    clean_name = name.strip()

    # Verify if customer exists in the SQLite database
    db_customer = database.get_customer_by_id(clean_id)

    if tool_context is not None:
        # 1. Session-level state (available across turns in this session)
        tool_context.state["customer_id"] = clean_id
        tool_context.state["customer_name"] = clean_name

        # 2. User-level state ('user:' prefix, persists across sessions for this user)
        tool_context.state["user:name"] = clean_name

        # 3. Temporary state ('temp:' prefix, ephemeral request-level data)
        tool_context.state["temp:lookup_result"] = f"Identified customer {clean_id}"

    return {
        "status": "success",
        "customer_id": clean_id,
        "name": clean_name,
        "verified_in_db": db_customer is not None,
        "message": f"Customer {clean_name} (ID: {clean_id}) has been identified.",
    }


# =========================================================
# ORDER AGENT TOOLS
# =========================================================

def get_order_details(
    order_id: str = "",
    tool_context: Optional[ToolContext] = None,
) -> Dict[str, Any]:
    """
    Retrieves status, product name, and delivery date for a specific order.
    If order_id is not supplied, it reads order_id from session state.

    Args:
        order_id: The order ID to look up (e.g., '101'). If omitted, session state is checked.
        tool_context: Injected by Google ADK to access and mutate state.

    Returns:
        Order details dictionary including product, status, and expected delivery.
    """
    clean_order_id = order_id.strip()

    # Fall back to session state if order_id was not explicitly provided in the user prompt
    if not clean_order_id and tool_context is not None:
        clean_order_id = str(tool_context.state.get("order_id", "")).strip()

    if not clean_order_id:
        return {
            "error": "No order ID was provided and no previous order ID was found in session state."
        }

    # Query SQLite database safely
    order = database.get_order_by_id(clean_order_id)

    if not order:
        return {"error": f"Order #{clean_order_id} was not found in our records."}

    if tool_context is not None:
        # Remember this order ID in session state for follow-up questions (e.g., 'What about its delivery?')
        tool_context.state["order_id"] = clean_order_id
        # Ephemeral lookup status
        tool_context.state["temp:lookup_result"] = f"Retrieved order {clean_order_id}"

    return {
        "order_id": order["order_id"],
        "customer_id": order["customer_id"],
        "product": order["product"],
        "status": order["status"],
        "expected_delivery": order["expected_delivery"],
    }


def get_customer_orders(
    customer_id: str = "",
    tool_context: Optional[ToolContext] = None,
) -> Dict[str, Any]:
    """
    Retrieves all past and current orders for a customer.
    If customer_id is not supplied, it checks session state.

    Args:
        customer_id: The customer ID (e.g., 'C101'). If omitted, session state is checked.
        tool_context: Injected by Google ADK to access state.

    Returns:
        A dictionary containing the list of orders found for this customer.
    """
    clean_id = customer_id.strip().upper()

    if not clean_id and tool_context is not None:
        clean_id = str(tool_context.state.get("customer_id", "")).strip().upper()

    if not clean_id:
        return {"error": "Please provide a customer ID to list orders."}

    orders = database.get_orders_by_customer(clean_id)
    return {
        "customer_id": clean_id,
        "count": len(orders),
        "orders": orders,
    }


# =========================================================
# CUSTOMER SUPPORT AGENT TOOLS
# =========================================================

def create_support_ticket(
    issue: str,
    customer_id: str = "",
    order_id: str = "",
    tool_context: Optional[ToolContext] = None,
) -> Dict[str, Any]:
    """
    Creates a new customer support ticket in SQLite and records it in session state.

    Args:
        issue: Detailed description of the problem (e.g., 'The laptop is not turning on.').
        customer_id: Customer identifier. If omitted, fetched from session state.
        order_id: Associated order ID. If omitted, fetched from session state.
        tool_context: Injected by Google ADK to read and update session state.

    Returns:
        Details of the created ticket including the new ticket ID.
    """
    # Recover customer_id from state if not passed
    clean_customer_id = customer_id.strip().upper()
    if not clean_customer_id and tool_context is not None:
        clean_customer_id = str(tool_context.state.get("customer_id", "C101")).strip().upper()
    if not clean_customer_id:
        clean_customer_id = "C101"

    # Recover order_id from state if not passed
    clean_order_id = order_id.strip()
    if not clean_order_id and tool_context is not None:
        clean_order_id = str(tool_context.state.get("order_id", "")).strip()

    # Save current issue into session state
    if tool_context is not None:
        tool_context.state["current_issue"] = issue
        tool_context.state["temp:lookup_result"] = f"Created support ticket for {clean_customer_id}"

    # Insert into SQLite database
    ticket = database.create_ticket(
        customer_id=clean_customer_id,
        order_id=clean_order_id if clean_order_id else None,
        issue=issue,
    )

    return {
        "ticket_id": ticket["ticket_id"],
        "customer_id": ticket["customer_id"],
        "order_id": ticket["order_id"],
        "issue": ticket["issue"],
        "status": ticket["status"],
        "message": f"Support ticket {ticket['ticket_id']} has been successfully created.",
    }


def get_support_ticket(
    ticket_id: str,
    tool_context: Optional[ToolContext] = None,
) -> Dict[str, Any]:
    """
    Retrieves the status and details of an existing support ticket.

    Args:
        ticket_id: The ticket ID (e.g., 'TKT-1001').
        tool_context: Injected by Google ADK.

    Returns:
        Support ticket details or an error if not found.
    """
    clean_id = ticket_id.strip().upper()
    ticket = database.get_ticket_by_id(clean_id)

    if not ticket:
        return {"error": f"Support ticket '{clean_id}' was not found."}

    return {
        "ticket_id": ticket["ticket_id"],
        "customer_id": ticket["customer_id"],
        "order_id": ticket["order_id"],
        "issue": ticket["issue"],
        "status": ticket["status"],
    }


# =========================================================
# FAQ AGENT TOOLS & PREDEFINED DATA
# =========================================================

FAQ_DATA: Dict[str, str] = {
    "hours": "Customer support is open Monday through Friday, 9:00 AM to 6:00 PM EST. Email support is available on weekends from 10:00 AM to 4:00 PM EST.",
    "refunds": "We offer a 30-day money-back guarantee. Items must be returned in their original packaging. Once received, refunds are processed within 5 to 7 business days to your original payment method.",
    "returns": "To return an item, contact support to receive a prepaid return label. Drop off the package at any authorized courier location within 30 days of purchase.",
    "services": "We specialize in consumer electronics including laptops, smartphones, wireless accessories, and full manufacturer warranty support.",
    "shipping": "Standard shipping takes 3-5 business days and is free on all orders over $50. Express 2-day and overnight shipping options are available at checkout.",
    "contact": "You can reach customer support by email at support@example.com or by calling 1-800-555-0199.",
}


def get_faq_info(topic: str = "all") -> Dict[str, Any]:
    """
    Returns predefined FAQ information regarding store policies, hours, refunds, and services.

    Args:
        topic: FAQ topic ('hours', 'refunds', 'returns', 'services', 'shipping', 'contact', or 'all').

    Returns:
        A dictionary with FAQ answers.
    """
    clean_topic = topic.strip().lower()

    if clean_topic in FAQ_DATA:
        return {
            "topic": clean_topic,
            "answer": FAQ_DATA[clean_topic],
        }

    # Return all FAQ entries if topic is 'all' or unmatched
    return {
        "faqs": FAQ_DATA,
    }
