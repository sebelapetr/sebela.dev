from enum import StrEnum


class ChatStatusReportCode(StrEnum):
    CHECKING = "checking"
    COMPACTING = "compacting"
    DONE = "done"
    READING = "reading"
    RECEIVED = "received"
    RETRYING = "retrying"
    THINKING = "thinking"
    VERIFYING = "verifying"

    def __str__(self) -> str:
        return str(self.value)
