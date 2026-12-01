from enum import StrEnum


class CalloutBlockPropsTone(StrEnum):
    INSIGHT = "insight"
    NOTE = "note"
    WARNING = "warning"

    def __str__(self) -> str:
        return str(self.value)
