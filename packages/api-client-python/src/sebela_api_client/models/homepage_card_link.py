from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

T = TypeVar("T", bound="HomepageCardLink")


@_attrs_define
class HomepageCardLink:
    """
    Attributes:
        label (str): The link text, for example `Visit example.com`.
        url (str): An absolute `https` address.
    """

    label: str
    url: str

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        url = self.url

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
                "url": url,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        label = d.pop("label")

        url = d.pop("url")

        homepage_card_link = cls(
            label=label,
            url=url,
        )

        return homepage_card_link
