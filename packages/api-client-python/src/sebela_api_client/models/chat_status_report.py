from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..models.chat_status_report_code import ChatStatusReportCode
from ..models.chat_status_report_tool import ChatStatusReportTool
from ..types import UNSET, Unset

T = TypeVar("T", bound="ChatStatusReport")


@_attrs_define
class ChatStatusReport:
    """
    Attributes:
        grant (str):
        code (ChatStatusReportCode):
        tool (ChatStatusReportTool | Unset): The read tool of a `reading` status; absent for every other code.
    """

    grant: str
    code: ChatStatusReportCode
    tool: ChatStatusReportTool | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        grant = self.grant

        code = self.code.value

        tool: str | Unset = UNSET
        if not isinstance(self.tool, Unset):
            tool = self.tool.value

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "grant": grant,
                "code": code,
            }
        )
        if tool is not UNSET:
            field_dict["tool"] = tool

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        grant = d.pop("grant")

        code = ChatStatusReportCode(d.pop("code"))

        _tool = d.pop("tool", UNSET)
        tool: ChatStatusReportTool | Unset
        if isinstance(_tool, Unset):
            tool = UNSET
        else:
            tool = ChatStatusReportTool(_tool)

        chat_status_report = cls(
            grant=grant,
            code=code,
            tool=tool,
        )

        return chat_status_report
