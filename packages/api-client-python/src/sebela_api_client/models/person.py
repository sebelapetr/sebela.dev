from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

if TYPE_CHECKING:
    from ..models.assistant_evidence import AssistantEvidence
    from ..models.collaboration_step import CollaborationStep
    from ..models.focus_area import FocusArea
    from ..models.person_link import PersonLink


T = TypeVar("T", bound="Person")


@_attrs_define
class Person:
    """
    Attributes:
        id (UUID):
        name (str):
        headline (str):
        short_bio (str): Markdown.
        long_bio (None | str): Markdown.
        location (None | str):
        email (None | str):
        links (list[PersonLink]):
        availability (None | str):
        career_started_on (datetime.date | None): The date the career started.
        services_intro (None | str): Markdown: the introduction of the services page, before the services.
        collaboration_steps (list[CollaborationStep]): How the person works with a client, as steps in their intended
            order.
        services_note (None | str): Markdown: the note before the services page's closing action, for example what is
            long-standing practice and what is a newer focus.
        experience_summary (None | str): Plain text: one sentence on what the experience is about, shown after the years
            of experience on the homepage.
        assistant_evidence (AssistantEvidence | None):
        focus_areas (list[FocusArea]): The areas of the person's work the homepage shows under What I do, at most six,
            in their intended order. A list replaces the stored one as a whole; an empty list clears them.
        alternate_names (list[str]): Plain text: other spellings of the person's name that people search for, for
            example the name without diacritics, at most five, in their intended order. The website gives them to search
            engines as the Person's alternate names. Each is on one line and differs from the name and from the others,
            ignoring case. A list replaces the stored one as a whole; an empty list clears them.
        search_title (None | str): Plain text on one line: the homepage's title in search results and link previews, at
            most 60 characters. Unset, the website uses the name and the headline.
        search_description (None | str): Plain text on one line: the homepage's description in search results and link
            previews, about 150 and at most 160 characters. Unset, the website uses the start of the short bio.
        photo_id (None | UUID): The identifier of the person's photo, an uploaded image.
        cv_pdf_id (None | UUID): The identifier of the current CV PDF, an uploaded, manually prepared PDF. It is never
            generated.
        cv_show_logos (bool): Whether the printable CV shows the organization and education logos, small: on screen in
            the variant of the current theme, in print always the light logo. Off by default; off keeps the CV without
            logos.
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
    """

    id: UUID
    name: str
    headline: str
    short_bio: str
    long_bio: None | str
    location: None | str
    email: None | str
    links: list[PersonLink]
    availability: None | str
    career_started_on: datetime.date | None
    services_intro: None | str
    collaboration_steps: list[CollaborationStep]
    services_note: None | str
    experience_summary: None | str
    assistant_evidence: AssistantEvidence | None
    focus_areas: list[FocusArea]
    alternate_names: list[str]
    search_title: None | str
    search_description: None | str
    photo_id: None | UUID
    cv_pdf_id: None | UUID
    cv_show_logos: bool
    created_at: datetime.datetime
    updated_at: datetime.datetime

    def to_dict(self) -> dict[str, Any]:
        from ..models.assistant_evidence import AssistantEvidence

        id = str(self.id)

        name = self.name

        headline = self.headline

        short_bio = self.short_bio

        long_bio: None | str
        long_bio = self.long_bio

        location: None | str
        location = self.location

        email: None | str
        email = self.email

        links = []
        for links_item_data in self.links:
            links_item = links_item_data.to_dict()
            links.append(links_item)

        availability: None | str
        availability = self.availability

        career_started_on: None | str
        if isinstance(self.career_started_on, datetime.date):
            career_started_on = self.career_started_on.isoformat()
        else:
            career_started_on = self.career_started_on

        services_intro: None | str
        services_intro = self.services_intro

        collaboration_steps = []
        for collaboration_steps_item_data in self.collaboration_steps:
            collaboration_steps_item = collaboration_steps_item_data.to_dict()
            collaboration_steps.append(collaboration_steps_item)

        services_note: None | str
        services_note = self.services_note

        experience_summary: None | str
        experience_summary = self.experience_summary

        assistant_evidence: dict[str, Any] | None
        if isinstance(self.assistant_evidence, AssistantEvidence):
            assistant_evidence = self.assistant_evidence.to_dict()
        else:
            assistant_evidence = self.assistant_evidence

        focus_areas = []
        for focus_areas_item_data in self.focus_areas:
            focus_areas_item = focus_areas_item_data.to_dict()
            focus_areas.append(focus_areas_item)

        alternate_names = self.alternate_names

        search_title: None | str
        search_title = self.search_title

        search_description: None | str
        search_description = self.search_description

        photo_id: None | str
        if isinstance(self.photo_id, UUID):
            photo_id = str(self.photo_id)
        else:
            photo_id = self.photo_id

        cv_pdf_id: None | str
        if isinstance(self.cv_pdf_id, UUID):
            cv_pdf_id = str(self.cv_pdf_id)
        else:
            cv_pdf_id = self.cv_pdf_id

        cv_show_logos = self.cv_show_logos

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "name": name,
                "headline": headline,
                "shortBio": short_bio,
                "longBio": long_bio,
                "location": location,
                "email": email,
                "links": links,
                "availability": availability,
                "careerStartedOn": career_started_on,
                "servicesIntro": services_intro,
                "collaborationSteps": collaboration_steps,
                "servicesNote": services_note,
                "experienceSummary": experience_summary,
                "assistantEvidence": assistant_evidence,
                "focusAreas": focus_areas,
                "alternateNames": alternate_names,
                "searchTitle": search_title,
                "searchDescription": search_description,
                "photoId": photo_id,
                "cvPdfId": cv_pdf_id,
                "cvShowLogos": cv_show_logos,
                "createdAt": created_at,
                "updatedAt": updated_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.assistant_evidence import AssistantEvidence
        from ..models.collaboration_step import CollaborationStep
        from ..models.focus_area import FocusArea
        from ..models.person_link import PersonLink

        d = dict(src_dict)
        id = UUID(d.pop("id"))

        name = d.pop("name")

        headline = d.pop("headline")

        short_bio = d.pop("shortBio")

        def _parse_long_bio(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        long_bio = _parse_long_bio(d.pop("longBio"))

        def _parse_location(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        location = _parse_location(d.pop("location"))

        def _parse_email(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        email = _parse_email(d.pop("email"))

        links = []
        _links = d.pop("links")
        for links_item_data in _links:
            links_item = PersonLink.from_dict(links_item_data)

            links.append(links_item)

        def _parse_availability(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        availability = _parse_availability(d.pop("availability"))

        def _parse_career_started_on(data: object) -> datetime.date | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                career_started_on_type_0 = datetime.date.fromisoformat(data)

                return career_started_on_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.date | None, data)

        career_started_on = _parse_career_started_on(d.pop("careerStartedOn"))

        def _parse_services_intro(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        services_intro = _parse_services_intro(d.pop("servicesIntro"))

        collaboration_steps = []
        _collaboration_steps = d.pop("collaborationSteps")
        for collaboration_steps_item_data in _collaboration_steps:
            collaboration_steps_item = CollaborationStep.from_dict(
                collaboration_steps_item_data
            )

            collaboration_steps.append(collaboration_steps_item)

        def _parse_services_note(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        services_note = _parse_services_note(d.pop("servicesNote"))

        def _parse_experience_summary(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        experience_summary = _parse_experience_summary(d.pop("experienceSummary"))

        def _parse_assistant_evidence(data: object) -> AssistantEvidence | None:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                assistant_evidence_type_0 = AssistantEvidence.from_dict(data)

                return assistant_evidence_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(AssistantEvidence | None, data)

        assistant_evidence = _parse_assistant_evidence(d.pop("assistantEvidence"))

        focus_areas = []
        _focus_areas = d.pop("focusAreas")
        for focus_areas_item_data in _focus_areas:
            focus_areas_item = FocusArea.from_dict(focus_areas_item_data)

            focus_areas.append(focus_areas_item)

        alternate_names = cast(list[str], d.pop("alternateNames"))

        def _parse_search_title(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        search_title = _parse_search_title(d.pop("searchTitle"))

        def _parse_search_description(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        search_description = _parse_search_description(d.pop("searchDescription"))

        def _parse_photo_id(data: object) -> None | UUID:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                photo_id_type_0 = UUID(data)

                return photo_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | UUID, data)

        photo_id = _parse_photo_id(d.pop("photoId"))

        def _parse_cv_pdf_id(data: object) -> None | UUID:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                cv_pdf_id_type_0 = UUID(data)

                return cv_pdf_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | UUID, data)

        cv_pdf_id = _parse_cv_pdf_id(d.pop("cvPdfId"))

        cv_show_logos = d.pop("cvShowLogos")

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updatedAt"))

        person = cls(
            id=id,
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
            created_at=created_at,
            updated_at=updated_at,
        )

        return person
