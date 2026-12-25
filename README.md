# Boundary Live

Build me an iPhone and Android app for  # Build a Local Cricket Tournament Scoring App

Act as a senior mobile app developer, UI/UX designer, and backend engineer. Build a modern cricket scoring application for local cricket tournaments, inspired by the live-scoring experience of CREX, but with an original design, unique branding, better colours, smooth animations, and a simple user experience.

The app should be suitable for local cricket tournaments, street cricket, college tournaments, and friendly matches.

## 1. User Authentication
- Allow users to sign in and register using Google Login.
- Each user should have a unique profile.
- Display the user's name and profile picture.
- Each user should be able to access their own created matches.

## 2. Create a Match Room
After logging in, the user should have an option to **Create Match**.

The person who creates the room becomes the **Room Owner / Match Admin**.

The match creator should be able to:
- Enter the tournament name and match title.
- Create Team A and Team B.
- Add, edit, and remove players.
- Select playing XI and substitute players.
- Set team names, logos, and player names.
- Generate a unique room code or team code.
- Share the code with other members.

Other users should be able to enter the room code and view the live match score without needing permission from the creator for read-only access.

## 3. Match Configuration
Before starting the match, allow the room owner to configure:

- Number of overs (5, 6, 10, 15, 20 or custom).
- Number of players per team.
- Wide-ball rules and penalty runs.
- No-ball rules and penalty runs.
- Free hit option after a no-ball.
- Byes and leg-byes.
- Wicket and dismissal rules.
- Optional powerplay settings.

Allow the creator to edit teams, players, and match settings before the match starts.

Only the room owner should have administrative control over the match and scoring.

## 4. Live Cricket Scoring
Create an interactive scoring screen with buttons for:

- 0, 1, 2, 3, 4, 5 and 6 runs.
- Wide.
- No-ball.
- Wicket.
- Bye.
- Leg-bye.
- Undo last action.
- Change striker and non-striker when required.

Automatically calculate:
- Total runs and wickets.
- Overs and balls.
- Current run rate.
- Required run rate.
- Remaining runs and balls.
- Current striker and non-striker.
- Current bowler.
- Partnership runs.
- Fall of wickets.

Apply correct cricket scoring rules. Wides and no-balls should not count as legal deliveries. Handle strike rotation, over completion, extras, and wickets correctly.

## 5. Batter and Bowler Statistics

Automatically generate individual player statistics.

**Batter statistics:**
- Runs scored.
- Balls faced.
- Fours and sixes.
- Strike rate.
- Not-out status.

Formula:

Strike Rate = (Runs Scored / Balls Faced) × 100

**Bowler statistics:**
- Overs bowled.
- Runs conceded.
- Wickets taken.
- Economy rate.
- Maidens.
- Bowling strike rate.

Formula:

Economy Rate = Runs Conceded / Overs Bowled

Run rate = Total Runs / Overs Bowled.

Calculate overs correctly using legal deliveries rather than treating an over as a decimal number.

## 6. Live Score Sharing
This is one of the most important features.

- Every match room should have a unique sharing code.
- Other members can enter the code to view the match.
- Display live scores with real-time updates.
- Viewers should see the current score, overs, wickets, batter statistics, bowler statistics, and commentary.
- Viewers must not be able to edit or change the score.
- Changes made by the room owner should automatically appear on every connected viewer's screen without refreshing.

## 7. Match History and Saved Matches
- Automatically save every match created by a user.
- Display saved matches under the creator's account.
- Allow the creator to reopen completed matches and view scorecards.
- Show match date, tournament name, teams, final score, and result.
- Include match status: Upcoming, Live, and Completed.
- Preserve match data even after the user logs out.
- Do not allow another user to edit or delete someone else's match.

## 8. UI/UX Design and Theme

Create a premium cricket-themed interface with an original visual identity.

Design direction:
- Dark stadium-inspired theme.
- Deep navy or charcoal backgrounds.
- Cricket-field green as the primary accent.
- Bright lime or electric green for live scores.
- White text with excellent readability.
- Use orange or gold for important highlights.

Design requirements:
- Modern dashboard.
- Beautiful match cards.
- Animated live score updates.
- Smooth page transitions.
- Animated boundary and wicket notifications.
- Interactive scoring buttons with subtle feedback.
- Animated progress indicators.
- Attractive player profile cards.
- Clean scorecards similar to professional cricket applications.
- Responsive layouts for different mobile screen sizes.
- Light and dark theme support.

Use animations tastefully. The app should feel professional, smooth, and fast, not overloaded with effects.

## 9. Main Screens

Build these screens:

1. Splash Screen.
2. Google Login Screen.
3. Home Dashboard.
4. Create Match Screen.
5. Team and Player Management Screen.
6. Match Configuration Screen.
7. Live Scoring Screen.
8. Live Match Viewer Screen.
9. Full Scorecard Screen.
10. Match History Screen.
11. User Profile and Settings Screen.

## 10. Technology and Backend

Use:
- Flutter for cross-platform mobile development.
- Firebase Authentication for Google Login.
- Cloud Firestore for storing users, teams, matches, and scorecards.
- Firestore real-time listeners for live score updates.
- Firebase Security Rules to ensure that only the match creator can modify their match.
- A reliable database structure that supports multiple simultaneous matches.

Make scoring updates consistent and reliable. Use atomic updates or transactions where necessary to prevent duplicate or incorrect scores.

## 11. Important Development Requirements

Do not create just a static UI or a frontend demo. Build functional authentication, match creation, team management, scoring calculations, real-time score sharing, and match history.

Use reusable components and clean code architecture.

Validate scoring actions and handle accidental inputs through an undo feature. Test the cricket scoring logic for regular balls, wides, no-balls, wickets, strike changes, and innings completion.

Start by designing the complete application structure and database architecture. Then implement each screen and connect it to the backend.

**Final Goal:** Create a beautiful, reliable, real-time cricket scoring application where one person manages and scores a local cricket match while everyone else can follow the live score simply by entering a room code.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ab2f121d-aa8c-411e-92a7-04c75d525b9b).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
