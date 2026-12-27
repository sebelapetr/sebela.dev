"""What the service's environment must not hold."""

from importlib.util import find_spec


def test_orjson_is_not_installed() -> None:
    """Its open memory-safety advisories have no fixed release (the override in pyproject.toml)."""
    assert find_spec("orjson") is None
