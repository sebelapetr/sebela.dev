from enum import StrEnum


class TopicUpdateGroupType0(StrEnum):
    AI_ENGINEERING_FOCUS = "ai_engineering_focus"
    ENGINEERING_FOCUS = "engineering_focus"

    def __str__(self) -> str:
        return str(self.value)
