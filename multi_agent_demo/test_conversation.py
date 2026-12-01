"""
test_conversation.py - Automated Conversation & Context Continuation Test.

Demonstrates the required interview conversation flow:
1. User: "My customer ID is C101. My name is Alex."
   -> Agent greets Alex.
2. User: "Track my order 101."
   -> Agent reports laptop order is shipped and expected tomorrow.
3. User: "What about its delivery?"
   -> Agent uses session state to answer without asking for order ID.
4. User: "I also have an issue with it."
   -> Agent asks to describe the issue.
5. User: "The laptop is not turning on. Create a support ticket."
   -> Agent creates ticket in SQLite and confirms with ticket ID.
"""

import asyncio
import os
import sys
from dotenv import load_dotenv

# Ensure customer_assistant package is findable
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
load_dotenv()

from customer_assistant.agent import root_agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types


async def run_dialogue():
    print("=" * 65)
    print("STARTING GOOGLE ADK MULTI-AGENT CUSTOMER SUPPORT DEMONSTRATION")
    print("=" * 65)

    # 1. Initialize In-Memory Session Service
    session_service = InMemorySessionService()

    # 2. Create a session for customer Alex
    user_id = "alex_c101"
    session = await session_service.create_session(
        app_name="customer_assistant",
        user_id=user_id,
    )
    session_id = session.id
    print(f"[Session Created] ID: {session_id} | User: {user_id}\n")

    # 3. Create ADK Runner
    runner = Runner(
        agent=root_agent,
        session_service=session_service,
        app_name="customer_assistant",
    )

    # 4. Required multi-turn test conversation
    conversation_script = [
        "My customer ID is C101. My name is Alex.",
        "Track my order 101.",
        "What about its delivery?",
        "I also have an issue with it.",
        "The laptop is not turning on. Create a support ticket.",
    ]

    for step_num, query in enumerate(conversation_script, 1):
        print(f"-----------------------------------------------------------------")
        print(f"[Turn {step_num}] USER: {query}")
        print(f"-----------------------------------------------------------------")

        msg = types.Content(role="user", parts=[types.Part.from_text(text=query)])
        agent_reply = ""
        active_agent = "assistant"

        async for event in runner.run_async(
            session_id=session_id,
            user_id=user_id,
            new_message=msg,
        ):
            if event.author:
                active_agent = event.author
            if event.content and event.content.parts:
                for part in event.content.parts:
                    if part.text:
                        agent_reply += part.text

        print(f"[{active_agent.upper()}]: {agent_reply.strip()}\n")

        # Pause between turns to stay within Gemini Free Tier rate limits (5-15 RPM)
        await asyncio.sleep(6.0)

    # 5. Inspect and verify final session state
    final_session = await session_service.get_session(
        app_name="customer_assistant",
        user_id=user_id,
        session_id=session_id,
    )

    print("=" * 65)
    print("SESSION STATE PERSISTENCE VERIFICATION:")
    print("=" * 65)
    state_dict = final_session.state if isinstance(final_session.state, dict) else final_session.state.to_dict()
    for key, val in state_dict.items():
        scope = (
            "User Scope" if key.startswith("user:")
            else "Application Scope" if key.startswith("app:")
            else "Temporary Scope" if key.startswith("temp:")
            else "Session Scope"
        )
        print(f"• {key:20} : {val} ({scope})")

    print("\nDemonstration completed successfully!")


if __name__ == "__main__":
    asyncio.run(run_dialogue())
