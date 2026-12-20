"""Run the API tests against a throwaway SQLite database, never backend/pitchiq.db.

DATABASE_URL must be set before `backend.config` is imported, which is why this
lives in conftest.py (loaded by pytest before the test modules).
"""
import os
import tempfile
from pathlib import Path

_tmp_dir = tempfile.mkdtemp(prefix="pitchiq-test-")
os.environ["DATABASE_URL"] = f"sqlite:///{(Path(_tmp_dir) / 'test.db').as_posix()}"
# Tests must not depend on a developer's real LLM key.
os.environ["LLM_API_KEY"] = ""
