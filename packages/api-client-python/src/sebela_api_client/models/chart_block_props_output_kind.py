from enum import StrEnum


class ChartBlockPropsOutputKind(StrEnum):
    BAR = "bar"
    LINE = "line"

    def __str__(self) -> str:
        return str(self.value)
