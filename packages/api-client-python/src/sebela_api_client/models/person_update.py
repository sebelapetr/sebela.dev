from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.assistant_evidence import AssistantEvidence
    from ..models.collaboration_step import CollaborationStep
    from ..models.focus_area import FocusArea
    from ..models.person_link import PersonLink


T = TypeVar("T", bound="PersonUpdate")


@_attrs_define
class PersonUpdate:
    """
    Attributes:
        name (str | Unset):
        headline (str | Unset):
        short_bio (str | Unset): Markdown.
        long_bio (None | str | Unset): Markdown.
        location (None | str | Unset):
        email (None | str | Unset):
        links (list[PersonLink] | Unset):
        availability (None | str | Unset):
        career_started_on (datetime.date | None | Unset): The date the career started.
        services_intro (None | str | Unset): Markdown: the introduction of the services page, before the services.
        collaboration_steps (list[CollaborationStep] | Unset): How the person works with a client, as steps in their
            intended order.
        services_note (None | str | Unset): Markdown: the note before the services page's closing action, for example
            what is long-standing practice and what is a newer focus.
        experience_summary (None | str | Unset): Plain text: one sentence on what the experience is about, shown after
            the years of experience on the homepage.
        assistant_evidence (AssistantEvidence | None | Unset):
        focus_areas (list[FocusArea] | Unset): The areas of the person's work the homepage shows under What I do, at
            most six, in their intended order. A list replaces the stored one as a whole; an empty list clears them.
        alternate_names (list[str] | Unset): Plain text: other spellings of the person's name that people search for,
            for example the name without diacritics, at most five, in their intended order. The website gives them to search
            engines as the Person's alternate names. Each is on one line and differs from the name and from the others,
            ignoring case. A list replaces the stored one as a whole; an empty list clears them.
        search_title (None | str | Unset): Plain text on one line: the homepage's title in search results and link
            previews, at most 60 characters. Unset, the website uses the name and the headline.
        search_description (None | str | Unset): Plain text on one line: the homepage's description in search results
            and link previews, about 150 and at most 160 characters. Unset, the website uses the start of the short bio.
        photo_id (None | Unset | UUID): The identifier of the person's photo, an uploaded image.
        cv_pdf_id (None | Unset | UUID): The identifier of the current CV PDF, an uploaded, manually prepared PDF. It is
            never generated.
        cv_show_logos (bool | Unset): Whether the printable CV shows the organization and education logos, small: on
            screen in the variant of the current theme, in print always the light logo. Off by default; off keeps the CV
            without logos.
    """

    name: str | Unset = UNSET
    headline: str | Unset = UNSET
    short_bio: str | Unset = UNSET
    long_bio: None | str | Unset = UNSET
    location: None | str | Unset = UNSET
    email: None | str | Unset = UNSET
    links: list[PersonLink] | Unset = UNSET
    availability: None | str | Unset = UNSET
    career_started_on: datetime.date | None | Unset = UNSET
    services_intro: None | str | Unset = UNSET
    collaboration_steps: list[CollaborationStep] | Unset = UNSET
    services_note: None | str | Unset = UNSET
    experience_summary: None | str | Unset = UNSET
    assistant_evidence: AssistantEvidence | None | Unset = UNSET
    focus_areas: list[FocusArea] | Unset = UNSET
    alternate_names: list[str] | Unset = UNSET
    search_title: None | str | Unset = UNSET
    search_description: None | str | Unset = UNSET
    photo_id: None | Unset | UUID = UNSET
    cv_pdf_id: None | Unset | UUID = UNSET
    cv_show_logos: bool | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        from ..models.assistant_evidence import AssistantEvidence

        name = self.name

        headline = self.headline

        short_bio = self.short_bio

        long_bio: None | str | Unset
        if isinstance(self.long_bio, Unset):
            long_bio = UNSET
        else:
            long_bio = self.long_bio

        location: None | str | Unset
        if isinstance(self.location, Unset):
            location = UNSET
        else:
            location = self.location

        email: None | str | Unset
        if isinstance(self.email, Unset):
            email = UNSET
        else:
            email = self.email

        links: list[dict[str, Any]] | Unset = UNSET
        if not isinstance(self.links, Unset):
            links = []
            for links_item_data in self.links:
                links_item = links_item_data.to_dict()
                links.append(links_item)

        availability: None | str | Unset
        if isinstance(self.availability, Unset):
            availability = UNSET
        else:
            availability = self.availability

        career_started_on: None | str | Unset
        if isinstance(self.career_started_on, Unset):
            career_started_on = UNSET
        elif isinstance(self.career_started_on, datetime.date):
            career_started_on = self.career_started_on.isoformat()
        else:
            career_started_on = self.career_started_on

        services_intro: None | str | Unset
        if isinstance(self.services_intro, Unset):
            services_intro = UNSET
        else:
            services_intro = self.services_intro

        collaboration_steps: list[dict[str, Any]] | Unset = UNSET
        if not isinstance(self.collaboration_steps, Unset):
            collaboration_steps = []
            for collaboration_steps_item_data in self.collaboration_steps:
                collaboration_steps_item = collaboration_steps_item_data.to_dict()
                collaboration_steps.append(collaboration_steps_item)

        services_note: None | str | Unset
        if isinstance(self.services_note, Unset):
            services_note = UNSET
        else:
            services_note = self.services_note

        experience_summary: None | str | Unset
        if isinstance(self.experience_summary, Unset):
            experience_summary = UNSET
        else:
            experience_summary = self.experience_summary

        assistant_evidence: dict[str, Any] | None | Unset
        if isinstance(self.assistant_evidence, Unset):
            assistant_evidence = UNSET
        elif isinstance(self.assistant_evidence, AssistantEvidence):
            assistant_evidence = self.assistant_evidence.to_dict()
        else:
            assistant_evidence = self.assistant_evidence

        focus_areas: list[dict[str, Any]] | Unset = UNSET
        if not isinstance(self.focus_areas, Unset):
            focus_areas = []
            for focus_areas_item_data in self.focus_areas:
                focus_areas_item = focus_areas_item_data.to_dict()
                focus_areas.append(focus_areas_item)

        alternate_names: list[str] | Unset = UNSET
        if not isinstance(self.alternate_names, Unset):
            alternate_names = self.alternate_names

        search_title: None | str | Unset
        if isinstance(self.search_title, Unset):
            search_title = UNSET
        else:
            search_title = self.search_title

        search_description: None | str | Unset
        if isinstance(self.search_description, Unset):
            search_description = UNSET
        else:
            search_description = self.search_description

        photo_id: None | str | Unset
        if isinstance(self.photo_id, Unset):
            photo_id = UNSET
        elif isinstance(self.photo_id, UUID):
            photo_id = str(self.photo_id)
        else:
            photo_id = self.photo_id

        cv_pdf_id: None | str | Unset
        if isinstance(self.cv_pdf_id, Unset):
            cv_pdf_id = UNSET
        elif isinstance(self.cv_pdf_id, UUID):
            cv_pdf_id = str(self.cv_pdf_id)
        else:
            cv_pdf_id = self.cv_pdf_id

        cv_show_logos = self.cv_show_logos

        field_dict: dict[str, Any] = {}

        field_dict.update({})
        if name is not UNSET:
            field_dict["name"] = name
        if headline is not UNSET:
            field_dict["headline"] = headline
        if short_bio is not UNSET:
            field_dict["shortBio"] = short_bio
        if long_bio is not UNSET:
            field_dict["longBio"] = long_bio
        if location is not UNSET:
            field_dict["location"] = location
        if email is not UNSET:
            field_dict["email"] = email
        if links is not UNSET:
            field_dict["links"] = links
        if availability is not UNSET:
            field_dict["availability"] = availability
        if career_started_on is not UNSET:
            field_dict["careerStartedOn"] = career_started_on
        if services_intro is not UNSET:
            field_dict["servicesIntro"] = services_intro
        if collaboration_steps is not UNSET:
            field_dict["collaborationSteps"] = collaboration_steps
        if services_note is not UNSET:
            field_dict["servicesNote"] = services_note
        if experience_summary is not UNSET:
            field_dict["experienceSummary"] = experience_summary
        if assistant_evidence is not UNSET:
            field_dict["assistantEvidence"] = assistant_evidence
        if focus_areas is not UNSET:
            field_dict["focusAreas"] = focus_areas
        if alternate_names is not UNSET:
            field_dict["alternateNames"] = alternate_names
        if search_title is not UNSET:
            field_dict["searchTitle"] = search_title
        if search_description is not UNSET:
            field_dict["searchDescription"] = search_description
        if photo_id is not UNSET:
            field_dict["photoId"] = photo_id
        if cv_pdf_id is not UNSET:
            field_dict["cvPdfId"] = cv_pdf_id
        if cv_show_logos is not UNSET:
            field_dict["cvShowLogos"] = cv_show_logos

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.assistant_evidence import AssistantEvidence
        from ..models.collaboration_step import CollaborationStep
        from ..models.focus_area import FocusArea
        from ..models.person_link import PersonLink

        d = dict(src_dict)
        name = d.pop("name", UNSET)

        headline = d.pop("headline", UNSET)

        short_bio = d.pop("shortBio", UNSET)

        def _parse_long_bio(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        long_bio = _parse_long_bio(d.pop("longBio", UNSET))

        def _parse_location(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        location = _parse_location(d.pop("location", UNSET))

        def _parse_email(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        email = _parse_email(d.pop("email", UNSET))

        _links = d.pop("links", UNSET)
        links: list[PersonLink] | Unset = UNSET
        if _links is not UNSET:
            links = []
            for links_item_data in _links:
                links_item = PersonLink.from_dict(links_item_data)

                links.append(links_item)

        def _parse_availability(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        availability = _parse_availability(d.pop("availability", UNSET))

        def _parse_career_started_on(data: object) -> datetime.date | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                career_started_on_type_0 = datetime.date.fromisoformat(data)

                return career_started_on_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.date | None | Unset, data)

        career_started_on = _parse_career_started_on(d.pop("careerStartedOn", UNSET))

        def _parse_services_intro(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        services_intro = _parse_services_intro(d.pop("servicesIntro", UNSET))

        _collaboration_steps = d.pop("collaborationSteps", UNSET)
        collaboration_steps: list[CollaborationStep] | Unset = UNSET
        if _collaboration_steps is not UNSET:
            collaboration_steps = []
            for collaboration_steps_item_data in _collaboration_steps:
                collaboration_steps_item = CollaborationStep.from_dict(
                    collaboration_steps_item_data
                )

                collaboration_steps.append(collaboration_steps_item)

        def _parse_services_note(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        services_note = _parse_services_note(d.pop("servicesNote", UNSET))

        def _parse_experience_summary(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        experience_summary = _parse_experience_summary(
            d.pop("experienceSummary", UNSET)
        )

        def _parse_assistant_evidence(data: object) -> AssistantEvidence | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                assistant_evidence_type_0 = AssistantEvidence.from_dict(data)

                return assistant_evidence_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(AssistantEvidence | None | Unset, data)

        assistant_evidence = _parse_assistant_evidence(
            d.pop("assistantEvidence", UNSET)
        )

        _focus_areas = d.pop("focusAreas", UNSET)
        focus_areas: list[FocusArea] | Unset = UNSET
        if _focus_areas is not UNSET:
            focus_areas = []
            for focus_areas_item_data in _focus_areas:
                focus_areas_item = FocusArea.from_dict(focus_areas_item_data)

                focus_areas.append(focus_areas_item)

        alternate_names = cast(list[str], d.pop("alternateNames", UNSET))

        def _parse_search_title(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        search_title = _parse_search_title(d.pop("searchTitle", UNSET))

        def _parse_search_description(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        search_description = _parse_search_description(
            d.pop("searchDescription", UNSET)
        )

        def _parse_photo_id(data: object) -> None | Unset | UUID:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                photo_id_type_0 = UUID(data)

                return photo_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | Unset | UUID, data)

        photo_id = _parse_photo_id(d.pop("photoId", UNSET))

        def _parse_cv_pdf_id(data: object) -> None | Unset | UUID:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                cv_pdf_id_type_0 = UUID(data)

                return cv_pdf_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | Unset | UUID, data)

        cv_pdf_id = _parse_cv_pdf_id(d.pop("cvPdfId", UNSET))

        cv_show_logos = d.pop("cvShowLogos", UNSET)

        person_update = cls(
            name=name,
            headline=headline,
            short_bio=short_bio,
            long_bio=long_bio,
            location=location,
            email=email,
            links=links,
            availability=availability,
            career_started_on=career_started_on,
            services_intro=services_intro,
            collaboration_steps=collaboration_steps,
            services_note=services_note,
            experience_summary=experience_summary,
            assistant_evidence=assistant_evidence,
            focus_areas=focus_areas,
            alternate_names=alternate_names,
            search_title=search_title,
            search_description=search_description,
            photo_id=photo_id,
            cv_pdf_id=cv_pdf_id,
            cv_show_logos=cv_show_logos,
        )

        return person_update
