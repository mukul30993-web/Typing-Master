from flask import Flask, render_template, request, redirect, url_for, session, flash
from datetime import datetime, timedelta, timezone
import mysql.connector
from mysql.connector import Error
from werkzeug.security import generate_password_hash, check_password_hash
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
import hashlib
import os
import re
import secrets

def _load_env_file():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    for candidate in (os.path.join(base_dir, ".env"), os.path.join(base_dir, "..", ".env")):
        if os.path.isfile(candidate):
            with open(candidate, "r", encoding="utf-8") as env_file:
                for raw_line in env_file:
                    line = raw_line.strip()
                    if not line or line.startswith("#") or "=" not in line:
                        continue
                    key, val = line.split("=", 1)
                    os.environ.setdefault(key.strip(), val.strip().strip('"').strip("'"))


_load_env_file()

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY") or secrets.token_hex(32)

app.config["SESSION_COOKIE_SECURE"] = False
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(days=7)

DB_CONFIG = {
    "host": os.environ.get("DB_HOST", "localhost"),
    "user": os.environ.get("DB_USER", "root"),
    "password": os.environ.get("DB_PASSWORD", ""),
    "database": os.environ.get("DB_NAME", "typing_test")
}


def get_db_connection():
    try:
        return mysql.connector.connect(**DB_CONFIG)
    except Error as err:
        print(f"Database Connection Error: {err}")
        return None


def verify_password(stored_password, candidate_password):
    """Verify both Werkzeug-hashed passwords and legacy plaintext passwords."""
    if not stored_password:
        return False, False
    if stored_password.startswith(("scrypt:", "pbkdf2:")):
        return check_password_hash(stored_password, candidate_password), False
    is_match = stored_password == candidate_password
    return is_match, is_match


def get_reset_serializer():
    return URLSafeTimedSerializer(app.secret_key, salt="typing-master-password-reset")


def password_fingerprint(stored_password):
    """Return a short hash prefix that changes whenever the stored password changes."""
    return hashlib.sha256((stored_password or "").encode("utf-8")).hexdigest()[:16]


WEEKLY_RESET_DAYS = 7


def ensure_weekly_leaderboard_reset(cursor, conn):
    """Ensure leaderboard resets automatically every 7 days and return cycle countdown info."""
    now = datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS leaderboard_meta (
            id INT PRIMARY KEY,
            last_reset_at DATETIME NOT NULL
        )
    """)

    cursor.execute("SELECT last_reset_at FROM leaderboard_meta WHERE id = 1")
    row = cursor.fetchone()

    if not row:
        last_reset = now
        cursor.execute(
            "INSERT INTO leaderboard_meta (id, last_reset_at) VALUES (1, %s)",
            (last_reset,)
        )
        conn.commit()
    else:
        last_reset = row[0]
        if now >= last_reset + timedelta(days=WEEKLY_RESET_DAYS):
            cursor.execute("""
                UPDATE leaderboard
                SET best_wpm = 0, avg_accuracy = 0, tests_completed = 0
            """)
            last_reset = now
            cursor.execute(
                "UPDATE leaderboard_meta SET last_reset_at = %s WHERE id = 1",
                (last_reset,)
            )
            conn.commit()

    next_reset = last_reset + timedelta(days=WEEKLY_RESET_DAYS)
    remaining = max(timedelta(0), next_reset - now)
    total_secs = int(remaining.total_seconds())
    days_left = total_secs // 86400
    hours_left = (total_secs % 86400) // 3600
    minutes_left = (total_secs % 3600) // 60

    return {
        "next_reset_iso": next_reset.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "days_left": days_left,
        "hours_left": hours_left,
        "minutes_left": minutes_left,
    }


@app.route("/")
def home():
    conn = get_db_connection()

    if conn is None:
        return render_template("index.html", data=[], goals=[], db_offline=True)

    cursor = None

    try:
        cursor = conn.cursor()
        ensure_weekly_leaderboard_reset(cursor, conn)

        cursor.execute("""
            SELECT
                users.username,
                leaderboard.best_wpm,
                leaderboard.avg_accuracy,
                leaderboard.tests_completed
            FROM leaderboard
            JOIN users ON users.id = leaderboard.user_id
            WHERE leaderboard.tests_completed > 0
            ORDER BY leaderboard.best_wpm DESC
            LIMIT 10
        """)
        data = cursor.fetchall()
        return render_template("index.html", data=data, goals=[], db_offline=False)

    except Error as err:
        print(f"Home Error: {err}")
        flash("Could not load leaderboard standings.", "error")
        return render_template("index.html", data=[], goals=[], db_offline=False)

    finally:
        if cursor:
            cursor.close()
        conn.close()


@app.route("/games")
def games():
    return render_template("games.html")


@app.route("/login", methods=["GET", "POST"])
def login():
    if session.get("user_id"):
        return redirect(url_for("home"))

    if request.method == "POST":
        identifier = request.form.get("username", "").strip()
        password = request.form.get("password", "")
        remember = bool(request.form.get("remember"))

        if not identifier or not password:
            flash("Please enter your username and password.", "error")
            return render_template("login.html")

        conn = get_db_connection()
        if conn is None:
            flash("Database connection failed. Please ensure MySQL is running.", "error")
            return render_template("login.html")

        cursor = None
        try:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT id, username, password FROM users WHERE username = %s OR email = %s LIMIT 1",
                (identifier, identifier.lower())
            )
            user = cursor.fetchone()

            if not user:
                flash("Invalid username or password.", "error")
                return render_template("login.html")

            is_valid, needs_upgrade = verify_password(user[2], password)
            if not is_valid:
                flash("Invalid username or password.", "error")
                return render_template("login.html")

            # Transparently upgrade legacy plaintext password to secure hash
            if needs_upgrade:
                try:
                    cursor.execute(
                        "UPDATE users SET password = %s WHERE id = %s",
                        (generate_password_hash(password), user[0])
                    )
                    conn.commit()
                except Error:
                    conn.rollback()

            session["user_id"] = user[0]
            session["username"] = user[1]
            session.permanent = remember

            flash(f"Welcome back, {user[1]}!", "success")
            return redirect(url_for("home"))

        except Error as err:
            print(f"Login Error: {err}")
            flash("An error occurred during sign in.", "error")
            return render_template("login.html")

        finally:
            if cursor:
                cursor.close()
            conn.close()

    return render_template("login.html")


@app.route("/register", methods=["GET", "POST"])
def register():
    if session.get("user_id"):
        return redirect(url_for("home"))

    if request.method == "POST":
        username = request.form.get("username", "").strip()
        password = request.form.get("password", "")

        if not username or not password:
            flash("Username and password are required.", "error")
            return render_template("register.html")

        if len(username) < 3 or len(username) > 20:
            flash("Username must be between 3 and 20 characters.", "error")
            return render_template("register.html")

        if len(password) < 6:
            flash("Password must be at least 6 characters.", "error")
            return render_template("register.html")

        conn = get_db_connection()
        if conn is None:
            flash("Database connection failed. Please ensure MySQL is running.", "error")
            return render_template("register.html")

        cursor = None
        try:
            cursor = conn.cursor()

            cursor.execute("SELECT id FROM users WHERE username = %s", (username,))
            if cursor.fetchone():
                flash("Username already exists.", "error")
                return render_template("register.html")

            # Generate a unique internal email value so existing MySQL UNIQUE/NOT NULL schemas never block registration
            internal_email = f"{username.lower()}@users.typingmaster"
            cursor.execute("SELECT id FROM users WHERE email = %s", (internal_email,))
            if cursor.fetchone():
                internal_email = f"{username.lower()}.{secrets.token_hex(3)}@users.typingmaster"

            hashed_password = generate_password_hash(password)
            cursor.execute(
                "INSERT INTO users (username, email, password) VALUES (%s, %s, %s)",
                (username, internal_email, hashed_password)
            )
            conn.commit()

            user_id = cursor.lastrowid
            cursor.execute("""
                INSERT INTO leaderboard
                    (user_id, best_wpm, avg_accuracy, tests_completed)
                VALUES (%s, 0, 0, 0)
            """, (user_id,))
            conn.commit()

            session["user_id"] = user_id
            session["username"] = username
            session.permanent = True

            flash(f"Account created! Welcome to TypingMaster, {username}.", "success")
            return redirect(url_for("home"))

        except Error as err:
            conn.rollback()
            print(f"Registration Error: {err}")
            flash("An error occurred during registration.", "error")
            return render_template("register.html")

        finally:
            if cursor:
                cursor.close()
            conn.close()

    return render_template("register.html")


@app.route("/auth/email", methods=["GET", "POST"])
def email_continue():
    if session.get("user_id"):
        return redirect(url_for("home"))

    if request.method == "GET":
        accounts = []
        conn = get_db_connection()
        if conn is not None:
            cursor = None
            try:
                cursor = conn.cursor()
                cursor.execute("""
                    SELECT id, username, email
                    FROM users
                    WHERE email IS NOT NULL
                      AND email != ''
                      AND email NOT LIKE '%@users.typingmaster'
                    ORDER BY id DESC
                    LIMIT 8
                """)
                accounts = cursor.fetchall()
            except Error as err:
                print(f"Email Accounts Error: {err}")
            finally:
                if cursor:
                    cursor.close()
                conn.close()
        return render_template("email_connect.html", accounts=accounts)

    account_id = request.form.get("account_id", "").strip()
    email = request.form.get("email", "").strip().lower()

    conn = get_db_connection()
    if conn is None:
        flash("Database connection failed. Please ensure MySQL is running.", "error")
        return redirect(url_for("email_continue"))

    cursor = None
    try:
        cursor = conn.cursor()

        # 1-click sign-in from the account chooser
        if account_id:
            cursor.execute(
                "SELECT id, username, email FROM users WHERE id = %s LIMIT 1",
                (account_id,)
            )
            chosen = cursor.fetchone()
            if chosen:
                session["user_id"] = chosen[0]
                session["username"] = chosen[1]
                session.permanent = True
                flash(f"Signed in as {chosen[1]}.", "success")
                return redirect(url_for("home"))
            flash("Selected account was not found.", "error")
            return redirect(url_for("email_continue"))

        if not email or "@" not in email or "." not in email.split("@")[-1]:
            flash("Please select an account or enter a valid email.", "error")
            return redirect(url_for("email_continue"))

        cursor.execute(
            "SELECT id, username FROM users WHERE email = %s LIMIT 1",
            (email,)
        )
        existing = cursor.fetchone()

        if existing:
            session["user_id"] = existing[0]
            session["username"] = existing[1]
            session.permanent = True
            flash(f"Signed in with {email}. Welcome back, {existing[1]}!", "success")
            return redirect(url_for("home"))

        # Create a new account automatically from the email handle
        raw_base = re.sub(r"[^a-zA-Z0-9_]", "", email.split("@")[0]) or "player"
        base = raw_base[:15]
        if len(base) < 3:
            base = (base + "player")[:6]

        candidate = base
        cursor.execute("SELECT id FROM users WHERE username = %s", (candidate,))
        while cursor.fetchone():
            candidate = f"{base[:14]}_{secrets.token_hex(2)}"
            cursor.execute("SELECT id FROM users WHERE username = %s", (candidate,))

        generated_pw = generate_password_hash(secrets.token_urlsafe(24))
        cursor.execute(
            "INSERT INTO users (username, email, password) VALUES (%s, %s, %s)",
            (candidate, email, generated_pw)
        )
        conn.commit()

        user_id = cursor.lastrowid
        cursor.execute("""
            INSERT INTO leaderboard
                (user_id, best_wpm, avg_accuracy, tests_completed)
            VALUES (%s, 0, 0, 0)
        """, (user_id,))
        conn.commit()

        session["user_id"] = user_id
        session["username"] = candidate
        session.permanent = True

        flash(f"Connected with {email}! Signed in as {candidate}.", "success")
        return redirect(url_for("home"))

    except Error as err:
        conn.rollback()
        print(f"Email Continue Error: {err}")
        flash("Could not connect right now.", "error")
        return redirect(url_for("email_continue"))

    finally:
        if cursor:
            cursor.close()
        conn.close()


@app.route("/forgot-password", methods=["GET", "POST"])
def forgot_password():
    reset_link = None

    if request.method == "POST":
        identifier = request.form.get("identifier", "").strip()

        if not identifier:
            flash("Please enter your username.", "error")
            return render_template("forgot_password.html", reset_link=None)

        conn = get_db_connection()
        if conn is None:
            flash("Database connection failed. Please ensure MySQL is running.", "error")
            return render_template("forgot_password.html", reset_link=None)

        cursor = None
        try:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT id, username, password FROM users WHERE email = %s OR username = %s LIMIT 1",
                (identifier.lower(), identifier)
            )
            user = cursor.fetchone()

            if user:
                serializer = get_reset_serializer()
                token = serializer.dumps({
                    "uid": user[0],
                    "fp": password_fingerprint(user[2])
                })
                reset_link = url_for("reset_password", token=token)
                flash("Password reset link generated below (valid for 30 minutes).", "success")
            else:
                flash("If an account matches that username, a reset link has been prepared.", "info")

            return render_template("forgot_password.html", reset_link=reset_link)

        except Error as err:
            print(f"Forgot Password Error: {err}")
            flash("Could not process password reset request.", "error")
            return render_template("forgot_password.html", reset_link=None)

        finally:
            if cursor:
                cursor.close()
            conn.close()

    return render_template("forgot_password.html", reset_link=None)


@app.route("/reset-password/<token>", methods=["GET", "POST"])
def reset_password(token):
    serializer = get_reset_serializer()
    try:
        payload = serializer.loads(token, max_age=1800)
    except SignatureExpired:
        flash("This password reset link has expired. Please request a new one.", "error")
        return redirect(url_for("forgot_password"))
    except BadSignature:
        flash("Invalid password reset link.", "error")
        return redirect(url_for("forgot_password"))

    user_id = payload.get("uid")
    token_fp = payload.get("fp")

    conn = get_db_connection()
    if conn is None:
        flash("Database connection failed. Please ensure MySQL is running.", "error")
        return redirect(url_for("login"))

    cursor = None
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT id, username, password FROM users WHERE id = %s", (user_id,))
        user = cursor.fetchone()

        if not user or password_fingerprint(user[2]) != token_fp:
            flash("This password reset link is no longer valid.", "error")
            return redirect(url_for("forgot_password"))

        if request.method == "POST":
            new_password = request.form.get("new_password", "")
            confirm_password = request.form.get("confirm_password", "")

            if len(new_password) < 6:
                flash("New password must be at least 6 characters.", "error")
                return render_template("reset_password.html", token=token, username=user[1])

            if new_password != confirm_password:
                flash("Passwords do not match.", "error")
                return render_template("reset_password.html", token=token, username=user[1])

            cursor.execute(
                "UPDATE users SET password = %s WHERE id = %s",
                (generate_password_hash(new_password), user[0])
            )
            conn.commit()

            flash("Your password has been updated. You can now sign in.", "success")
            return redirect(url_for("login"))

        return render_template("reset_password.html", token=token, username=user[1])

    except Error as err:
        conn.rollback()
        print(f"Reset Password Error: {err}")
        flash("An error occurred while resetting your password.", "error")
        return redirect(url_for("forgot_password"))

    finally:
        if cursor:
            cursor.close()
        conn.close()


@app.route("/profile")
def profile():
    user_id = session.get("user_id")

    if not user_id:
        flash("Please sign in to view your profile.", "error")
        return redirect(url_for("login"))

    conn = get_db_connection()
    if conn is None:
        flash("Database connection failed.", "error")
        return redirect(url_for("home"))

    cursor = None
    try:
        cursor = conn.cursor()

        cursor.execute("""
            SELECT
                users.username,
                COALESCE(leaderboard.best_wpm, 0),
                COALESCE(leaderboard.avg_accuracy, 0)
            FROM users
            LEFT JOIN leaderboard ON users.id = leaderboard.user_id
            WHERE users.id = %s
        """, (user_id,))

        user = cursor.fetchone()

        if not user:
            session.clear()
            flash("User account was not found. Please sign in again.", "error")
            return redirect(url_for("login"))

        cursor.execute(
            "SELECT COUNT(*) FROM typing_history WHERE user_id = %s",
            (user_id,)
        )
        tests_completed = cursor.fetchone()[0]

        return render_template(
            "profile.html",
            username=user[0],
            best_wpm=user[1],
            avg_accuracy=round(float(user[2]), 1),
            tests_completed=tests_completed
        )

    except Error as err:
        print(f"Profile Error: {err}")
        flash("Could not load your profile.", "error")
        return redirect(url_for("home"))

    finally:
        if cursor:
            cursor.close()
        conn.close()


@app.route("/profile/password", methods=["POST"])
def update_password():
    user_id = session.get("user_id")
    if not user_id:
        flash("Please sign in to update your password.", "error")
        return redirect(url_for("login"))

    new_password = request.form.get("new_password", "")
    confirm_password = request.form.get("confirm_password", "")

    if not new_password or not confirm_password:
        flash("Please complete both password fields.", "error")
        return redirect(url_for("profile"))

    if len(new_password) < 6:
        flash("New password must be at least 6 characters.", "error")
        return redirect(url_for("profile"))

    if new_password != confirm_password:
        flash("New password and confirmation do not match.", "error")
        return redirect(url_for("profile"))

    conn = get_db_connection()
    if conn is None:
        flash("Database connection failed.", "error")
        return redirect(url_for("profile"))

    cursor = None
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM users WHERE id = %s", (user_id,))
        if not cursor.fetchone():
            session.clear()
            flash("Session expired. Please sign in again.", "error")
            return redirect(url_for("login"))

        cursor.execute(
            "UPDATE users SET password = %s WHERE id = %s",
            (generate_password_hash(new_password), user_id)
        )
        conn.commit()

        flash("Password updated successfully.", "success")
        return redirect(url_for("profile"))

    except Error as err:
        conn.rollback()
        print(f"Update Password Error: {err}")
        flash("Could not update password.", "error")
        return redirect(url_for("profile"))

    finally:
        if cursor:
            cursor.close()
        conn.close()


@app.route("/save_score", methods=["POST"])
def save_score():
    user_id = session.get("user_id")

    if not user_id:
        return "Please log in before saving a result.", 401

    try:
        wpm = int(request.form.get("wpm", 0))
        accuracy = int(request.form.get("accuracy", 100))
        mistakes = int(request.form.get("mistakes", 0))
    except ValueError:
        return "Invalid score data.", 400

    conn = get_db_connection()
    if conn is None:
        return "Database connection failed.", 500

    cursor = None
    try:
        cursor = conn.cursor()
        ensure_weekly_leaderboard_reset(cursor, conn)

        try:
            cursor.execute("""
                INSERT INTO typing_history (user_id, wpm, accuracy, mistakes)
                VALUES (%s, %s, %s, %s)
            """, (user_id, wpm, accuracy, mistakes))
        except Error as hist_err:
            if getattr(hist_err, "errno", None) == 1054:
                cursor.execute("""
                    INSERT INTO typing_history (user_id, wpm, accuracy)
                    VALUES (%s, %s, %s)
                """, (user_id, wpm, accuracy))
            else:
                raise

        cursor.execute("""
            SELECT
                COALESCE(best_wpm, 0),
                COALESCE(avg_accuracy, 0),
                COALESCE(tests_completed, 0)
            FROM leaderboard
            WHERE user_id = %s
            LIMIT 1
        """, (user_id,))
        lb_row = cursor.fetchone()

        if lb_row:
            prev_best = int(lb_row[0])
            prev_avg = float(lb_row[1])
            prev_tests = int(lb_row[2])
            new_tests = prev_tests + 1
            new_best = max(prev_best, wpm)
            new_avg = round(((prev_avg * prev_tests) + accuracy) / new_tests, 2)

            cursor.execute("""
                UPDATE leaderboard
                SET best_wpm = %s, avg_accuracy = %s, tests_completed = %s
                WHERE user_id = %s
            """, (new_best, new_avg, new_tests, user_id))
        else:
            cursor.execute("""
                INSERT INTO leaderboard (user_id, best_wpm, avg_accuracy, tests_completed)
                VALUES (%s, %s, %s, 1)
            """, (user_id, wpm, round(float(accuracy), 2)))

        conn.commit()
        return "Score saved successfully.", 200

    except Error as err:
        conn.rollback()
        print(f"Save Score Error: {err}")
        return "Could not save score.", 500

    finally:
        if cursor:
            cursor.close()
        conn.close()


@app.route("/leaderboard")
def leaderboard():
    conn = get_db_connection()

    if conn is None:
        flash("Database connection failed.", "error")
        return render_template("leaderboard.html", data=[], reset_info=None)

    cursor = None
    try:
        cursor = conn.cursor()
        reset_info = ensure_weekly_leaderboard_reset(cursor, conn)

        cursor.execute("""
            SELECT
                users.username,
                leaderboard.best_wpm,
                leaderboard.avg_accuracy,
                leaderboard.tests_completed
            FROM leaderboard
            JOIN users ON users.id = leaderboard.user_id
            WHERE leaderboard.tests_completed > 0
            ORDER BY leaderboard.best_wpm DESC
            LIMIT 100
        """)
        data = cursor.fetchall()

        return render_template("leaderboard.html", data=data, reset_info=reset_info)

    except Error as err:
        print(f"Leaderboard Error: {err}")
        flash("An error occurred.", "error")
        return render_template("leaderboard.html", data=[], reset_info=None)

    finally:
        if cursor:
            cursor.close()
        conn.close()


@app.route("/logout")
def logout():
    session.clear()
    flash("You have been signed out.", "info")
    return redirect(url_for("login"))


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
