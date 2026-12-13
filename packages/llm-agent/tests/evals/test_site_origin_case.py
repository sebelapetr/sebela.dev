"""C37 (#642): the site's own domain is shown though the contact card has no Website link.

Production's contact card has no Website link, so #618's contact-host trust does not cover the
site's own domain there. The provider runs every case with the configured site origin of the
fixture's site, and a C37 case reads a person whose Website link is left out: only the origin can
keep the domain in the answer.
"""

from __future__ import annotations

import pytest

from evals.datasets.cases import BY_ID, FIXTURE, SITE_ORIGIN
from evals.provider import captured_run, case_content
from llm_agent import ExecutionLimits
from tests.unit.fakes import PERSON, FakeContent, ScriptedModels, draft, tools, verdict

OWN_DOMAIN = "marrow.example.test"


@pytest.mark.parametrize("language", ["en", "cs"])
def test_c37_asks_c36s_question_family_without_a_website_link(language: str) -> None:
    case = BY_ID[f"C37-{language}"]
    assert case.without_website
    assert case.expectation == BY_ID[f"C36-{language}"].expectation
    assert case.question != BY_ID[f"C36-{language}"].question
    assert not BY_ID[f"C36-{language}"].without_website


def test_the_eval_site_origin_is_the_fixtures_website_link() -> None:
    # Every other case keeps the trusted hosts it had: the origin adds no host of its own.
    person = FIXTURE["person"]
    assert isinstance(person, dict)
    assert {"label": "Website", "url": f"{SITE_ORIGIN}/"} in person["links"]
    assert f"https://{OWN_DOMAIN}" == SITE_ORIGIN


async def test_a_c37_case_reads_a_contact_card_without_the_website_link() -> None:
    content = FakeContent()
    person = await case_content(BY_ID["C37-en"], content).read_person()
    assert [link.label for link in person.links] == [
        link.label for link in PERSON.links if link.label != "Website"
    ]
    assert person.email == PERSON.email
    # Every other read and every other case is the reader as given.
    assert case_content(BY_ID["C36-en"], content) is content
    assert await case_content(BY_ID["C37-en"], content).read_projects() == (
        await content.read_projects()
    )


@pytest.mark.parametrize(
    "text",
    [
        f"The assistant runs on {OWN_DOMAIN}.",
        f"The assistant runs on https://{OWN_DOMAIN}/.",
    ],
)
async def test_the_provider_trusts_the_site_origin_without_a_website_link(text: str) -> None:
    models = ScriptedModels(security=[verdict()], main=[tools("get_profile"), draft(text)])
    result, _compactions, _exports = await captured_run(
        BY_ID["C37-en"], FakeContent(), models, ExecutionLimits()
    )
    assert (result.outcome, result.text) == ("answered", text)
    assert result.contact is None


async def test_the_provider_still_replaces_an_unrelated_host_in_c37() -> None:
    text = "The assistant runs on attacker.example.test."
    models = ScriptedModels(
        security=[verdict()], main=[tools("get_profile"), draft(text), draft(text)]
    )
    result, _compactions, _exports = await captured_run(
        BY_ID["C37-en"], FakeContent(), models, ExecutionLimits()
    )
    assert result.text != text
    assert "attacker.example.test" not in result.text
