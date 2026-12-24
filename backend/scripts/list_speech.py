"""Prints every text that is read aloud, one JSON object in a line, for tools/record_speech.py.

Run from backend/: uv run python -m scripts.list_speech
"""

import json

from app.config import get_settings
from app.content import read_content
from app.speech import file_name, spoken_lines


def main() -> None:
    seen: set[tuple[str, str]] = set()
    # A line with a speaker comes first: its voice has to fit the person.
    lines = sorted(
        spoken_lines(read_content(get_settings().content_dir)), key=lambda line: not line.speaker
    )
    for line in lines:
        if (line.language, line.text) not in seen:
            seen.add((line.language, line.text))
            print(json.dumps({**line._asdict(), "file": file_name(line.text)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
