export type PageHelpContent = {
  title: string;
  body: string;
};

const HELP: Record<string, PageHelpContent> = {
  "/": {
    title: "Welcome",
    body: "Choose whether you are organizing a tournament, scoring matches, or looking up your own schedule.",
  },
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
  "/scorekeeping": {
    title: "Scorekeeper access",
    body: "Enter the scorekeeper code from the organizer, plus your name, to open the scoring pages.",
  },
  "/join": {
    title: "Find a tournament",
    body: "Enter the participant code or paste the public tournament link to open the live board.",
  },
  "/login": {
    title: "Log in",
    body: "Organizers sign in here. Participants and scorekeepers do not need an account.",
  },
  "/register": {
    title: "Create an account",
    body: "Register as an organizer to create tournaments, import rosters, and publish a participant board.",
  },
  "/welcome": {
    title: "Get started",
    body: "Pick the path that matches your role: organizer, scorekeeper, or participant.",
  },
  "/usage-guide": {
    title: "Usage guide",
    body: "Step-by-step instructions for setting up a tournament and running event day.",
  },
  "/faq": {
    title: "FAQ",
    body: "Short answers to common organizer, scorekeeper, and participant questions.",
  },
  "/about": {
    title: "About KenManage",
    body: "Background on the project and how it is meant to be used at a kendo tournament.",
  },
  "/features": {
    title: "Features",
    body: "An overview of roster import, brackets, courts, scorekeeping, and the public board.",
  },
  "/contact": {
    title: "Contact",
    body: "Ways to report a bug, ask a question, or contribute to KenManage.",
  },
  "/license": {
    title: "License",
    body: "KenManage is free software under the AGPL-3.0 license.",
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
  "/t/[slug]": {
    title: "Tournament home",
    body: "Shortcuts to your matches, schedule, brackets, scores, and results.",
  },
  "/t/[slug]/matches": {
    title: "Find my matches",
    body: "Search by name or player code to see when and where you play.",
  },
  "/t/[slug]/schedule": {
    title: "Schedule",
    body: "Court timetable for the day. Check which group is on which court.",
  },
  "/t/[slug]/brackets": {
    title: "Brackets",
    body: "Open a division to see its groups and elimination trees.",
  },
  "/t/[slug]/brackets/[divisionId]": {
    title: "Division brackets",
    body: "Follow a group through the rounds. Scores update as matches finish.",
  },
  "/t/[slug]/participants": {
    title: "Players",
    body: "Roster by club, including player codes when the organizer assigned them.",
  },
  "/t/[slug]/scores": {
    title: "Scores",
    body: "Live results by division. Each card shows how many groups are completed.",
  },
  "/t/[slug]/scores/[divisionId]": {
    title: "Division scores",
    body: "Open a group to see match marks. Each card shows how many matches are completed.",
  },
  "/t/[slug]/scores/[divisionId]/[bracketId]": {
    title: "Group scores",
    body: "Read-only bracket for this group. Marks and winners update as scorekeepers save.",
  },
  "/t/[slug]/results": {
    title: "Results",
    body: "Final placements for published divisions.",
  },
  "/t/[slug]/about": {
    title: "About this board",
    body: "What this public tournament site shows, and how to send feedback.",
  },
};

export function pageHelpForPath(pathname: string): PageHelpContent | null {
  return HELP[pathname] ?? null;
}
