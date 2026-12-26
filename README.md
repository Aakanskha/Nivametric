# Nivametric

An AI-powered work prioritization dashboard for a Client Engagement (CE) manager. It shows what needs action now, who has room, which team holds each query, and lets the manager assign, close and follow up in one place.

Product management assignment by Aakanksha. **All companies, people and queries are invented.**

![Dashboard](design/screens/01-Dashboard.png)

## Assignment files
| Part | Where |
|---|---|
| Working MVP (live) | https://aakanskha.github.io/Nivametric/ |
| PRD | [docs/Nivametric_PRD.pdf](docs/Nivametric_PRD.pdf) |
| UI and UX design | [All 12 screens as a PDF](design/Nivametric_UX_Design.pdf), [pictures](design/screens), [Claude Design link](https://claude.ai/artifact/7CRkQSCPiuMVvNX87TyPeN) |
| AI workflow | [docs/Nivametric_AI_Workflow.pdf](docs/Nivametric_AI_Workflow.pdf) |
| Demo video | [Full video, 5 min](https://aakanskha.github.io/Nivametric/video/full/), [app only, 2 min](https://aakanskha.github.io/Nivametric/video/) |
| Source code | The files in this folder |

## Run it
Open `index.html` in Chrome, Edge or Safari. There is nothing to install.

It is a static site, so GitHub Pages can host it. From an https address, Chrome and Edge can also install it as an app on Windows and Mac.

## Pages
| Page | What it does |
|---|---|
| Dashboard | Queries that need action now, team status, bandwidth, query counts for any date, top work, support teams, meetings |
| Team member | One RM's queries with whom each one is, TAT and time left |
| Assign work | The priority feed. Assign, keep, remark, change the flag, undo |
| Item details | Client request, AI summary, why it is Immediate, history, status actions, ask for a status |
| Outlook inbox | Simulated inbox of the person who got the question, with a reply |
| Query list, Support teams, Search | All queries, work with other teams, and one search box that understands plain words |

## Files
| File | Job |
|---|---|
| `data.js`, `extra-data.js`, `history.js` | Mock data: 120 queries for today, support notes, new emails, past days and the next day |
| `content.js` | What each client asked and a short summary. Written by Claude |
| `rules.js` | Flag, order, blocked and bandwidth. Plain code, no AI |
| `store.js` | One shared record for all pages. Saves changes and undo |
| `ai.js` | Live Claude calls, checks, and a fallback without AI |
| `search.js`, `app.js`, `styles.css` | Search, pages and look |
| `sw.js`, `manifest.webmanifest` | Offline use and installing |

## Tests
`node tests/rules.test.js` (16 tests) and `python tests/browser_test.py` (clicks through every page).

## How AI is used
- Rules decide the flag, so it is the same every time and can be explained. AI only writes text.
- Saved summaries were written by Claude from the mock data.
- "Write it again" and the status email ask Claude live only when the app is open inside Claude. Elsewhere the app uses saved text or text made from the data, and says so.
- Live text with an ID or number that is not in the data is rejected.

## Limits
Mock data, a fixed demo clock (Thu 24 Dec 2026, 3:30 PM), no login, and changes are saved only in your browser. Outlook is simulated: no email is read or sent. TAT counts all hours, not working hours.
