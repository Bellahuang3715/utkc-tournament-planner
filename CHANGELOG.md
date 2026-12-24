<!-- ABOUT THE PROJECT -->
## Changelog

### Unreleased

Features

* Password reset and email verification for organizer accounts
* Try a 30-minute demo from the landing page
* Dark mode toggle is available again
* Organizer and public Results pages show placements from scored finals
* Find matches shows court names from the published schedule
* Player codes are assigned on the server when players are attached to a division
* Scores pages show completed/total progress for groups and matches
* Organizers can force-release a scorekeeper edit lock
* Every app page has a help button that explains what the page is for
* Excel bracket export is expanded-only

Improvements

* Production config covers CORS, captcha, metrics, docs, and rate limits
* Participant pages show fetch errors instead of looking empty
* Client lint and TypeScript checks run in CI
* Division scores editor UI is split into group, finals, and legend components
* Frontend API types come from the generated OpenAPI client, and CI fails if that client is stale

Bug Fixes

* Creating a court reads the new row back with a correct SQL filter

Others

* Playtest URLs, CHANGELOG, landing journey screenshots, and a production deploy runbook

### Version 1.0

Features

* User authentication setup with Firebase
    * Registration/ Sign Up
    * Log In
    * Forgot Password
    * Logout
    * Email verification
* Event management page
    * Create and manage tournament details (ex. name, date, location)
    * Filter and order events based on custom criteria
* Custom forms to collect participants information
* Automatic bracket generation based on custom criteria
* Club and roster management, including Excel import
* Individual and team divisions with seeding
* Court scheduling
* Live scorekeeping with scorekeeper access codes
* Public participant board for schedule, brackets, scores, and results

Improvements

Bug Fixes

Others
