"""The settings: fake by default, paid only on explicit opt-in, never a default host or port."""

from __future__ import annotations

from pathlib import Path

import pytest

from ai_service.config import ConfigError, Settings
from tests.fakes import CONTROL_TOKEN, ENV, TOKEN


def env(**overrides: str) -> dict[str, str]:
    values = {**ENV, **overrides}
    return {name: value for name, value in values.items() if value != "-"}


def test_the_fake_model_with_the_answer_scenario_is_the_default() -> None:
    settings = Settings.from_env(env())
    assert settings.model == "fake"
    assert settings.fake_scenario == "answer"
    assert settings.max_operations == 4
    assert settings.admission_wait_s == 2.0
    assert settings.allow_paid is False


def test_the_secrets_never_print() -> None:
    settings = Settings.from_env(env())
    assert TOKEN not in repr(settings)
    assert CONTROL_TOKEN not in repr(settings)


@pytest.mark.parametrize(
    "missing", ["AI_SERVICE_HOST", "LLM_AGENT_PORT", "AI_SERVICE_API_URL", "AI_SERVICE_TOKEN"]
)
def test_the_environment_settings_have_no_default(missing: str) -> None:
    with pytest.raises(ConfigError, match=missing):
        Settings.from_env(env(**{missing: "-"}))


def test_a_short_generation_token_is_refused() -> None:
    with pytest.raises(ConfigError, match="AI_SERVICE_TOKEN"):
        Settings.from_env(env(AI_SERVICE_TOKEN="x" * 31))


def test_a_short_control_token_is_refused() -> None:
    with pytest.raises(ConfigError, match="AI_SERVICE_CONTROL_TOKEN"):
        Settings.from_env(env(AI_SERVICE_CONTROL_TOKEN="x" * 31))


def test_the_two_tokens_must_differ() -> None:
    with pytest.raises(ConfigError, match="differ"):
        Settings.from_env(env(AI_SERVICE_CONTROL_TOKEN=TOKEN))


def test_the_api_url_must_be_http() -> None:
    with pytest.raises(ConfigError, match="AI_SERVICE_API_URL"):
        Settings.from_env(env(AI_SERVICE_API_URL="file:///etc/passwd"))


def test_an_unknown_scenario_is_refused() -> None:
    with pytest.raises(ConfigError, match="AI_SERVICE_FAKE_SCENARIO"):
        Settings.from_env(env(AI_SERVICE_FAKE_SCENARIO="leak"))


@pytest.mark.parametrize(
    ("name", "value"),
    [("AI_SERVICE_MAX_OPERATIONS", "5"), ("AI_SERVICE_ADMISSION_WAIT_S", "2.5")],
)
def test_the_admission_bounds_cannot_be_raised(name: str, value: str) -> None:
    with pytest.raises(ConfigError, match=name):
        Settings.from_env(env(**{name: value}))


def test_anthropic_is_refused_without_the_explicit_flag() -> None:
    with pytest.raises(ConfigError, match="AI_SERVICE_ALLOW_PAID"):
        Settings.from_env(
            env(
                AI_SERVICE_MODEL="anthropic",
                AI_SERVICE_DAILY_CEILING_USD="0.25",
                ANTHROPIC_API_KEY="fictional-key",
            )
        )


def test_anthropic_is_refused_without_a_daily_ceiling() -> None:
    with pytest.raises(ConfigError, match="AI_SERVICE_DAILY_CEILING_USD"):
        Settings.from_env(
            env(
                AI_SERVICE_MODEL="anthropic",
                AI_SERVICE_ALLOW_PAID="true",
                ANTHROPIC_API_KEY="fictional-key",
            )
        )


def test_anthropic_is_refused_without_the_provider_key() -> None:
    with pytest.raises(ConfigError, match="secret wrapper"):
        Settings.from_env(
            env(
                AI_SERVICE_MODEL="anthropic",
                AI_SERVICE_ALLOW_PAID="true",
                AI_SERVICE_DAILY_CEILING_USD="0.25",
            )
        )


def test_anthropic_with_the_flag_the_ceiling_and_the_key_is_accepted() -> None:
    settings = Settings.from_env(
        env(
            AI_SERVICE_MODEL="anthropic",
            AI_SERVICE_ALLOW_PAID="true",
            AI_SERVICE_DAILY_CEILING_USD="0.25",
            ANTHROPIC_API_KEY="fictional-key",
        )
    )
    assert settings.model == "anthropic"
    assert settings.daily_ceiling_usd == 0.25
    assert "fictional-key" not in repr(settings)


def test_the_paid_flag_accepts_only_true_or_false() -> None:
    with pytest.raises(ConfigError, match="AI_SERVICE_ALLOW_PAID"):
        Settings.from_env(env(AI_SERVICE_ALLOW_PAID="yes"))


def test_the_fake_test_channels_are_read_as_absolute_paths(tmp_path: Path) -> None:
    calls = tmp_path / "calls.jsonl"
    gate = tmp_path / "gate"
    settings = Settings.from_env(
        env(AI_SERVICE_FAKE_CALLS_FILE=str(calls), AI_SERVICE_FAKE_GATE_FILE=str(gate))
    )
    assert settings.fake_calls_file == calls
    assert settings.fake_gate_file == gate


def test_the_fake_test_channels_are_off_by_default() -> None:
    settings = Settings.from_env(env())
    assert settings.fake_calls_file is None
    assert settings.fake_gate_file is None


@pytest.mark.parametrize("name", ["AI_SERVICE_FAKE_CALLS_FILE", "AI_SERVICE_FAKE_GATE_FILE"])
def test_a_fake_test_channel_must_be_an_absolute_path(name: str) -> None:
    with pytest.raises(ConfigError, match=name):
        Settings.from_env(env(**{name: "relative/calls.jsonl"}))


@pytest.mark.parametrize("name", ["AI_SERVICE_FAKE_CALLS_FILE", "AI_SERVICE_FAKE_GATE_FILE"])
def test_a_fake_test_channel_is_refused_with_the_paid_model(name: str, tmp_path: Path) -> None:
    with pytest.raises(ConfigError, match=name):
        Settings.from_env(
            env(
                AI_SERVICE_MODEL="anthropic",
                AI_SERVICE_ALLOW_PAID="true",
                AI_SERVICE_DAILY_CEILING_USD="0.25",
                ANTHROPIC_API_KEY="fictional-key",
                **{name: str(tmp_path / "channel")},
            )
        )


LANGSMITH = {
    "AI_SERVICE_LANGSMITH_API_URL": "https://langsmith.example.test/",
    "AI_SERVICE_LANGSMITH_API_KEY": "lsv2_pt_fictional-secret-0000",
    "AI_SERVICE_LANGSMITH_PROJECT": "sebela-chat-fictional",
}


def test_the_trace_export_is_off_by_default() -> None:
    assert Settings.from_env(env()).langsmith is None


@pytest.mark.parametrize("how", ["unset", "blank"])
@pytest.mark.parametrize("missing", sorted(LANGSMITH))
def test_the_trace_export_is_off_unless_every_langsmith_setting_is_set(
    missing: str, how: str
) -> None:
    settings = {name: value for name, value in LANGSMITH.items() if name != missing}
    if how == "blank":
        settings[missing] = "  "
    assert Settings.from_env(env(**settings)).langsmith is None


def test_the_trace_export_reads_the_langsmith_settings_and_never_prints_the_key() -> None:
    settings = Settings.from_env(env(**LANGSMITH))
    assert settings.langsmith is not None
    assert settings.langsmith.api_url == "https://langsmith.example.test"
    assert settings.langsmith.api_key.get_secret_value() == "lsv2_pt_fictional-secret-0000"
    assert settings.langsmith.project == "sebela-chat-fictional"
    assert settings.langsmith.environment == "development"
    assert "lsv2_pt_fictional-secret-0000" not in repr(settings)


def test_the_langsmith_environment_is_configurable() -> None:
    settings = Settings.from_env(env(**LANGSMITH, AI_SERVICE_LANGSMITH_ENVIRONMENT="production"))
    assert settings.langsmith is not None
    assert settings.langsmith.environment == "production"


@pytest.mark.parametrize("value", ["Production", "a b", "x" * 41])
def test_an_invalid_langsmith_environment_is_refused(value: str) -> None:
    with pytest.raises(ConfigError, match="AI_SERVICE_LANGSMITH_ENVIRONMENT"):
        Settings.from_env(env(**LANGSMITH, AI_SERVICE_LANGSMITH_ENVIRONMENT=value))


@pytest.mark.parametrize("url", ["ftp://x.test", "http://langsmith.example.test"])
def test_the_langsmith_api_url_must_be_https(url: str) -> None:
    # The API key travels in a header; it never leaves over plain http.
    with pytest.raises(ConfigError, match="AI_SERVICE_LANGSMITH_API_URL must be an https URL"):
        Settings.from_env(env(**{**LANGSMITH, "AI_SERVICE_LANGSMITH_API_URL": url}))


@pytest.mark.parametrize("value", ["chat\r\nx-api-key: stolen", "chat/../other", "x" * 101])
def test_a_langsmith_project_outside_a_header_safe_name_is_refused(value: str) -> None:
    # The project travels as a request header and, for deletion, as a query value.
    with pytest.raises(ConfigError, match="AI_SERVICE_LANGSMITH_PROJECT"):
        Settings.from_env(env(**{**LANGSMITH, "AI_SERVICE_LANGSMITH_PROJECT": value}))


@pytest.mark.parametrize(
    "name",
    ["LANGSMITH_TRACING", "LANGSMITH_TRACING_V2", "LANGCHAIN_TRACING", "LANGCHAIN_TRACING_V2"],
)
@pytest.mark.parametrize("value", ["true", "True", "1"])
def test_langchains_own_langsmith_tracing_is_refused(name: str, value: str) -> None:
    # LangChain's tracer would send every prompt, answer and tool result to LangSmith: visitor
    # text the metadata-only export never carries (threat 15, #617).
    with pytest.raises(ConfigError, match=name):
        Settings.from_env(env(**{name: value}))


@pytest.mark.parametrize("value", ["", "false", "False"])
def test_langchains_tracing_switched_off_explicitly_is_accepted(value: str) -> None:
    assert Settings.from_env(env(LANGSMITH_TRACING=value)).langsmith is None


def test_the_trace_detector_folder_is_off_by_default() -> None:
    assert Settings.from_env(env(**LANGSMITH)).trace_detector_dir is None


def test_the_trace_detector_folder_is_read_as_an_absolute_path(tmp_path: Path) -> None:
    settings = Settings.from_env(env(**LANGSMITH, AI_SERVICE_TRACE_DETECTOR_DIR=str(tmp_path)))
    assert settings.trace_detector_dir == tmp_path


def test_the_trace_detector_folder_must_be_absolute() -> None:
    with pytest.raises(ConfigError, match="AI_SERVICE_TRACE_DETECTOR_DIR"):
        Settings.from_env(env(**LANGSMITH, AI_SERVICE_TRACE_DETECTOR_DIR="models/ner"))


def test_the_fictional_model_is_refused_in_the_production_storage_environment() -> None:
    with pytest.raises(ConfigError, match="AI_SERVICE_MODEL") as refused:
        Settings.from_env(env(AI_SERVICE_ENVIRONMENT="production"))
    assert "fictional" in str(refused.value)


@pytest.mark.parametrize("environment", ["production", " Production "])
def test_an_explicit_fictional_model_is_refused_in_production_too(environment: str) -> None:
    with pytest.raises(ConfigError, match="AI_SERVICE_MODEL"):
        Settings.from_env(env(AI_SERVICE_MODEL="fake", AI_SERVICE_ENVIRONMENT=environment))


@pytest.mark.parametrize("environment", ["development", "test", "smoke", "-"])
def test_the_fictional_model_runs_in_every_other_storage_environment(environment: str) -> None:
    settings = Settings.from_env(env(AI_SERVICE_ENVIRONMENT=environment))
    assert settings.model == "fake"


def test_the_paid_model_is_accepted_in_the_production_storage_environment() -> None:
    settings = Settings.from_env(
        env(
            AI_SERVICE_MODEL="anthropic",
            AI_SERVICE_ALLOW_PAID="true",
            AI_SERVICE_DAILY_CEILING_USD="0.2",
            ANTHROPIC_API_KEY="provider-key",
            AI_SERVICE_ENVIRONMENT="production",
        )
    )
    assert settings.model == "anthropic"


def test_the_site_origin_is_unset_by_default() -> None:
    # Fails closed: without the setting the Output Guard trusts no extra host (#642).
    assert Settings.from_env(env()).site_origin is None


@pytest.mark.parametrize(
    ("value", "origin"),
    [
        ("https://site.example.test", "https://site.example.test"),
        ("https://Site.Example.Test/", "https://site.example.test"),
        ("HTTP://site.example.test", "http://site.example.test"),
    ],
)
def test_the_site_origin_is_read_as_an_origin(value: str, origin: str) -> None:
    settings = Settings.from_env(env(AI_SERVICE_SITE_ORIGIN=value))
    assert settings.site_origin == origin


@pytest.mark.parametrize(
    "value",
    [
        "site.example.test",
        "ftp://site.example.test",
        "https://user@site.example.test",
        "https://site.example.test/blog",
        "https://site.example.test/?q=1",
    ],
)
def test_an_invalid_site_origin_is_refused(value: str) -> None:
    with pytest.raises(ConfigError, match="AI_SERVICE_SITE_ORIGIN"):
        Settings.from_env(env(AI_SERVICE_SITE_ORIGIN=value))
