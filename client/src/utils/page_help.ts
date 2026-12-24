export type PageHelpContent = {
  title: string;
  body: string;
};

/** Organizer pages only. Marketing, guest, scorekeeper, and participant views have no help button. */
const HELP: Record<string, PageHelpContent> = {
  "/tournaments": {
    title: "Tournaments",
    body: "Create a tournament or open one to manage players, brackets, courts, and scores.",
  },
  "/clubs": {
    title: "Clubs",
    body: "Add the dojos that players belong to. Clubs are reused across tournaments and help with seeding.",
  },
  "/user": {
    title: "Your account",
    body: "Update the name and contact details on your organizer account.",
  },
  "/tournaments/[id]/participants/players": {
    title: "Players",
    body: "Import or add players, then generate individual divisions from this roster.",
  },
  "/tournaments/[id]/participants/teams": {
    title: "Teams",
    body: "Build team rosters, then generate team divisions from this list.",
  },
  "/tournaments/[id]/participants": {
    title: "Participants",
    body: "Add players and teams, then generate divisions from this roster.",
  },
  "/tournaments/[id]/divisions": {
    title: "Brackets",
    body: "Go to the Players or Teams page and create divisions there to see them here. Open a division to review seeding or export expanded brackets.",
  },
  "/tournaments/[id]/divisions/[division_id]/edit": {
    title: "Edit brackets",
    body: "Drag players or teams to adjust seeding. Save when the trees look right. Scorekeeping locks this page until you unlock the division.",
  },
  "/tournaments/[id]/schedule": {
    title: "Schedule",
    body: "Place division blocks on courts. Block length comes from match duration plus margin.",
  },
  "/tournaments/[id]/scores": {
    title: "Scores",
    body: "Pick a division to open the scoring editor. Progress shows how many groups are finished.",
  },
  "/tournaments/[id]/scores/[division_id]": {
    title: "Score editor",
    body: "Open Edit on a group to enter marks. If someone else is editing, organizers can release the lock.",
  },
  "/tournaments/[id]/results": {
    title: "Results",
    body: "Placements appear after a division has a champion. Publish the participant board when you want athletes to see them.",
  },
  "/tournaments/[id]/settings": {
    title: "Settings",
    body: "Set the participant link, publish the public board, and manage the scorekeeper code. Rotate or disable that code after the event.",
  },
  "/tournaments/[id]/guide": {
    title: "Scorekeeper guide",
    body: "How to find your court, enter marks, and pick winners during the tournament.",
  },
};

export function pageHelpForPath(pathname: string): PageHelpContent | null {
  return HELP[pathname] ?? null;
}
