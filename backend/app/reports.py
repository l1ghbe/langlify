"""Prints what users have reported: python -m app.reports"""

from sqlalchemy.orm import Session

from app.db.session import get_engine
from app.services.reports import list_reports


def main() -> None:
    with Session(get_engine()) as session:
        reports = list_reports(session)
        for report in reports:
            print(f"{report.created_at:%Y-%m-%d}  {report.exercise_id}  {report.comment}")
        print(f"Reports: {len(reports)}")


if __name__ == "__main__":
    main()
