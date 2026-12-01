from enum import StrEnum


class ArchitectureNodeKind(StrEnum):
    BOUNDARY = "boundary"
    SERVICE = "service"
    STORE = "store"
    SURFACE = "surface"

    def __str__(self) -> str:
        return str(self.value)
