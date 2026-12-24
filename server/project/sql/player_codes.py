import re

from project.database import database
from project.models.db.division import DivisionType
from project.sql.divisions import sql_get_division, sql_get_players_for_division
from project.utils.id_types import DivisionId

_CODE_SUFFIX = re.compile(r"(\d+)$")


def _code_number(code: str | None, prefix: str) -> int | None:
    if not code:
        return None
    trimmed = code.strip()
    if not trimmed.upper().startswith(prefix.upper()):
        return None
    match = _CODE_SUFFIX.search(trimmed)
    return int(match.group(1)) if match else None


def format_player_code(prefix: str, number: int, width: int) -> str:
    return f"{prefix}{str(number).zfill(width)}"


async def sql_assign_missing_division_player_codes(
    division_id: DivisionId,
    player_ids: list[int],
) -> None:
    """Assign prefix codes to newly attached players that do not already have one."""
    if not player_ids:
        return

    division = await sql_get_division(division_id)
    if division is None:
        return

    division_type = (
        division.division_type.value
        if hasattr(division.division_type, "value")
        else division.division_type
    )
    prefix = (division.prefix or "").strip().upper()
    if division_type != DivisionType.INDIVIDUALS.value or not prefix:
        return

    members = await sql_get_players_for_division(division_id)
    members_by_id = {player.id: player for player in members}

    tournament_codes = await database.fetch_all(
        """
        SELECT code
        FROM players
        WHERE tournament_id = :tournament_id
          AND code IS NOT NULL
        """,
        {"tournament_id": division.tournament_id},
    )
    used_numbers = [
        number
        for row in tournament_codes
        if (number := _code_number(row["code"], prefix)) is not None
    ]
    next_number = (max(used_numbers) if used_numbers else 0) + 1

    missing_ids = [
        player_id
        for player_id in player_ids
        if player_id in members_by_id and not (members_by_id[player_id].code or "").strip()
    ]
    if not missing_ids:
        return

    width = max(2, len(str(next_number + len(missing_ids) - 1)))
    assignments = [
        {
            "player_id": player_id,
            "code": format_player_code(prefix, next_number + index, width),
        }
        for index, player_id in enumerate(missing_ids)
    ]

    await database.execute(
        """
        UPDATE players AS p
        SET code = v.code
        FROM UNNEST((:player_ids)::bigint[], (:codes)::text[]) AS v(player_id, code)
        WHERE p.id = v.player_id
          AND p.tournament_id = :tournament_id
        """,
        {
            "player_ids": [item["player_id"] for item in assignments],
            "codes": [item["code"] for item in assignments],
            "tournament_id": division.tournament_id,
        },
    )
