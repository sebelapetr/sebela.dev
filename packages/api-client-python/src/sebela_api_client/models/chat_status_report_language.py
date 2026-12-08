from enum import StrEnum


class ChatStatusReportLanguage(StrEnum):
    CS = "cs"
    EN = "en"

    def __str__(self) -> str:
        return str(self.value)
