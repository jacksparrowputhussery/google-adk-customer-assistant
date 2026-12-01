"""
customer_assistant package.

Exports the root_agent for Google ADK discovery and runners.
"""

from .agent import root_agent, order_agent, support_agent, faq_agent

__all__ = ["root_agent", "order_agent", "support_agent", "faq_agent"]
