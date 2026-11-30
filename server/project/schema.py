from sqlalchemy import (
    Column,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import declarative_base  # type: ignore[attr-defined]
from sqlalchemy.sql.sqltypes import BigInteger, Boolean, DateTime, Enum, Text

Base = declarative_base()
metadata = Base.metadata
DateTimeTZ = DateTime(timezone=True)

users = Table(
    "users",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True),
    Column("email", String, nullable=False, index=True, unique=True),
    Column("name", String, nullable=False),
    Column("password_hash", String, nullable=False),
    Column("created", DateTimeTZ, nullable=False, server_default=func.now()),
    Column(
        "account_type",
        Enum(
            "REGULAR",
            "ADMIN",
            "DEMO",
            name="account_type",
        ),
        nullable=False,
    ),
    Column("phone", String, nullable=True),
    Column("organization", String, nullable=True),
    Column("title", String, nullable=True),
    Column("city", String, nullable=True),
    Column("country", String, nullable=True, server_default="Canada"),
    Column("bio", String, nullable=True),
)

clubs = Table(
    "clubs",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True, autoincrement=True),
    Column("name", String, nullable=False, index=True),
    Column("abbreviation", String, nullable=False, index=True),
    Column("country", String, nullable=False, server_default="Canada", index=True),
    Column("representative", String, nullable=True, index=True),
    Column("contact_email", String, nullable=True, index=True),
    Column("created", DateTimeTZ, nullable=False, server_default=func.now()),
    Column("updated", DateTimeTZ, nullable=False, server_default=func.now()),
    Column("creator_id", BigInteger, ForeignKey("users.id"), index=True, nullable=False),
    Index("uq_clubs_creator_name", "creator_id", text("lower(btrim(name))"), unique=True),
    Index(
        "uq_clubs_creator_abbreviation",
        "creator_id",
        text("lower(btrim(abbreviation))"),
        unique=True,
    ),
)

tournaments = Table(
    "tournaments",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True),
    Column("name", String, nullable=False, index=True),
    Column("organizer", String, nullable=False, index=True),
    Column("created", DateTimeTZ, nullable=False, server_default=func.now()),
    Column("start_time", DateTimeTZ, nullable=False),
    Column("location", String, nullable=True),
    Column("description", String, nullable=True),
    Column("dashboard_public", Boolean, nullable=False),
    Column("logo_path", String, nullable=True),
    Column("dashboard_endpoint", String, nullable=True, index=True, unique=True),
    Column("dashboard_preview_token", String, nullable=True, index=True, unique=True),
    Column("scorekeeper_token", String, nullable=True, index=True, unique=True),
    Column("auto_assign_courts", Boolean, nullable=False, server_default="f"),
    Column("status", String, nullable=False, server_default="active"),
    Column("creator_id", BigInteger, ForeignKey("users.id"), index=True, nullable=False),
)

players = Table(
    "players",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True),
    Column(
        "tournament_id",
        BigInteger,
        ForeignKey("tournaments.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    ),
    Column("name", String, nullable=False, index=True),
    Column(
        "club_id",
        BigInteger,
        ForeignKey("clubs.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    ),
    Column("code", String, nullable=True, index=True),
    Column("created", DateTimeTZ, nullable=False, server_default=func.now()),
    Column("wins", Integer, nullable=False),
    Column("data", JSONB, nullable=False),
    # code unique per tournament (same code allowed in different tournaments)
    UniqueConstraint("tournament_id", "code", name="uq_players_tournament_code"),
    # optional: GIN index for fast JSON queries
    Index("ix_players_data_gin", "data", postgresql_using="gin"),
)

players_field = Table(
    "players_field",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True),
    Column(
        "tournament_id",
        BigInteger,
        ForeignKey("tournaments.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    ),
    Column("key", String, nullable=False),
    Column("label", String, nullable=False),
    Column(
        "include", Boolean, nullable=False, server_default="t"
    ),  # checkbox state to include in table
    Column(
        "import_required",
        Boolean,
        nullable=False,
        server_default="t",
    ),  # must appear in Excel imports
    Column(
        "type",
        Enum("TEXT", "CHECKBOX", "NUMBER", "DROPDOWN", name="player_field_type"),
        nullable=False,
    ),
    Column("position", Integer, nullable=False),  # to preserve column order
    Column(
        "options", JSONB, nullable=False, server_default=text("'[]'::jsonb")
    ),  # only used for dropdowns
)

teams_category = Table(
    "teams_category",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True),
    Column(
        "tournament_id",
        BigInteger,
        ForeignKey("tournaments.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    ),
    Column("name", String, nullable=False),
    Column("color", String, nullable=False),
    Column("position", Integer, nullable=False, server_default="0"),
    UniqueConstraint("tournament_id", "name", name="uq_teams_category_tournament_name"),
)

teams = Table(
    "teams",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True),
    Column("code", String, nullable=False, index=True),
    Column(
        "club_id",
        BigInteger,
        ForeignKey("clubs.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    ),
    Column(
        "category_id",
        BigInteger,
        ForeignKey("teams_category.id", ondelete="RESTRICT"),
        nullable=False,
    ),
    Column("created", DateTimeTZ, nullable=False, server_default=func.now()),
    Column("updated", DateTimeTZ, nullable=False, server_default=func.now()),
    # try this later: Column("updated", DateTimeTZ, nullable=False, server_default=func.now(), onupdate=func.now()),
    Column(
        "tournament_id",
        BigInteger,
        ForeignKey("tournaments.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    ),
    Column("wins", Integer, nullable=False, server_default="0"),
    Index("ix_teams_team_category_id", "category_id"),
    # Same team name allowed across categories; not within one category.
    UniqueConstraint(
        "tournament_id",
        "category_id",
        "code",
        name="uq_teams_tournament_category_code",
    ),
)

teams_x_clubs = Table(
    "teams_x_clubs",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True),
    Column("team_id", BigInteger, ForeignKey("teams.id", ondelete="CASCADE"), nullable=False),
    Column("club_id", BigInteger, ForeignKey("clubs.id", ondelete="RESTRICT"), nullable=False),
    UniqueConstraint("team_id", "club_id", name="uq_teams_x_clubs_team_club"),
    Index("ix_teams_x_clubs_club_id", "club_id"),
)

players_x_teams = Table(
    "players_x_teams",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True),
    Column("player_id", BigInteger, ForeignKey("players.id", ondelete="CASCADE"), nullable=False),
    Column("team_id", BigInteger, ForeignKey("teams.id", ondelete="CASCADE"), nullable=False),
    Column(
        "position",
        Enum(
            "SENPO",
            "JIHOU",
            "CHUKEN",
            "FUKUSHOU",
            "TAISHO",
            name="player_position_type",
        ),
        nullable=True,
    ),
    UniqueConstraint("player_id", "team_id", name="uq_players_x_teams_player_team"),
    # Multiple unset positions are allowed; filled positions must be unique per team.
    Index(
        "uq_players_x_teams_team_position",
        "team_id",
        "position",
        unique=True,
        postgresql_where=text("position IS NOT NULL"),
    ),
)

divisions = Table(
    "divisions",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True),
    Column("name", String, nullable=False, index=True),
    Column("description", String, nullable=True),
    Column("prefix", String, nullable=True, index=True),  # optional, ex 'E'
    Column(
        "tournament_id",
        BigInteger,
        ForeignKey("tournaments.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    ),
    Column("duration_mins", Integer, nullable=False),
    Column("margin_mins", Integer, nullable=False),
    Column(
        "division_type",
        Enum(
            "INDIVIDUALS",
            "TEAMS",
            name="division_type",
        ),
        nullable=False,
    ),
    Column("created", DateTimeTZ, nullable=False, server_default=func.now()),
    # Name unique within a tournament. Prefix unique when set (NULLs allowed many times).
    UniqueConstraint("tournament_id", "name", name="uq_divisions_tournament_name"),
    UniqueConstraint("tournament_id", "prefix", name="uq_divisions_tournament_prefix"),
)

players_x_divisions = Table(
    "players_x_divisions",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True),
    Column("player_id", BigInteger, ForeignKey("players.id", ondelete="CASCADE"), nullable=False),
    Column(
        "division_id",
        BigInteger,
        ForeignKey("divisions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    ),
    Column("bias", Boolean, nullable=False, server_default="f"),
    UniqueConstraint(
        "player_id", "division_id", name="unique_player_division"
    ),  # ensures player does not get inserted multiple times into same division
)

brackets = Table(
    "brackets",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True),
    Column("index", Integer, nullable=False),  # order of brackets w/n division
    Column(
        "division_id",
        BigInteger,
        ForeignKey("divisions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    ),
    Column("num_players", Integer, nullable=False),
    Column("title", String, nullable=True),  # title of the bracket, optional
)

bracket_edit_locks = Table(
    "bracket_edit_locks",
    metadata,
    Column(
        "bracket_id",
        BigInteger,
        ForeignKey("brackets.id", ondelete="CASCADE"),
        primary_key=True,
    ),
    Column("holder_session_id", String, nullable=False),
    Column("holder_name", String, nullable=False),
    Column("updated_at", DateTimeTZ, nullable=False, server_default=func.now()),
    Index("ix_bracket_edit_locks_updated_at", "updated_at"),
)

players_x_brackets = Table(
    "players_x_brackets",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True),
    Column("player_id", BigInteger, ForeignKey("players.id", ondelete="CASCADE"), nullable=False),
    Column(
        "bracket_id",
        BigInteger,
        ForeignKey("brackets.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    ),
    Column("bracket_idx", Integer, nullable=False),
    Index("ix_players_x_brackets_player_id", "player_id"),
)

teams_x_divisions = Table(
    "teams_x_divisions",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True, autoincrement=True),
    Column("team_id", BigInteger, ForeignKey("teams.id", ondelete="CASCADE"), nullable=False),
    Column(
        "division_id",
        BigInteger,
        ForeignKey("divisions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    ),
    Column("bias", Boolean, nullable=False, server_default="f"),
    UniqueConstraint("team_id", "division_id", name="unique_team_division"),
)

teams_x_brackets = Table(
    "teams_x_brackets",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True, autoincrement=True),
    Column("team_id", BigInteger, ForeignKey("teams.id", ondelete="CASCADE"), nullable=False),
    Column(
        "bracket_id",
        BigInteger,
        ForeignKey("brackets.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    ),
    Column("bracket_idx", Integer, nullable=False),
    Index("ix_teams_x_brackets_team_id", "team_id"),
)

# Player filled-bracket slot state (scores + advances). Seeds stay in players_x_brackets.
player_bracket_cells = Table(
    "player_bracket_cells",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True, autoincrement=True),
    Column(
        "bracket_id",
        BigInteger,
        ForeignKey("brackets.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    Column("slot_idx", Integer, nullable=False),
    Column(
        "player_id",
        BigInteger,
        ForeignKey("players.id", ondelete="SET NULL"),
        nullable=True,
    ),
    Column("score", String, nullable=False, server_default=""),
    UniqueConstraint("bracket_id", "slot_idx", name="uq_player_bracket_cells_bracket_slot"),
)

# Team filled-bracket slot state (advances only; no score column). Seeds stay in teams_x_brackets.
team_bracket_cells = Table(
    "team_bracket_cells",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True, autoincrement=True),
    Column(
        "bracket_id",
        BigInteger,
        ForeignKey("brackets.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    Column("slot_idx", Integer, nullable=False),
    Column(
        "team_id",
        BigInteger,
        ForeignKey("teams.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    ),
    UniqueConstraint("bracket_id", "slot_idx", name="uq_team_bracket_cells_bracket_slot"),
)

courts = Table(
    "courts",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True),
    Column("name", Text, nullable=False),
    Column("created", DateTimeTZ, nullable=False, server_default=func.now()),
    Column("tournament_id", BigInteger, ForeignKey("tournaments.id"), nullable=False, index=True),
    Column("display_order", Integer, nullable=False, server_default="0"),
)

schedule_timeblocks = Table(
    "schedule_timeblocks",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True, autoincrement=True),
    Column(
        "tournament_id",
        BigInteger,
        ForeignKey("tournaments.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    Column(
        "court_id",
        BigInteger,
        ForeignKey("courts.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    ),
    Column("start_time", DateTimeTZ, nullable=False),
    Column("duration_mins", Integer, nullable=False),
    Column("kind", String, nullable=False),
    Column("label", Text, nullable=False),
    Column(
        "division_id", BigInteger, ForeignKey("divisions.id", ondelete="SET NULL"), nullable=True
    ),
    Column("bracket_id", BigInteger, ForeignKey("brackets.id", ondelete="SET NULL"), nullable=True),
    Column("color", String, nullable=True),
)

schedule_custom_blocks = Table(
    "schedule_custom_blocks",
    metadata,
    Column("id", BigInteger, primary_key=True, index=True, autoincrement=True),
    Column(
        "tournament_id",
        BigInteger,
        ForeignKey("tournaments.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    Column("label", Text, nullable=False),
    Column("duration_mins", Integer, nullable=False),
)
