from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

from ..models.education_update_kind import EducationUpdateKind
from ..types import UNSET, Unset

T = TypeVar("T", bound="EducationUpdate")


@_attrs_define
class EducationUpdate:
    """
    Attributes:
        kind (EducationUpdateKind | Unset): `school` (a formal study programme), `certification` (an exam-based
            credential), `course` (a completed course without an exam; a course completion badge is a `course`, never a
            `certification`) or `milestone` (any other achievement: an award, a membership or a career first).
        title (str | Unset):
        institution (None | str | Unset): The school, provider or issuer; `null` when there is none.
        started_on (datetime.date | None | Unset): The first day, an ISO date; `null` when only the day of completion is
            known, as for a certification awarded on one day.
        ended_on (datetime.date | None | Unset): The day of completion, an ISO date, not before the start; `null` with a
            start marks ongoing learning. At least one of `startedOn` and `endedOn` is set.
        description (None | str | Unset): Markdown; `null` when there is none.
        logo_id (None | Unset | UUID): The identifier of the logo of the school, provider or issuer, an uploaded image.
            Several records may share one logo.
        logo_dark_id (None | Unset | UUID): The identifier of an optional variant of the logo for the dark theme, an
            uploaded image. Set only when the logo does not work on a dark background; without it the logo shows in both
            themes.
        position (int | Unset): Ascending order in the list; ties are ordered by slug.
    """

    kind: EducationUpdateKind | Unset = UNSET
    title: str | Unset = UNSET
    institution: None | str | Unset = UNSET
    started_on: datetime.date | None | Unset = UNSET
    ended_on: datetime.date | None | Unset = UNSET
    description: None | str | Unset = UNSET
    logo_id: None | Unset | UUID = UNSET
    logo_dark_id: None | Unset | UUID = UNSET
    position: int | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        kind: str | Unset = UNSET
        if not isinstance(self.kind, Unset):
            kind = self.kind.value

        title = self.title

        institution: None | str | Unset
        if isinstance(self.institution, Unset):
            institution = UNSET
        else:
            institution = self.institution

        started_on: None | str | Unset
        if isinstance(self.started_on, Unset):
            started_on = UNSET
        elif isinstance(self.started_on, datetime.date):
            started_on = self.started_on.isoformat()
        else:
            started_on = self.started_on

        ended_on: None | str | Unset
        if isinstance(self.ended_on, Unset):
            ended_on = UNSET
        elif isinstance(self.ended_on, datetime.date):
            ended_on = self.ended_on.isoformat()
        else:
            ended_on = self.ended_on

        description: None | str | Unset
        if isinstance(self.description, Unset):
            description = UNSET
        else:
            description = self.description

        logo_id: None | str | Unset
        if isinstance(self.logo_id, Unset):
            logo_id = UNSET
        elif isinstance(self.logo_id, UUID):
            logo_id = str(self.logo_id)
        else:
            logo_id = self.logo_id

        logo_dark_id: None | str | Unset
        if isinstance(self.logo_dark_id, Unset):
            logo_dark_id = UNSET
        elif isinstance(self.logo_dark_id, UUID):
            logo_dark_id = str(self.logo_dark_id)
        else:
            logo_dark_id = self.logo_dark_id

        position = self.position

        field_dict: dict[str, Any] = {}

        field_dict.update({})
        if kind is not UNSET:
            field_dict["kind"] = kind
        if title is not UNSET:
            field_dict["title"] = title
        if institution is not UNSET:
            field_dict["institution"] = institution
        if started_on is not UNSET:
            field_dict["startedOn"] = started_on
        if ended_on is not UNSET:
            field_dict["endedOn"] = ended_on
        if description is not UNSET:
            field_dict["description"] = description
        if logo_id is not UNSET:
            field_dict["logoId"] = logo_id
        if logo_dark_id is not UNSET:
            field_dict["logoDarkId"] = logo_dark_id
        if position is not UNSET:
            field_dict["position"] = position

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        _kind = d.pop("kind", UNSET)
        kind: EducationUpdateKind | Unset
        if isinstance(_kind, Unset):
            kind = UNSET
        else:
            kind = EducationUpdateKind(_kind)

        title = d.pop("title", UNSET)

        def _parse_institution(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        institution = _parse_institution(d.pop("institution", UNSET))

        def _parse_started_on(data: object) -> datetime.date | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                started_on_type_0 = datetime.date.fromisoformat(data)

                return started_on_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.date | None | Unset, data)

        started_on = _parse_started_on(d.pop("startedOn", UNSET))

        def _parse_ended_on(data: object) -> datetime.date | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                ended_on_type_0 = datetime.date.fromisoformat(data)

                return ended_on_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.date | None | Unset, data)

        ended_on = _parse_ended_on(d.pop("endedOn", UNSET))

        def _parse_description(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        description = _parse_description(d.pop("description", UNSET))

        def _parse_logo_id(data: object) -> None | Unset | UUID:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                logo_id_type_0 = UUID(data)

                return logo_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | Unset | UUID, data)

        logo_id = _parse_logo_id(d.pop("logoId", UNSET))

        def _parse_logo_dark_id(data: object) -> None | Unset | UUID:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                logo_dark_id_type_0 = UUID(data)

                return logo_dark_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | Unset | UUID, data)

        logo_dark_id = _parse_logo_dark_id(d.pop("logoDarkId", UNSET))

        position = d.pop("position", UNSET)

        education_update = cls(
            kind=kind,
            title=title,
            institution=institution,
            started_on=started_on,
            ended_on=ended_on,
            description=description,
            logo_id=logo_id,
            logo_dark_id=logo_dark_id,
            position=position,
        )

        return education_update
