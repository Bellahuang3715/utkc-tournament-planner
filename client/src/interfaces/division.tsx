export type DivisionType = 'INDIVIDUALS' | 'TEAMS';

export interface Division {
  id: number;
  name: string;
  description?: string | null;
  prefix?: string | null;
  tournament_id: number;
  duration_mins: number;
  margin_mins: number;
  division_type: DivisionType;
  created: string; // ISO datetime
}

export type DivisionPlayer = {
  id: number;
  name: string;
  club: string;
  code: string | null;
  /** From players table data.participant_number; used as display ID in Division B. */
  participant_number?: string | null;
  bias: boolean;
};

export type DivisionTeam = {
  id: number;
  code: string;
  club_id?: number;
  club: string;
  category: string;
  category_color?: string | null;
  bias: boolean;
};

export interface DivisionFormValues {
  name: string;
  prefix?: string | null;
  duration_mins: number;
  margin_mins: number;
  division_type: DivisionType;
}

export interface DivisionUpdateValues extends DivisionFormValues {
  description: string;
  schedule_update?: {
    placement_ids: string[];
    durations: Record<string, number>;
    push_later: boolean;
  };
}

export interface DivisionCreateValues extends DivisionFormValues {
  tournament_id: number;
  description?: string | null;
}

/** Individuals-division membership row for coded/uncoded roster guards. */
export interface IndividualsPlayerMembership {
  player_id: number;
  player_name: string;
  division_id: number;
  division_name: string;
  prefix?: string | null;
}
