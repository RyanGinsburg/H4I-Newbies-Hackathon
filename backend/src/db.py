import sqlite3

# Columns returned by the SELECT queries below, in order. Rows are turned
# into dictionaries by position, so these lists must match the queries.
REFLECTION_COLUMNS = [
    "id",
    "submitted_at",
    "school",
    "school_state",
    "event_date",
    "activity",
    "activity_other",
    "rating",
    "duration",
    "first_activity",
    "prepared",
    "went_well",
    "again",
    "learned",
    "anything_else",
]

REPORT_COLUMNS = [
    "id",
    "submitted_at",
    "school",
    "school_state",
    "event_date",
    "activity",
    "activity_other",
    "partner",
    "volunteers",
    "other_totals",
    "rating",
    "went_well",
    "again",
]


def row_to_dict(row, columns):
    """
    Turns a row from a SELECT query into a dictionary keyed by column name.
    """
    return {columns[i]: row[i] for i in range(len(columns))}


class DatabaseDriver(object):
    """
    Database driver for the Sightshare feedback app.
    Handles reading and writing data with the SQLite database.
    """

    def __init__(self):
        """
        Secures a connection with the database, turns on foreign keys,
        and creates the member_reflection, chapter_report and report_photo tables.
        """
        self.conn = sqlite3.connect("feedback.db", check_same_thread=False)
        self.conn.execute("PRAGMA foreign_keys = 1")
        self.create_reflection_table()
        self.create_report_table()
        self.create_photo_table()

    # -- MEMBER REFLECTIONS ---------------------------------------------------

    def create_reflection_table(self):
        """
        Using SQL, creates the member_reflection table (one row per anonymous
        member survey).
        """
        try:
            self.conn.execute(
                """
                CREATE TABLE IF NOT EXISTS member_reflection (
                    ID INTEGER PRIMARY KEY AUTOINCREMENT,
                    SUBMITTED_AT TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    SCHOOL TEXT NOT NULL,
                    SCHOOL_STATE TEXT,
                    EVENT_DATE TEXT NOT NULL,
                    ACTIVITY TEXT NOT NULL,
                    ACTIVITY_OTHER TEXT,
                    RATING INTEGER NOT NULL CHECK (RATING BETWEEN 1 AND 5),
                    DURATION TEXT NOT NULL,
                    FIRST_ACTIVITY TEXT NOT NULL,
                    PREPARED TEXT NOT NULL,
                    WENT_WELL TEXT NOT NULL,
                    AGAIN TEXT NOT NULL,
                    LEARNED TEXT,
                    ANYTHING_ELSE TEXT
                );
                """
            )
        except Exception as e:
            print(e)

    def get_all_reflections(self):
        """
        Using SQL, gets all member reflections, newest first.
        """
        cursor = self.conn.execute(
            """
            SELECT ID, SUBMITTED_AT, SCHOOL, SCHOOL_STATE, EVENT_DATE, ACTIVITY,
                   ACTIVITY_OTHER, RATING, DURATION, FIRST_ACTIVITY, PREPARED,
                   WENT_WELL, AGAIN, LEARNED, ANYTHING_ELSE
            FROM member_reflection
            ORDER BY ID DESC;
            """
        )
        return [row_to_dict(row, REFLECTION_COLUMNS) for row in cursor]

    def insert_reflection_table(
        self,
        school,
        school_state,
        event_date,
        activity,
        activity_other,
        rating,
        duration,
        first_activity,
        prepared,
        went_well,
        again,
        learned,
        anything_else,
    ):
        """
        Using SQL, inserts a member reflection and returns its new id.
        """
        cursor = self.conn.cursor()
        cursor.execute(
            """
            INSERT INTO member_reflection (
                SCHOOL, SCHOOL_STATE, EVENT_DATE, ACTIVITY, ACTIVITY_OTHER, RATING,
                DURATION, FIRST_ACTIVITY, PREPARED, WENT_WELL, AGAIN, LEARNED,
                ANYTHING_ELSE
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """,
            (
                school,
                school_state,
                event_date,
                activity,
                activity_other,
                rating,
                duration,
                first_activity,
                prepared,
                went_well,
                again,
                learned,
                anything_else,
            ),
        )
        self.conn.commit()
        return cursor.lastrowid

    def get_reflection_by_id(self, id):
        """
        Using SQL, gets a member reflection by its id, or None if it doesn't exist.
        """
        cursor = self.conn.execute(
            """
            SELECT ID, SUBMITTED_AT, SCHOOL, SCHOOL_STATE, EVENT_DATE, ACTIVITY,
                   ACTIVITY_OTHER, RATING, DURATION, FIRST_ACTIVITY, PREPARED,
                   WENT_WELL, AGAIN, LEARNED, ANYTHING_ELSE
            FROM member_reflection
            WHERE ID = ?;
            """,
            (id,),
        )
        for row in cursor:
            return row_to_dict(row, REFLECTION_COLUMNS)
        return None

    # -- CHAPTER REPORTS ------------------------------------------------------

    def create_report_table(self):
        """
        Using SQL, creates the chapter_report table (one row per event reported
        by a chapter leader).
        """
        try:
            self.conn.execute(
                """
                CREATE TABLE IF NOT EXISTS chapter_report (
                    ID INTEGER PRIMARY KEY AUTOINCREMENT,
                    SUBMITTED_AT TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    SCHOOL TEXT NOT NULL,
                    SCHOOL_STATE TEXT,
                    EVENT_DATE TEXT NOT NULL,
                    ACTIVITY TEXT NOT NULL,
                    ACTIVITY_OTHER TEXT,
                    PARTNER TEXT,
                    VOLUNTEERS INTEGER NOT NULL CHECK (VOLUNTEERS >= 0),
                    OTHER_TOTALS TEXT,
                    RATING INTEGER NOT NULL CHECK (RATING BETWEEN 1 AND 5),
                    WENT_WELL TEXT NOT NULL,
                    AGAIN TEXT NOT NULL
                );
                """
            )
        except Exception as e:
            print(e)

    def get_all_reports(self):
        """
        Using SQL, gets all chapter reports, newest first.
        """
        cursor = self.conn.execute(
            """
            SELECT ID, SUBMITTED_AT, SCHOOL, SCHOOL_STATE, EVENT_DATE, ACTIVITY,
                   ACTIVITY_OTHER, PARTNER, VOLUNTEERS, OTHER_TOTALS, RATING,
                   WENT_WELL, AGAIN
            FROM chapter_report
            ORDER BY ID DESC;
            """
        )
        return [row_to_dict(row, REPORT_COLUMNS) for row in cursor]

    def insert_report_table(
        self,
        school,
        school_state,
        event_date,
        activity,
        activity_other,
        partner,
        volunteers,
        other_totals,
        rating,
        went_well,
        again,
    ):
        """
        Using SQL, inserts a chapter report and returns its new id.
        """
        cursor = self.conn.cursor()
        cursor.execute(
            """
            INSERT INTO chapter_report (
                SCHOOL, SCHOOL_STATE, EVENT_DATE, ACTIVITY, ACTIVITY_OTHER, PARTNER,
                VOLUNTEERS, OTHER_TOTALS, RATING, WENT_WELL, AGAIN
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """,
            (
                school,
                school_state,
                event_date,
                activity,
                activity_other,
                partner,
                volunteers,
                other_totals,
                rating,
                went_well,
                again,
            ),
        )
        self.conn.commit()
        return cursor.lastrowid

    def get_report_by_id(self, id):
        """
        Using SQL, gets a chapter report by its id, or None if it doesn't exist.
        """
        cursor = self.conn.execute(
            """
            SELECT ID, SUBMITTED_AT, SCHOOL, SCHOOL_STATE, EVENT_DATE, ACTIVITY,
                   ACTIVITY_OTHER, PARTNER, VOLUNTEERS, OTHER_TOTALS, RATING,
                   WENT_WELL, AGAIN
            FROM chapter_report
            WHERE ID = ?;
            """,
            (id,),
        )
        for row in cursor:
            return row_to_dict(row, REPORT_COLUMNS)
        return None

    # -- REPORT PHOTOS (one report has many photos) --------------------------

    def create_photo_table(self):
        """
        Using SQL, creates the report_photo table. REPORT_ID is a foreign key
        pointing at the chapter_report the photo belongs to.
        """
        try:
            self.conn.execute(
                """
                CREATE TABLE IF NOT EXISTS report_photo (
                    ID INTEGER PRIMARY KEY AUTOINCREMENT,
                    REPORT_ID INTEGER NOT NULL,
                    FILE_PATH TEXT NOT NULL,
                    FOREIGN KEY(REPORT_ID) REFERENCES chapter_report(ID) ON DELETE CASCADE
                );
                """
            )
        except Exception as e:
            print(e)

    def insert_photo(self, report_id, file_path):
        """
        Using SQL, adds a photo to a chapter report and returns the photo's id.
        """
        cursor = self.conn.cursor()
        cursor.execute(
            "INSERT INTO report_photo (REPORT_ID, FILE_PATH) VALUES (?, ?);",
            (report_id, file_path),
        )
        self.conn.commit()
        return cursor.lastrowid

    def get_photos_of_report(self, report_id):
        """
        Using SQL, gets all photos that belong to a chapter report.
        """
        cursor = self.conn.execute(
            "SELECT ID, FILE_PATH FROM report_photo WHERE REPORT_ID = ?;",
            (report_id,),
        )
        return [{"id": row[0], "file_path": row[1]} for row in cursor]

    def get_all_photos(self):
        """
        Using SQL, gets every photo grouped by the report it belongs to, as a
        dictionary of report id -> list of photos. Lets the report list include
        photos without one query per report.
        """
        cursor = self.conn.execute(
            "SELECT ID, REPORT_ID, FILE_PATH FROM report_photo ORDER BY ID;"
        )
        photos = {}
        for row in cursor:
            photos.setdefault(row[1], []).append({"id": row[0], "file_path": row[2]})
        return photos
