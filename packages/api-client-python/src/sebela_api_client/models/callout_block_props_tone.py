from enum import StrEnum


class CalloutBlockPropsTone(StrEnum):
    NOTE = "note"
    RESULT = "result"
    WARNING = "warning"

    def __str__(self) -> str:
        return str(self.value)
