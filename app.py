from flask import (Flask, render_template, request,
                   redirect,
                   url_for, flash, session)
from flask_sqlalchemy import SQLAlchemy
from flask_login import (LoginManager, login_user, login_required,
                         logout_user, current_user, UserMixin)
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime, date, timedelta
import calendar
import os
import uuid

ALLOWED_AVATAR_EXTS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}

DAILY_QUOTES = [
    ("The secret of getting ahead is getting started.",
     "Mark Twain"),
    ("It always seems impossible until it's done.", "Nelson Mandela"),
    ("Don't watch the clock; do what it does. Keep going.", "Sam Levenson"),
    ("The future depends on what you do today.", "Mahatma Gandhi"),
    ("Your time is limited — don't waste it living someone else's life.",
     "Steve Jobs"),
    ("Success is not final, failure is not fatal: it is the courage.",
     "Winston Churchill"),
    ("Believe you can and you're halfway there.", "Theodore Roosevelt"),
    ("The only way to do great work is to love what you do.", "Steve Jobs"),
    ("In the middle of every difficulty lies opportunity.", "Albert Einstein"),
    ("It does not matter how slowly you go as long as you do not stop.",
     "Confucius"),
    ("You are never too old to set another goal or to dream a new dream.",
     "C.S. Lewis"),
    ("The best time to plant a tree was 20 years ago. The second best is now.",
     "Chinese Proverb"),
    ("Every child is an artist. The problem is how to remain one forever.",
     "Pablo Picasso"),
    ("Build your own dreams, or someone else will hire you to build theirs.",
     "Farrah Gray"),
    ("We may encounter many defeats but we must not be defeated.",
     "Maya Angelou"),
    ("Whether you think you can or you can't, you're right.", "Henry Ford"),
    ("The mind is everything. What you think you become.", "Buddha"),
    ("Happiness comes from your own actions.", "Dalai Lama"),
    ("Push yourself — no one else is going to do it for you.", "Anonymous"),
    ("Great things never come from comfort zones.", "Anonymous"),
    ("Wake up with determination. Go to bed with satisfaction.", "Anonymous"),
    ("Hard work beats talent when talent doesn't work hard.", "Tim Notke"),
    ("Don't let the fear of losing be greater than the excitement of winning.",
     "Robert Kiyosaki"),
    ("The only impossible journey is the one you never begin.",
     "Tony Robbins"),
    ("Magic is believing in yourself. If you can do that, you can make it.",
     "Goethe"),
    ("I find that the harder I work, the more luck I seem to have.",
     "Thomas Jefferson"),
    ("Success is not the key to happiness. Happiness is the key to success.",
     "Albert Schweitzer"),
    ("We generate fears while we sit. We overcome them by action.",
     "Dr. Henry Link"),
    ("Life is either a daring adventure or nothing.", "Helen Keller"),
    ("You miss 100% of the shots you don't take.", "Wayne Gretzky"),
    ("Dream bigger. Do bigger.", "Anonymous"),
    ("What you do today can improve all your tomorrows.", "Ralph Marston"),
    ("Don't stop when you're tired. Stop when you're done.", "Anonymous"),
    ("Definiteness of purpose is the starting point of all achievement.",
     "W. Clement Stone"),
    ("I am not a product of my circumstances. I am a product of my decisions.",
     "Stephen Covey"),
]


def get_daily_quote():
    idx = date.today().timetuple().tm_yday % len(DAILY_QUOTES)
    return DAILY_QUOTES[idx]


BASE_DIR = os.path.abspath(os.path.dirname(__file__))
DB_PATH = os.path.join(BASE_DIR, 'uTask.db')
AVATAR_FOLDER = os.path.join(BASE_DIR, 'static', 'uploads', 'avatars')

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('UTASK_SECRET', 'dev-secret-key')
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + DB_PATH
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)
login_manager = LoginManager(app)
login_manager.login_view = 'login'


class User(UserMixin, db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    email = db.Column(db.String(120), nullable=True)
    display_name = db.Column(db.String(100), nullable=True)
    role = db.Column(db.String(20), default='Student')
    avatar_filename = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)


class Task(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    status = db.Column(db.String(20), default='Pending')
    due_date = db.Column(db.Date)
    budget = db.Column(db.Float, default=0.0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class Meeting(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    time_slot = db.Column(db.String(50))
    category = db.Column(db.String(50))
    status = db.Column(db.String(20), default='Scheduled')


class ScheduleEvent(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    start_time = db.Column(db.String(8), nullable=False)   # "09:00"
    end_time = db.Column(db.String(8), nullable=False)     # "10:00"
    color = db.Column(db.String(10), default='purple')


@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))


def create_sample_data():
    if User.query.count() > 0:
        return
    u = User(username='mariya', email='mariya@example.com')
    u.set_password('password')
    db.session.add(u)
    db.session.commit()

    # sample tasks
    tasks = [
        Task(user_id=u.id, title='Design new landing page', status='Passed',
             due_date=date(2026, 8, 2), budget=200.0),
        Task(user_id=u.id, title='Write unit tests', status='Not Passed',
             due_date=date(2026, 8, 5), budget=150.0),
        Task(user_id=u.id, title='Setup CI pipeline', status='Pending',
             due_date=date(2026, 8, 8), budget=300.0),
        Task(user_id=u.id, title='Client onboarding', status='Passed',
             due_date=date(2026, 8, 3), budget=100.0),
    ]
    db.session.bulk_save_objects(tasks)

    # sample meetings
    meetings = [
        Meeting(user_id=u.id, title='Sprint Daily Meeting',
                time_slot='09:00 am - 10:00 am', category='Sprint'),
        Meeting(user_id=u.id, title='Meeting with Client',
                time_slot='12:00 pm - 01:00 pm', category='Client'),
        Meeting(user_id=u.id, title='Meeting with HR',
                time_slot='03:00 pm - 04:00 pm', category='HR'),
        Meeting(user_id=u.id, title='Design conference',
                time_slot='04:00 pm - 06:00 pm', category='Design'),
    ]
    db.session.bulk_save_objects(meetings)

    schedule = [
        ScheduleEvent(user_id=u.id, title='Coffee break',
                      start_time='09:00', end_time='10:00', color='purple'),
        ScheduleEvent(user_id=u.id, title='New Branding',
                      start_time='11:00', end_time='12:30', color='pink'),
        ScheduleEvent(user_id=u.id, title='Development',
                      start_time='13:00', end_time='16:30', color='purple'),
    ]
    db.session.bulk_save_objects(schedule)
    db.session.commit()


def _ensure_demo_schedule(user_id):
    """Back-fill schedule events for an existing demo user."""
    if ScheduleEvent.query.filter_by(user_id=user_id).count() > 0:
        return
    schedule = [
        ScheduleEvent(user_id=user_id, title='Coffee break',
                      start_time='09:00', end_time='10:00', color='purple'),
        ScheduleEvent(user_id=user_id, title='New Branding',
                      start_time='11:00', end_time='12:30', color='pink'),
        ScheduleEvent(user_id=user_id, title='Development',
                      start_time='13:00', end_time='16:30', color='purple'),
    ]
    db.session.bulk_save_objects(schedule)
    db.session.commit()


def migrate_db():
    """Add columns missing from older DB versions; safe to call repeatedly."""
    from sqlalchemy import inspect, text
    insp = inspect(db.engine)

    meeting_cols = {c['name'] for c in insp.get_columns('meeting')}
    user_cols = {c['name'] for c in insp.get_columns('user')}

    with db.engine.connect() as conn:
        if 'status' not in meeting_cols:
            conn.execute(text(
                "ALTER TABLE meeting ADD COLUMN "
                "status VARCHAR(20) DEFAULT 'Scheduled'"
            ))
        if 'role' not in user_cols:
            conn.execute(text(
                "ALTER TABLE user ADD COLUMN "
                "role VARCHAR(20) DEFAULT 'Student'"
            ))
        if 'display_name' not in user_cols:
            conn.execute(text)
            "ALTER TABLE user ADD COLUMN display_name VARCHAR(100)"
        if 'avatar_filename' not in user_cols:
            conn.execute(text(
                "ALTER TABLE user ADD COLUMN avatar_filename VARCHAR(255)"
            ))
        conn.commit()


def _update_demo_task_dates(user_id):
    today_d = date.today()
    week_start = today_d - timedelta(days=today_d.weekday())
    this_week = {week_start + timedelta(days=i) for i in range(7)}
    tasks = Task.query.filter_by(user_id=user_id).all()
    if not tasks or any(t.due_date in this_week for t in tasks if t.due_date):
        return
    offsets = [0, 1, 2, 4, 0, 2, 4]
    for i, t in enumerate(tasks):
        t.due_date = week_start + timedelta(days=offsets[i % len(offsets)])
    db.session.commit()


def init_db():
    with app.app_context():
        db.create_all()
        migrate_db()
        create_sample_data()
        demo = User.query.filter_by(username='mariya').first()
        if demo:
            _ensure_demo_schedule(demo.id)
            _update_demo_task_dates(demo.id)


@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        username = request.form.get('username')
        email = request.form.get('email')
        password = request.form.get('password')
        if not username or not password:
            flash('Username and password required', 'danger')
            return redirect(url_for('register'))
        if User.query.filter_by(username=username).first():
            flash('Username already exists', 'warning')
            return redirect(url_for('register'))
        role = request.form.get('role', 'Student')
        if role not in ('Student', 'Professional'):
            role = 'Student'
        u = User(username=username, email=email, role=role)
        u.set_password(password)
        db.session.add(u)
        db.session.commit()
        flash('Account created. Please log in.', 'success')
        return redirect(url_for('login'))
    return render_template('login.html', register=True)


@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        user = User.query.filter_by(username=username).first()
        if user and user.check_password(password):
            login_user(user)
            flash('Logged in successfully.', 'success')
            return redirect(url_for('dashboard'))
        flash('Invalid credentials', 'danger')
        return redirect(url_for('login'))
    return render_template('login.html', register=False)


@app.route('/logout')
@login_required
def logout():
    logout_user()
    return redirect(url_for('login'))


@app.route('/')
@login_required
def dashboard():
    user = current_user
    tasks = Task.query.filter_by(user_id=user.id).order_by(Task.due_date).all()
    meetings = Meeting.query.filter_by(user_id=user.id).all()
    schedule_events = ScheduleEvent.query.filter_by(
        user_id=user.id
    ).order_by(ScheduleEvent.start_time).all()

    today = date.today()

    total_projects = len(tasks)
    total_completed = sum(1 for t in tasks if t.status == 'Passed')
    total_meetings_count = len(meetings)

    passed = total_completed
    success_rate = (
        int((passed / total_projects) * 100) if total_projects > 0 else 0
    )

    # Real activity: tasks with due_date on each day of the current week
    days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    week_start = today - timedelta(days=today.weekday())
    activity = [
        sum(1 for t in tasks if t.due_date == week_start + timedelta(
            days=i))
        for i in range(7)
    ]
    # Ensure there is at least one non-zero value
    if not any(activity):
        # Fall back to tasks-created-today peak on today's weekday
        activity[today.weekday()] = max(total_projects, 1)

    # budget summary
    budget_total = sum((t.budget or 0) for t in tasks)
    already_spend = budget_total * 0.4
    amount_left = budget_total - already_spend

    # calendar info for current month
    year = today.year
    month = today.month
    month_name = today.strftime('%B')
    cal_info = calendar.monthrange(year, month)
    first_weekday = cal_info[0]   # 0=Mon … 6=Sun
    days_in_month = cal_info[1]

    # days in current month that have tasks (for calendar dots)
    task_due_days = [
        t.due_date.day for t in tasks
        if t.due_date
        and t.due_date.month == month
        and t.due_date.year == year
    ]

    spend_pct = int((already_spend / budget_total) * 100
                    ) if budget_total > 0 else 40
    left_pct = 100 - spend_pct

    return render_template('dashboard.html', user=user,
                           tasks=tasks, meetings=meetings,
                           total_projects=total_projects,
                           total_completed=total_completed,
                           total_meetings_count=total_meetings_count,
                           success_rate=success_rate,
                           days=days, activity=activity,
                           budget_total=budget_total,
                           already_spend=already_spend,
                           amount_left=amount_left,
                           spend_pct=spend_pct,
                           left_pct=left_pct,
                           year=year, month=month, month_name=month_name,
                           first_weekday=first_weekday,
                           days_in_month=days_in_month,
                           task_due_days=task_due_days,
                           schedule_events=schedule_events,
                           quote=get_daily_quote(),
                           today=today)


@app.route('/task/create', methods=['POST'])
@login_required
def create_task():
    title = request.form.get('title')
    due_date = request.form.get('due_date')
    budget = request.form.get('budget')
    status = request.form.get('status') or 'Pending'
    if not title:
        flash('Task title required', 'warning')
        return redirect(url_for('dashboard'))
    try:
        due = datetime.strptime(due_date, '%Y-%m-%d').date(
        ) if due_date else None
    except Exception:
        due = None
    try:
        bud = float(budget) if budget else 0.0
    except Exception:
        bud = 0.0
    t = Task(user_id=current_user.id, title=title, due_date=due, budget=bud,
             status=status)
    db.session.add(t)
    db.session.commit()
    flash('Task created', 'success')
    return redirect(url_for('dashboard'))


@app.route('/api/task/create', methods=['POST'])
@login_required
def api_create_task():
    # Accept form encoded or JSON
    title = request.form.get('title') or (
        request.json and request.json.get('title'))
    due_date = request.form.get('due_date') or (
        request.json and request.json.get('due_date'))
    budget = request.form.get('budget') or (
        request.json and request.json.get('budget'))
    status = request.form.get('status') or (
        request.json and request.json.get('status')) or 'Pending'
    if not title:
        return {'success': False, 'error': 'title required'}, 400
    try:
        due = datetime.strptime(due_date, '%Y-%m-%d'
                                ).date() if due_date else None
    except Exception:
        due = None
    try:
        bud = float(budget) if budget else 0.0
    except Exception:
        bud = 0.0
    t = Task(user_id=current_user.id,
             title=title, due_date=due, budget=bud, status=status)
    db.session.add(t)
    db.session.commit()

    # recompute summary
    tasks = Task.query.filter_by(user_id=current_user.id).all()
    total_projects = len(tasks)
    passed = sum(1 for tt in tasks if tt.status == 'Passed')
    success_rate = int((passed / total_projects) * 100
                       ) if total_projects > 0 else 0
    budget_total = sum((tt.budget or 0) for tt in tasks)

    return {
        'success': True,
        'task': {
            'id': t.id,
            'title': t.title,
            'status': t.status,
            'due_date': t.due_date.isoformat() if t.due_date else None,
            'budget': t.budget
        },
        'summary': {
            'total_projects': total_projects,
            'success_rate': success_rate,
            'budget_total': budget_total
        }
    }


@app.route('/api/tasks', methods=['GET'])
@login_required
def api_get_tasks():
    # returns tasks for a given date (due_date)
    qdate = request.args.get('date')
    if not qdate:
        return {'success': False, 'error': 'date required'}, 400
    try:
        d = datetime.strptime(qdate, '%Y-%m-%d').date()
    except Exception:
        return {'success': False,
                'error': 'invalid date format, use YYYY-MM-DD'}, 400
    tasks = Task.query.filter_by(user_id=current_user.id, due_date=d).all()
    out = []
    for t in tasks:
        out.append({'id': t.id, 'title': t.title,
                    'status': t.status,
                    'due_date': t.due_date.isoformat() if t.due_date else None,
                    'budget': t.budget})
    return {'success': True, 'date': qdate, 'tasks': out}


@app.route('/schedule/create', methods=['POST'])
@login_required
def create_schedule():
    data = request.get_json(silent=True) or {}
    title = request.form.get('title') or data.get('title', '')
    start = request.form.get('start_time') or data.get('start_time', '')
    end = request.form.get('end_time') or data.get('end_time', '')
    color = request.form.get('color') or data.get('color', 'purple')
    if not title or not start or not end:
        return {'success': False, 'error': 'title, start_time,'
                'end_time required'}, 400
    if color not in ('purple', 'pink', 'blue', 'green'):
        color = 'purple'
    ev = ScheduleEvent(user_id=current_user.id,
                       title=title, start_time=start,
                       end_time=end, color=color)
    db.session.add(ev)
    db.session.commit()
    return {'success': True, 'event': {
        'id': ev.id, 'title': ev.title,
        'start_time': ev.start_time, 'end_time': ev.end_time,
        'color': ev.color,
    }}


@app.route('/schedule/<int:eid>/update', methods=['POST'])
@login_required
def update_schedule(eid):
    ev = ScheduleEvent.query.filter_by(
        id=eid, user_id=current_user.id
    ).first_or_404()
    data = request.get_json(silent=True) or {}
    title = request.form.get('title') or data.get('title')
    start = request.form.get('start_time') or data.get('start_time')
    end = request.form.get('end_time') or data.get('end_time')
    color = request.form.get('color') or data.get('color')
    if title:
        ev.title = title
    if start:
        ev.start_time = start
    if end:
        ev.end_time = end
    if color and color in ('purple', 'pink', 'blue', 'green'):
        ev.color = color
    db.session.commit()
    return {'success': True, 'event': {
        'id': ev.id, 'title': ev.title,
        'start_time': ev.start_time, 'end_time': ev.end_time,
        'color': ev.color,
    }}


@app.route('/schedule/<int:eid>/delete', methods=['POST'])
@login_required
def delete_schedule(eid):
    ev = ScheduleEvent.query.filter_by(
        id=eid, user_id=current_user.id
    ).first_or_404()
    db.session.delete(ev)
    db.session.commit()
    return {'success': True}


@app.route('/task/<int:tid>/delete', methods=['POST'])
@login_required
def delete_task(tid):
    t = Task.query.filter_by(
        id=tid, user_id=current_user.id
    ).first_or_404()
    db.session.delete(t)
    db.session.commit()
    remaining = Task.query.filter_by(user_id=current_user.id).all()
    total = len(remaining)
    passed = sum(1 for tt in remaining if tt.status == 'Passed')
    rate = int((passed / total) * 100) if total > 0 else 0
    return {'success': True, 'total': total, 'success_rate': rate}


@app.route('/settings', methods=['GET', 'POST'])
@login_required
def settings_page():
    if request.method == 'POST':
        action = request.form.get('action')

        if action == 'profile':
            display_name = request.form.get('display_name', '').strip()
            role = request.form.get('role', 'Student')
            email = request.form.get('email', '').strip()
            if role not in ('Student', 'Professional'):
                role = 'Student'
            current_user.display_name = display_name or None
            current_user.role = role
            if email:
                current_user.email = email
            db.session.commit()
            flash('Profile updated successfully', 'success')

        elif action == 'password':
            cur = request.form.get('current_password', '')
            new = request.form.get('new_password', '')
            confirm = request.form.get('confirm_password', '')
            if not current_user.check_password(cur):
                flash('Current password is incorrect', 'danger')
            elif new != confirm:
                flash('New passwords do not match', 'danger')
            elif len(new) < 6:
                flash('Password must be at least 6 characters', 'danger')
            else:
                current_user.set_password(new)
                db.session.commit()
                flash('Password changed successfully', 'success')

        return redirect(url_for('settings_page'))

    task_count = Task.query.filter_by(user_id=current_user.id).count()
    meeting_count = Meeting.query.filter_by(
        user_id=current_user.id
    ).count()
    return render_template('settings.html',
                           user=current_user,
                           task_count=task_count,
                           meeting_count=meeting_count)


@app.route('/api/tasks/month')
@login_required
def api_tasks_month():
    year = request.args.get('year', type=int, default=date.today().year)
    month = request.args.get('month', type=int, default=date.today().month)
    tasks = Task.query.filter(
        Task.user_id == current_user.id,
        db.extract('year',  Task.due_date) == year,
        db.extract('month', Task.due_date) == month,
    ).all()
    days = sorted({t.due_date.day for t in tasks if t.due_date})
    return {'success': True, 'days': days, 'year': year, 'month': month}


@app.route('/meeting/<int:mid>/attend', methods=['POST'])
@login_required
def attend_meeting(mid):
    """Toggle a meeting's attendance status (Scheduled ↔ Attended)."""
    m = Meeting.query.filter_by(
        id=mid, user_id=current_user.id
    ).first_or_404()
    m.status = 'Attended' if (m.status or 'Scheduled') != 'Attended' \
               else 'Scheduled'
    db.session.commit()
    return {'success': True, 'status': m.status}


@app.route('/task/<int:tid>/status', methods=['POST'])
@login_required
def update_task_status(tid):
    """Set a task's status to Pending, Passed, or Not Passed."""
    data = request.get_json(silent=True) or {}
    new_status = request.form.get('status') or data.get('status')
    if new_status not in ('Pending', 'Passed', 'Not Passed'):
        return {'success': False, 'error': 'invalid status'}, 400
    t = Task.query.filter_by(
        id=tid, user_id=current_user.id
    ).first_or_404()
    t.status = new_status
    db.session.commit()
    all_tasks = Task.query.filter_by(user_id=current_user.id).all()
    total = len(all_tasks)
    passed = sum(1 for tt in all_tasks if tt.status == 'Passed')
    rate = int((passed / total) * 100) if total > 0 else 0
    return {'success': True, 'status': t.status, 'success_rate': rate}


@app.route('/api/meetings/all')
@login_required
def api_all_meetings():
    meetings = Meeting.query.filter_by(user_id=current_user.id).all()
    return {'success': True, 'meetings': [
        {
            'id': m.id,
            'title': m.title,
            'time_slot': m.time_slot,
            'category': m.category,
            'status': m.status or 'Scheduled',
        }
        for m in meetings
    ]}


@app.route('/api/tasks/all')
@login_required
def api_all_tasks():
    tasks = Task.query.filter_by(
        user_id=current_user.id
    ).order_by(Task.due_date).all()
    return {'success': True, 'tasks': [
        {
            'id': t.id,
            'title': t.title,
            'status': t.status,
            'due_date': t.due_date.isoformat() if t.due_date else None,
            'budget': t.budget or 0,
        }
        for t in tasks
    ]}


@app.route('/meeting/create', methods=['POST'])
@login_required
def create_meeting():
    data = request.get_json(silent=True) or {}
    title = request.form.get('title') or data.get('title', '')
    time_slot = request.form.get('time_slot') or data.get('time_slot', '')
    category = request.form.get('category') or data.get('category', 'Sprint')
    if not title or not time_slot:
        return {'success': False, 'error': 'title and time_slot required'}, 400
    if category not in ('Sprint', 'Client', 'HR', 'Design'):
        category = 'Sprint'
    m = Meeting(user_id=current_user.id, title=title,
                time_slot=time_slot, category=category,
                status='Scheduled')
    db.session.add(m)
    db.session.commit()
    return {'success': True, 'meeting': {
        'id': m.id, 'title': m.title,
        'time_slot': m.time_slot, 'category': m.category,
        'status': m.status,
    }}


@app.route('/inbox')
@login_required
def inbox():
    today_d = date.today()
    tasks = Task.query.filter_by(
        user_id=current_user.id
    ).order_by(Task.due_date).all()
    meetings = Meeting.query.filter_by(
        user_id=current_user.id
    ).order_by(Meeting.time_slot).all()

    messages = []
    for t in tasks:
        if not t.due_date:
            continue
        delta = (t.due_date - today_d).days
        if delta < 0 and t.status != 'Passed':
            messages.append({'type': 'danger', 'icon': 'alert',
                             'heading': 'Overdue',
                             'body': f'"{t.title}" was due on '
                                     f'{t.due_date.strftime("%d %b")}',
                             'tid': t.id})
        elif delta == 0 and t.status not in ('Passed',):
            messages.append({'type': 'warning', 'icon': 'clock',
                             'heading': 'Due today',
                             'body': f'"{t.title}" is due today',
                             'tid': t.id})
        elif 1 <= delta <= 3 and t.status == 'Pending':
            messages.append({'type': 'info', 'icon': 'calendar',
                             'heading': f'Due in {delta} day{"s" if delta > 1
                                                             else ""}',
                             'body': f'"{t.title}" — {t.due_date.strftime(
                                 "%d %b")}',
                             'tid': t.id})
        elif t.status == 'Passed':
            messages.append({'type': 'success', 'icon': 'check',
                             'heading': 'Completed',
                             'body': f'"{t.title}" has been marked done',
                             'tid': t.id})
        else:
            messages.append({'type': 'info', 'icon': 'info',
                             'heading': 'Pending',
                             'body': f'"{t.title}" — due {t.due_date.strftime(
                                 "%d %b")}',
                             'tid': t.id})

    order = {'danger': 0, 'warning': 1, 'info': 2, 'success': 3}
    messages.sort(key=lambda x: order.get(x['type'], 4))

    return render_template('inbox.html', user=current_user,
                           messages=messages, meetings=meetings,
                           quote=get_daily_quote())


@app.route('/analytics')
@login_required
def analytics():
    tasks = Task.query.filter_by(user_id=current_user.id).all()
    meetings = Meeting.query.filter_by(user_id=current_user.id).all()

    total_tasks = len(tasks)
    completed = sum(1 for t in tasks if t.status == 'Passed')
    pending = sum(1 for t in tasks if t.status == 'Pending')
    not_passed = sum(1 for t in tasks if t.status == 'Not Passed')
    success_rate = int(completed / total_tasks * 100) if total_tasks else 0

    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    activity = [
        sum(1 for t in tasks if t.due_date == week_start + timedelta(days=i))
        for i in range(7)
    ]
    if not any(activity):
        activity[today.weekday()] = max(total_tasks, 1)

    budget_total = sum(t.budget or 0 for t in tasks)
    budget_completed = sum(
        t.budget or 0 for t in tasks if t.status == 'Passed')
    budget_pct = int(budget_completed / budget_total * 100) \
        if budget_total else 0

    total_meetings = len(meetings)
    attended = sum(1 for m in meetings if (m.status or '') == 'Attended')
    meeting_rate = int(
        attended / total_meetings * 100) if total_meetings else 0

    recent = sorted(
        [t for t in tasks if t.created_at],
        key=lambda t: t.created_at, reverse=True
    )[:6]

    return render_template('analytics.html',
                           user=current_user,
                           total_tasks=total_tasks, completed=completed,
                           pending=pending, not_passed=not_passed,
                           success_rate=success_rate, activity=activity,
                           budget_total=budget_total,
                           budget_completed=budget_completed,
                           budget_pct=budget_pct,
                           total_meetings=total_meetings, attended=attended,
                           meeting_rate=meeting_rate, recent=recent,
                           quote=get_daily_quote(), )


@app.route('/tasklist')
@login_required
def task_list():
    tasks = Task.query.filter_by(
        user_id=current_user.id
    ).order_by(Task.due_date).all()
    today = date.today()
    return render_template('tasklist.html',
                           user=current_user, tasks=tasks,
                           today=today, quote=get_daily_quote(),)


@app.route('/calendar-view')
@login_required
def calendar_view():
    today = date.today()
    year, month = today.year, today.month
    month_name = today.strftime('%B')
    cal_info = calendar.monthrange(year, month)
    first_weekday, days_in_month = cal_info[0], cal_info[1]

    month_tasks = Task.query.filter(
        Task.user_id == current_user.id,
        db.extract('year',  Task.due_date) == year,
        db.extract('month', Task.due_date) == month,
    ).all()
    task_due_days = list({t.due_date.day for t in month_tasks if t.due_date})

    return render_template('calendar_view.html',
                           user=current_user,
                           year=year, month=month, month_name=month_name,
                           first_weekday=first_weekday,
                           days_in_month=days_in_month,
                           task_due_days=task_due_days, today=today,
                           quote=get_daily_quote(),)


@app.route('/api/search')
@login_required
def api_search():
    q = request.args.get('q', '').strip()
    if len(q) < 2:
        return {'success': True, 'tasks': [], 'meetings': []}
    tasks = Task.query.filter(
        Task.user_id == current_user.id,
        Task.title.ilike(f'%{q}%')
    ).order_by(Task.due_date).limit(8).all()
    meetings = Meeting.query.filter(
        Meeting.user_id == current_user.id,
        Meeting.title.ilike(f'%{q}%')
    ).limit(4).all()
    return {
        'success': True,
        'tasks': [
            {'id': t.id, 'title': t.title, 'status': t.status,
             'due_date': t.due_date.isoformat() if t.due_date else None,
             'budget': t.budget or 0}
            for t in tasks
        ],
        'meetings': [
            {'id': m.id, 'title': m.title, 'time_slot': m.time_slot,
             'category': m.category, 'status': m.status or 'Scheduled'}
            for m in meetings
        ],
    }


@app.route('/settings/avatar', methods=['POST'])
@login_required
def update_avatar():
    if 'avatar' not in request.files:
        flash('No file selected', 'warning')
        return redirect(url_for('settings_page'))
    file = request.files['avatar']
    if file.filename == '':
        flash('No file selected', 'warning')
        return redirect(url_for('settings_page'))
    ext = file.filename.rsplit('.', 1)[-1].lower()
    if ext not in ALLOWED_AVATAR_EXTS:
        flash('Unsupported file type. Use PNG, JPG, GIF or WebP.', 'danger')
        return redirect(url_for('settings_page'))
    # Delete old avatar
    if current_user.avatar_filename:
        old = os.path.join(AVATAR_FOLDER, current_user.avatar_filename)
        if os.path.exists(old):
            os.remove(old)
    os.makedirs(AVATAR_FOLDER, exist_ok=True)
    filename = f'user_{current_user.id}_{uuid.uuid4().hex[:8]}.{ext}'
    file.save(os.path.join(AVATAR_FOLDER, filename))
    current_user.avatar_filename = filename
    db.session.commit()
    flash('Profile picture updated', 'success')
    return redirect(url_for('settings_page'))


@app.route('/toggle-theme')
def toggle_theme():
    # toggles a server-side session flag (client-side also supported)
    cur = session.get('theme', 'light')
    session['theme'] = 'dark' if cur == 'light' else 'light'
    return redirect(request.referrer or url_for('dashboard'))


if __name__ == '__main__':
    # initialize database and sample data before starting the server
    init_db()
    app.run(debug=True)
