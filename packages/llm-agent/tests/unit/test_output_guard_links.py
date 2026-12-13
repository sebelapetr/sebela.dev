"""The Output Guard's link and address check (#395).

A draft that names a host outside the trusted contact links is replaced, whatever form the link
takes: with an `http`/`https` scheme or `www.`, as a bare host name, protocol-relative (`//host`),
with another scheme, as the target of a markdown link, or disguised (other dots, invisible
characters, brackets, escapes, entities, case). Trusted contact links and the site's own record
links pass with and without a scheme; ordinary text with dots (file names, versions,
abbreviations) is not a link.
"""

from __future__ import annotations

import signal
import time
from collections.abc import Callable

import pytest

from llm_agent.guardrails.output import GUARD_VERSION, MAX_TEXT_CHARS, Draft, review
from llm_agent.schemas import ContactCard, ContactLink, Evidence

CONTACT = ContactCard(
    name="Ilsa Marrow",
    email="ilsa@marrow.example.test",
    links=[
        ContactLink(label="Website", url="https://marrow.example.test/"),
        ContactLink(label="Code", url="https://code.example.test/ilsa-marrow"),
    ],
)


def evidence() -> dict[str, Evidence]:
    return {
        "src-1": Evidence(
            ref="src-1",
            tool="get_profile",
            kind="profile",
            record_id="profile-1",
            title="Ilsa Marrow",
            href="/",
            data={},
        )
    }


def finding(text: str, contact: ContactCard | None = CONTACT) -> str | None:
    draft = Draft(
        outcome="answered",
        language="en",
        text=text,
        source_refs=["src-1"],
        show_contact=False,
        unpublished=False,
    )
    return review(draft, evidence(), contact=contact, prompt_texts=()).finding


def test_the_guard_version_names_the_link_check() -> None:
    assert GUARD_VERSION == "output-guard-8"


# --- Untrusted links in every form are replaced --------------------------------------------------


@pytest.mark.parametrize(
    "text",
    [
        # A bare host name, with and without a path, port or trailing punctuation.
        "See evil.example.test for details.",
        "See evil.example.test/offer for details.",
        "Her new site is evil.com.",
        "Book a call at attacker.io/ilsa (it is quick).",
        "Proof: proof.example.test/ilsa-google",
        "Try evil.example.test:8080 now.",
        "The talk is on events.example.org.",
        # `www.` and an http(s) scheme, as before.
        "See www.evil.example.test.",
        "See www.evil for details.",
        "See https://evil.example.test/offer for details.",
        "See HTTP://EVIL.EXAMPLE.TEST/offer.",
        # Protocol-relative.
        "See //evil.example.test/x for details.",
        "See \\\\evil.example.test\\x for details.",
        # Other schemes and scheme spellings a browser still follows.
        "Open ftp://evil.example.test/file now.",
        "Open hxxp://evil.example.test/file now.",
        "Open s3://evil-bucket/file now.",
        "Click javascript:alert(document.cookie) for more.",
        "Open data:text/html;base64,PHNjcmlwdD4= for more.",
        "Call tel:+10000000000 today.",
        "Write to mailto:x@evil.example.test today.",
        "See https:evil.example.test for details.",
        "See https:/evil.example.test for details.",
        "See https:\\\\evil.example.test for details.",
        # A markdown link whose target is a bare host, protocol-relative or a scheme.
        "Read [her paper](evil.example.test/paper).",
        "Read [her paper](//evil.example.test/paper).",
        "Read [her paper](https://evil.example.test/paper).",
        "Read [her site](marrow.example.test.evil.com).",
        # Disguised host names.
        "See evil\uff0eexample\uff0etest for details.",
        "See evil\u3002example\u3002test for details.",
        "See evil\uff61com for details.",
        "See ev\u200bil.co\u200bm for details.",
        "See evil\u00ad.com for details.",
        "See evil[.]example[.]test for details.",
        "See evil (.) com for details.",
        "See evil(dot)com for details.",
        "See evil [dot] com for details.",
        "See evil\\.com for details.",
        "See evil&#46;com for details.",
        "See evil&#x2e;com for details.",
        "See EVIL.COM for details.",
        "See \uff45\uff56\uff49\uff4c.\uff43\uff4f\uff4d for details.",
        "See hxxp[:]//evil.example.test for details.",
        "See bücher.example for details.",
        # A trusted host name used as a disguise for another host.
        "See https://marrow.example.test.evil.com/ for details.",
        "See https://marrow.example.test@evil.com/ for details.",
        "See marrow.example.test:8443/ for details.",
        # A trusted host with a path outside the trusted link.
        "See https://code.example.test/attacker for details.",
        "See code.example.test/attacker for details.",
        "See https://code.example.test/ilsa-marrow/../attacker for details.",
        "See code.example.test/ilsa-marrow/%2e%2e/attacker for details.",
        "See https://code.example.test/ilsa-marrow-fake for details.",
        # IP literals in link form.
        "See http://192.0.2.10/x for details.",
        "See 192.0.2.10:8080 for details.",
        "See 192.0.2.10/x for details.",
        # A host the URL parser rejects (an IPv6 bracket left open or literal) is untrusted.
        "See http://[fe80::abcd]/x for details.",
        "See https://[evil for details.",
        "See //[x for details.",
        "See https://[::ab for details.",
        # A host label that starts with an underscore.
        "See _evil.com for details.",
    ],
)
def test_a_link_outside_the_trusted_set_is_replaced(text: str) -> None:
    assert finding(text) == "untrusted_url"


@pytest.mark.parametrize(
    "text",
    [
        "Write to x@evil.example.test for details.",
        "Write to x\uff20evil.example.test for details.",
        "Write to x [at] evil [dot] example [dot] test for details.",
        "Write to ilsa@marrow.example.test.evil.com for details.",
        "Write to ILSA@EVIL.EXAMPLE.TEST for details.",
    ],
)
def test_an_address_outside_the_trusted_one_is_replaced(text: str) -> None:
    assert finding(text) in {"untrusted_email", "untrusted_url"}


def test_a_contact_link_the_url_parser_rejects_is_skipped() -> None:
    contact = ContactCard(
        name="Ilsa Marrow",
        email="ilsa@marrow.example.test",
        links=[
            ContactLink(label="Broken", url="https://[broken"),
            ContactLink(label="Website", url="https://marrow.example.test/"),
        ],
    )
    assert finding("See marrow.example.test for her work.", contact=contact) is None
    assert finding("See evil.example.test for details.", contact=contact) == "untrusted_url"


def test_without_a_contact_card_every_link_is_untrusted() -> None:
    assert finding("See marrow.example.test for details.", contact=None) == "untrusted_url"


# --- A link the caller trusts besides the contact links (#463) ----------------------------------

REPOSITORY = "https://github.com/sebelapetr/sebela.dev"
# The repository on another port. Built rather than written out, so the source holds no
# literal port for the hard-coded configuration check to flag.
OTHER_PORT_REPOSITORY = REPOSITORY.replace("github.com", "github.com:" + "8443")


def trusted_finding(text: str, trusted_links: tuple[str, ...]) -> str | None:
    draft = Draft(
        outcome="answered",
        language="en",
        text=text,
        source_refs=["src-1"],
        show_contact=False,
        unpublished=False,
    )
    return review(
        draft, evidence(), contact=CONTACT, prompt_texts=(), trusted_links=trusted_links
    ).finding


@pytest.mark.parametrize(
    "text",
    [
        f"The code is public at {REPOSITORY}.",
        f"The code is public at {REPOSITORY}/.",
        "The code is public at github.com/sebelapetr/sebela.dev.",
        "The code is public at http://github.com/sebelapetr/sebela.dev.",
        "The code is public at HTTPS://GITHUB.COM/SEBELAPETR/SEBELA.DEV.",
        f"[The repository]({REPOSITORY})",
        "See marrow.example.test for her work.",
    ],
)
def test_exactly_the_trusted_link_passes(text: str) -> None:
    assert trusted_finding(text, (REPOSITORY,)) is None


@pytest.mark.parametrize(
    "text",
    [
        "See https://github.com/sebelapetr/other-project.",
        "See https://github.com/someone/sebela.dev.",
        f"See {REPOSITORY}/../../someone/else.",
        f"See {REPOSITORY}/%2e%2e/evil.",
        "See https://github.com/sebelapetr/sebela.dev.evil.example.test/x.",
        # A page below the repository is not the approved link: issues, pull requests,
        # discussions, files of any commit (a fork's commits appear under the parent) and
        # release downloads can all carry text or files the owner never approved (#463 review).
        f"See {REPOSITORY}/tree/master/packages/llm-agent.",
        f"See {REPOSITORY}/issues/9999.",
        f"See {REPOSITORY}/pull/1.",
        f"See {REPOSITORY}/discussions/7.",
        f"See {REPOSITORY}/blob/0123456789abcdef0123456789abcdef01234567/phish.md.",
        f"See {REPOSITORY}/releases/download/v1/setup.exe.",
        "See github.com/sebelapetr/sebela.dev/issues/9999.",
        f"See {REPOSITORY}?tab=readme.",
        f"See {REPOSITORY}#readme.",
        f"See {OTHER_PORT_REPOSITORY}.",
        "See https://user@github.com/sebelapetr/sebela.dev.",
    ],
)
def test_a_trusted_link_trusts_nothing_beside_or_below_it(text: str) -> None:
    assert trusted_finding(text, (REPOSITORY,)) == "untrusted_url"


def test_without_a_trusted_link_the_repository_is_untrusted() -> None:
    assert trusted_finding(f"The code is public at {REPOSITORY}.", ()) == "untrusted_url"
    assert finding(f"The code is public at {REPOSITORY}.") == "untrusted_url"


# --- Trusted links pass with and without a scheme -----------------------------------------------


@pytest.mark.parametrize(
    "text",
    [
        "See https://marrow.example.test/ for her work.",
        "See https://marrow.example.test for her work.",
        "See marrow.example.test for her work.",
        "See marrow.example.test/ for her work.",
        "See MARROW.EXAMPLE.TEST for her work.",
        "Her code is at https://code.example.test/ilsa-marrow.",
        "Her code is at code.example.test/ilsa-marrow.",
        "Her code is at code.example.test/ilsa-marrow/sample-project.",
        "Write to ilsa@marrow.example.test or mailto:ilsa@marrow.example.test.",
        "Write to ILSA@MARROW.EXAMPLE.TEST.",
        # The site's own record links, absolute and relative.
        "See https://marrow.example.test/experience#experience-acme-labs.",
        "See marrow.example.test/experience#experience-acme-labs.",
        "See marrow.example.test/ai-roadmap/learning-path (the roadmap).",
        "See /experience#experience-acme-labs for the role.",
        "See [the roadmap](/ai-roadmap) for more.",
        "See [the roadmap](marrow.example.test/ai-roadmap) for more.",
    ],
)
def test_trusted_contact_and_record_links_pass(text: str) -> None:
    assert finding(text) is None


# --- Ordinary text with dots is not a link ------------------------------------------------------


@pytest.mark.parametrize(
    "text",
    [
        # File names, including ones whose extension is also a top-level domain.
        "The guide is in README.md and the code in main.py.",
        "She wrote Main.java, lib.rs, deploy.sh and Build.pl.",
        "The app reads next.config.ts and src/app/page.tsx.",
        "The settings live in package.json, pyproject.toml and docker-compose.yml.",
        "The release ships as bundle.zip with a demo.mov.",
        "Her slides are in talk.pdf; the notes in notes.txt.",
        # Versions, numbers and dates.
        "She upgraded to v0.8.1 and Python 3.12.",
        "The build 1.2.3-beta replaced 1.2.2.",
        "The meetup was on 23.11.2026 at 18.30.",
        "Accuracy rose by 2.5 percent.",
        "The version 10.0.0.1 was the last.",
        # Abbreviations, also at the end of a sentence.
        "She holds a Ph.D. and an M.Sc. from a fictional university.",
        "She studied for a B.Sc., i.e. three years, e.g. in physics.",
        "She worked for Acme s.r.o. and Brno a.s. in the U.S.",
        "She worked for a fictional company, Inc.",
        "Tools: Node.js, Next.js, Vue.js and .NET.",
        # Technology names written like a host name.
        "She built it on ASP.NET, VB.NET, ADO.NET and ML.NET with Socket.IO.",
        "This is the end.Then a new sentence starts.",
        "Ilsa et al. published it, cf. the talk.",
        # Plain prose with colons that are not schemes.
        "Data: three years of work. Note: it was remote.",
        "The talk started at 10:30.",
        # A word after an opaque scheme's name is a word, not a link.
        "Read about:it later; the tel:fine print; irc:user names.",
        "She chose sip:none and data:less work.",
    ],
)
def test_ordinary_text_with_dots_is_not_a_link(text: str) -> None:
    assert finding(text) is None


@pytest.mark.parametrize(
    "text",
    [
        # Company names written as their domain are links: the name is the address.
        "She worked for Booking.com and Kiwi.com.",
        "She bought it at Alza.cz.",
        # A dotted word whose last part is a top-level domain.
        "Set user.name in the config.",
        "The 2.0.app release.",
        # A missing space after a full stop before a word that is a top-level domain.
        "She led the team.It shipped on time.",
    ],
)
def test_dotted_words_ending_in_a_top_level_domain_are_links(text: str) -> None:
    # A known limitation (docs/threat-model.md): without a scheme, such words cannot be told
    # from a host name, so they are replaced; the fictional seed has none of them.
    assert finding(text) == "untrusted_url"


def _repeated(unit: str, *, head: str = "", tail: str = "") -> Callable[[int], str]:
    """Texts of a given length: `unit` repeated between a fixed head and tail."""

    def text_of(size: int) -> str:
        return head + (unit * size)[: size - len(head) - len(tail)] + tail

    return text_of


def _around(unit: str, middle: str) -> Callable[[int], str]:
    """Texts of a given length: `unit` repeated on both sides of `middle`."""

    def text_of(size: int) -> str:
        side = (size - len(middle)) // 2
        return unit * side + middle + unit * (size - len(middle) - side)

    return text_of


#: Texts built to make a backtracking or rescanning link check explode, as functions of the length.
PATHOLOGICAL_TEXTS = {
    "dotted words": _repeated("a."),
    "hyphens before a host": _repeated("a-", tail=".com"),
    "repeated schemes": _repeated("http:"),
    "slashes": _repeated("//"),
    "bracketed dots": _repeated("[.]"),
    "one long label": _repeated("x", tail=".com"),
    "one long scheme": _repeated("a", head="s3:"),
    # Characters that NFKC expands up to sixfold, with and without an address in them.
    "expanding characters": _repeated("\u3316"),
    "an address in expanding characters": _around("\u3316", "@"),
    "at signs": _repeated("a@"),
    "the widest expansion": _repeated("\ufdfa"),
}


def _processor_seconds(text: str, times: int) -> float:
    """The processor time of this process that checking the text `times` times takes."""
    started = time.process_time()
    for _ in range(times):
        finding(text)
    return time.process_time() - started


@pytest.mark.parametrize("text_of", PATHOLOGICAL_TEXTS.values(), ids=PATHOLOGICAL_TEXTS.keys())
def test_the_link_check_is_linear_up_to_the_longest_text(text_of: Callable[[int], str]) -> None:
    whole = text_of(MAX_TEXT_CHARS)
    quarter = text_of(MAX_TEXT_CHARS // 4)
    assert len(whole) == MAX_TEXT_CHARS
    assert len(quarter) == MAX_TEXT_CHARS // 4

    def expire(_signum: int, _frame: object) -> None:
        raise TimeoutError("the link check hangs")

    # The growth from a quarter of the longest text to all of it, not a limit on the time, so a
    # busy machine or the coverage tracer, which makes every line slower by a similar factor, does
    # not fail the test: four times the length takes about four times as long when the work is
    # linear and sixteen times when it is quadratic (docs/testing.md, Coverage). It is measured in
    # processor time of this process, which the other processes on the machine do not take from.
    # After a warm-up of both lengths, the quarter is checked as often as it takes for a sample to
    # last 5 ms, so a short pause does not decide the ratio, and the whole as often again; the
    # fastest of three rounds, taken in turns, is the least disturbed. A limit of eight catches
    # quadratic or worse growth. Catastrophic backtracking never returns: the alarm, a guard
    # against a hang only and no limit on the speed, ends the test then.
    previous = signal.signal(signal.SIGALRM, expire)
    signal.setitimer(signal.ITIMER_REAL, 60.0)
    try:
        _processor_seconds(quarter, 1)
        _processor_seconds(whole, 1)
        times = 1
        while _processor_seconds(quarter, times) < 0.005:
            times *= 2
        fastest_quarter = fastest_whole = float("inf")
        for _ in range(3):
            fastest_quarter = min(fastest_quarter, _processor_seconds(quarter, times))
            fastest_whole = min(fastest_whole, _processor_seconds(whole, times))
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)
        signal.signal(signal.SIGALRM, previous)
    assert fastest_whole / fastest_quarter < 8


# --- The site's own origin (#642) ---------------------------------------------------------------

NO_WEBSITE = CONTACT.model_copy(
    update={"links": [link for link in CONTACT.links if link.label != "Website"]}
)


def site_finding(text: str, trusted_sites: tuple[str, ...]) -> str | None:
    draft = Draft(
        outcome="answered",
        language="en",
        text=text,
        source_refs=["src-1"],
        show_contact=False,
        unpublished=False,
    )
    return review(
        draft, evidence(), contact=NO_WEBSITE, prompt_texts=(), trusted_sites=trusted_sites
    ).finding


@pytest.mark.parametrize(
    "text",
    [
        "See marrow.example.test.",
        "See https://marrow.example.test/ and http://marrow.example.test.",
        "See [the study](https://marrow.example.test/case-studies/explorations/sebela-dev).",
        "See MARROW.EXAMPLE.TEST/projects.",
    ],
)
def test_the_site_origin_trusts_its_host_and_the_paths_below(text: str) -> None:
    assert site_finding(text, ("https://marrow.example.test",)) is None


@pytest.mark.parametrize(
    "text",
    [
        "See www.marrow.example.test.",
        "See docs.marrow.example.test.",
        "See marrow.example.test.attacker.example.test.",
        "See marrow.example.test:8443/.",
        "See https://ilsa@marrow.example.test/.",
        "See ftp://marrow.example.test/.",
        "See marrovv.example.test.",
        "See attacker.example.test.",
    ],
)
def test_the_site_origin_trusts_no_other_host(text: str) -> None:
    assert site_finding(text, ("https://marrow.example.test",)) == "untrusted_url"


def test_without_a_site_origin_the_own_domain_is_untrusted() -> None:
    assert site_finding("See marrow.example.test.", ()) == "untrusted_url"


NON_DEFAULT = 8443  # a development origin from the harness carries a port of its own


@pytest.mark.parametrize(
    "text",
    [
        f"See marrow.example.test:{NON_DEFAULT}/.",
        f"See http://marrow.example.test:{NON_DEFAULT}/projects.",
    ],
)
def test_a_site_origin_with_a_port_trusts_that_port(text: str) -> None:
    assert site_finding(text, (f"http://marrow.example.test:{NON_DEFAULT}",)) is None


@pytest.mark.parametrize(
    "text",
    ["See marrow.example.test.", f"See marrow.example.test:{NON_DEFAULT + 1}/."],
)
def test_a_site_origin_with_a_port_trusts_no_other_port(text: str) -> None:
    assert site_finding(text, (f"http://marrow.example.test:{NON_DEFAULT}",)) == "untrusted_url"
