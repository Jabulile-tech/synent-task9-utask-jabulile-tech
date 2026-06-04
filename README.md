# uTask – Task Management & Productivity Dashboard

A full-stack productivity dashboard built with **Python (Flask)**, **SQLite**, and **vanilla HTML/CSS/JS**.  
Developed as part of the Synent Technologies internship programme — Task 9.

---

## Features

| Area | Highlights |
|---|---|
| **Authentication** | Register / Login · password hashing · Student or Professional role |
| **Dashboard** | Glassmorphism 3-column layout · stat cards · donut chart · activity line chart · budget bar chart |
| **Task management** | Create · update status · delete · overdue flagging · live search + filter |
| **Meetings** | Add meetings per category · mark attended / pending |
| **Analytics** | KPI cards · completion rate · weekly activity · budget breakdown · meeting attendance |
| **Task List** | Dedicated page with real-time title search + status filter tabs |
| **Calendar** | Full month-navigation calendar · task dots · click a date to see its tasks |
| **Inbox** | Automatic alerts – overdue, due today, upcoming, completed tasks |
| **Settings** | Profile picture upload · display name · role · email · password change · theme toggle |
| **Themes** | Light (soft lavender) and Dark (deep navy) — persisted in `localStorage` |
| **Search** | Global live search across tasks and meetings with highlighted matches |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.x · Flask · Flask-SQLAlchemy · Flask-Login |
| Database | SQLite (auto-created `uTask.db`) |
| Frontend | HTML5 · CSS3 (Custom Properties / Glassmorphism) · Vanilla JS |
| Charts | Canvas API — line chart, bar chart, donut, gauge circles |

---

## Project Structure

```
synent-task9-utask-jabulile-tech/
├── app.py                  # Flask app, models, all routes
├── requirements.txt
├── static/
│   ├── css/style.css       # Full design system — light & dark tokens
│   ├── js/main.js          # Charts, modals, AJAX, calendar, search
│   └── img/logo.png        # App logo
└── templates/
    ├── login.html          # Login / Register
    ├── dashboard.html      # Main 3-column dashboard
    ├── analytics.html      # Analytics overview
    ├── tasklist.html       # Task list with search
    ├── calendar_view.html  # Full calendar
    ├── inbox.html          # Notifications inbox
    └── settings.html       # User settings
```

---

## Getting Started

### Prerequisites

- Python 3.8+

### Installation

```bash
# 1. Clone
git clone https://github.com/Jabulile-tech/synent-task9-utask-jabulile-tech.git
cd synent-task9-utask-jabulile-tech

# 2. Virtual environment
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Run
python app.py
```

Open **http://127.0.0.1:5000**

### Demo credentials

| Username | Password |
|---|---|
| `mariya` | `password` |

A demo account with sample tasks, meetings and schedule events is created automatically on first run.

---

## API Reference

| Method | Route | Purpose |
|---|---|---|
| GET/POST | `/login` | Authentication |
| GET/POST | `/register` | New account |
| GET | `/` | Dashboard |
| GET/POST | `/settings` | User settings |
| POST | `/settings/avatar` | Upload profile picture |
| POST | `/task/create` | Create task |
| POST | `/task/<id>/status` | Update task status |
| POST | `/task/<id>/delete` | Delete task |
| POST | `/meeting/<id>/attend` | Toggle attendance |
| GET | `/analytics` | Analytics page |
| GET | `/tasklist` | Task list page |
| GET | `/calendar-view` | Calendar page |
| GET | `/inbox` | Inbox |
| GET | `/api/search?q=` | Live search |
| GET | `/api/tasks/month` | Calendar task dots |

---

## Author

**Jabulile** · [@Jabulile-tech](https://github.com/Jabulile-tech)  
Synent Technologies Internship — Task 9
