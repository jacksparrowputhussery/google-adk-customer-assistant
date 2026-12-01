"""
agent.py - Google ADK Multi-Agent Customer Support System.

This module defines:
1. Three Specialist Agents:
   - Order Agent (order tracking, SQLite queries, session state for order_id)
   - Customer Support Agent (complaint handling, troubleshooting, ticket creation)
   - FAQ Agent (business hours, refund/return policies, company services)
2. Root Coordinator Agent:
   - Greet customers and save identity to state.
   - Automatically delegate tasks to specialist agents using native ADK sub_agents.
   - Handle multi-intent queries and combine responses.
"""

import os
from dotenv import load_dotenv
from google.adk.agents import Agent
from google.adk.workflow._retry_config import RetryConfig

# Import tools
from .tools import (
    save_customer_info,
    get_order_details,
    get_customer_orders,
    create_support_ticket,
    get_support_ticket,
    get_faq_info,
)

# Load environment variables (.env file)
base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
env_path = os.path.join(base_dir, ".env")
load_dotenv(env_path)

# Ensure Google AI Studio API key mode is enabled (NOT Vertex AI)
os.environ.setdefault("GOOGLE_GENAI_USE_ENTERPRISE", "FALSE")

# Model configuration: Use free-tier friendly model gemini-2.5-flash by default
MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

# Safe retry configuration for free-tier rate limits (429 RESOURCE_EXHAUSTED)
# The Gemini API asks for a ~5 second delay if the 5-15 RPM per-minute limit is briefly reached.
standard_retry = RetryConfig(
    max_attempts=5,
    initial_delay=6.0,
    max_delay=30.0,
    backoff_factor=1.5,
)


# =========================================================
# 1. SPECIALIST AGENT: Order Agent
# =========================================================
order_agent = Agent(
    name="order_agent",
    model=MODEL_NAME,
    retry_config=standard_retry,
    description=(
        "Specialist agent that tracks customer orders, checks delivery statuses, "
        "and retrieves order history from the SQLite database. Remembers the active order ID."
    ),
    instruction="""
    You are the Order Tracking Specialist.
    
    Responsibilities:
    1. Track orders using the `get_order_details` tool.
       - If the user provides an order ID (e.g. '101'), pass it to `get_order_details(order_id=...)`.
       - If the user asks a follow-up question (e.g., 'What about its delivery?') without specifying an order ID,
         call `get_order_details()` without an argument so it retrieves the order from session state.
       - Answer with the product name, order status, and expected delivery date clearly and concisely.
    2. Check customer order history using `get_customer_orders(customer_id=...)`.
    3. If neither the user nor session state provides an order ID, ask the customer for their order ID.
    """,
    tools=[get_order_details, get_customer_orders],
)


# =========================================================
# 2. SPECIALIST AGENT: Customer Support Agent
# =========================================================
support_agent = Agent(
    name="support_agent",
    model=MODEL_NAME,
    retry_config=standard_retry,
    description=(
        "Specialist agent that handles customer complaints, product troubleshooting, "
        "creates support tickets in SQLite, and retrieves existing support tickets."
    ),
    instruction="""
    You are the Customer Support Specialist.
    
    Responsibilities:
    1. Handle customer complaints, technical malfunctions, and product issues.
    2. When a user mentions they have an issue with their item (e.g., 'I also have an issue with it'):
       - Acknowledge their concern empathetically.
       - Ask them to describe the specific issue if they haven't described it yet (e.g., 'Could you describe the issue?').
    3. When the customer describes the issue and asks to create a support ticket (e.g., 'The laptop is not turning on. Create a support ticket.'):
       - Call the `create_support_ticket(issue=...)` tool.
       - The tool will automatically use the active customer_id and order_id from session state.
       - Confirm that the support ticket has been created and provide the ticket ID and status.
    4. When a user asks about an existing ticket, call `get_support_ticket(ticket_id=...)`.
    """,
    tools=[create_support_ticket, get_support_ticket],
)


# =========================================================
# 3. SPECIALIST AGENT: FAQ Agent
# =========================================================
faq_agent = Agent(
    name="faq_agent",
    model=MODEL_NAME,
    retry_config=standard_retry,
    description=(
        "Specialist agent that answers frequently asked questions regarding company services, "
        "business hours, return policies, refund rules, and contact information."
    ),
    instruction="""
    You are the FAQ Specialist.
    
    Responsibilities:
    1. Answer questions about:
       - Working hours (Mon-Fri 9AM-6PM EST, weekend email 10AM-4PM).
       - Return & refund policy (30-day money-back guarantee, 5-7 business days refund).
       - Products and services.
       - Shipping and contact information.
    2. Use the `get_faq_info` tool to fetch accurate policy details.
    3. Always give clear, polite, and factual answers based on guidelines.
    """,
    tools=[get_faq_info],
)


# =========================================================
# 4. ROOT AGENT: Coordinator
# =========================================================
root_agent = Agent(
    name="coordinator_agent",
    model=MODEL_NAME,
    retry_config=standard_retry,
    description=(
        "Primary Customer Support Coordinator. Understands customer inquiries, "
        "manages session identification, and delegates tasks to specialist sub-agents."
    ),
    instruction="""
    You are the primary Customer Support Coordinator.
    
    Responsibilities:
    1. Greeting and Identification:
       - When a customer introduces themselves (e.g., 'My customer ID is C101. My name is Alex.'),
         call the `save_customer_info(customer_id=..., name=...)` tool to record their identity in session state.
       - Greet them warmly by their name (e.g., 'Hello Alex! How can I help you?').
    2. Delegation:
       - For order status, shipment tracking, or delivery questions -> delegate to `order_agent`.
       - For product defects, troubleshooting, or support tickets -> delegate to `support_agent`.
       - For store hours, return policies, refund timelines, or company questions -> delegate to `faq_agent`.
    3. Multi-Intent Handling:
       - If the user asks multiple things in a single message (e.g. 'Track order 101 and what is your return policy?'),
         coordinate with both `order_agent` and `faq_agent`, and synthesize their answers into a single coherent response.
    4. Context Continuation:
       - Maintain conversation context across turns. If the customer refers to an earlier order or issue,
         let the specialist agents utilize the existing session context and state.
    """,
    tools=[save_customer_info],
    sub_agents=[order_agent, support_agent, faq_agent],
)
