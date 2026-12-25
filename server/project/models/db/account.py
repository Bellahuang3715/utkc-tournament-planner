from enum import auto

from project.utils.types import EnumAutoStr


class UserAccountType(EnumAutoStr):
    REGULAR = auto()
    ADMIN = auto()  # Legacy database value. Same access as a regular account.
    DEMO = auto()
