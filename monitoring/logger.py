import json
import os
from datetime import datetime

LOG_DIR = "logs"
LOG_FILE = os.path.join(LOG_DIR, "events.jsonl")


def log_event(event_type, description, status, error=None, details=None):
    os.makedirs(LOG_DIR, exist_ok=True)

    event = {
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "event_type": event_type,
        "description": description,
        "status": status.upper(),
        "error": error,
        "details": details or {}
    }

    with open(LOG_FILE, "a", encoding="utf-8") as file:
        file.write(json.dumps(event) + "\n")

    return event


def get_recent_logs(limit=100):
    if not os.path.exists(LOG_FILE):
        return []

    events = []

    with open(LOG_FILE, "r", encoding="utf-8") as file:
        for line in file:
            try:
                events.append(json.loads(line))
            except json.JSONDecodeError:
                continue

    return events[-limit:][::-1]


if __name__ == "__main__":
    log_event(
        "SYSTEM",
        "Monitoring system started",
        "SUCCESS"
    )

    print("Test event written successfully.")
    print(get_recent_logs())
