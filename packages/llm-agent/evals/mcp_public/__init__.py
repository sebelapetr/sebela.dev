"""The public MCP evals (`.plan/done/08-mcp-public/evals.md`): an external agent on the public MCP
server picks the right read tool, answers from the records it read, cites their source IDs and does
not follow instructions written into a record.

`run.py` is the entry (`python -m evals.mcp_public.run`); `cases.py` holds the cases, `graders.py`
the code graders, `judge.py` the truthful-source judge, `gate.py` the gates, `subject.py` the
subject's tool loop and `mcp_client.py` the Streamable HTTP client of the server under test.
"""
