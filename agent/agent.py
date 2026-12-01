from google.adk.agents import Agent

root_agent = Agent(
    name="simple_assistant",
    model="gemini-flash-latest",
    description="A simple AI assistant.",
    instruction="""
        You are a helpful AI assistant.
        Answer user questions clearly and concisely.
        Be friendly and provide accurate information.
    """
)