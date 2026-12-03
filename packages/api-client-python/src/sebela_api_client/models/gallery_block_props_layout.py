from enum import StrEnum


class GalleryBlockPropsLayout(StrEnum):
    GRID = "grid"
    ROW = "row"

    def __str__(self) -> str:
        return str(self.value)
