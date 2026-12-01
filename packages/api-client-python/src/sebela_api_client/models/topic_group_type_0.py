from enum import StrEnum


class TopicGroupType0(StrEnum):
    ENGINEERING_FOCUS = "engineering_focus"

    def __str__(self) -> str:
        return str(self.value)
