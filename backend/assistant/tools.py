from datetime import datetime
from zoneinfo import ZoneInfo

from django.utils import timezone

from tasks.models import Task
from integrations.services import fetch_google_events, GoogleApiError

def get_tasks(user, status="open"):

    today = timezone.localdate(timezone=ZoneInfo("Asia/Kolkata"))

    if status == "done":
        tasks = Task.objects.filter(user=user, done=True)
    elif status == "overdue":
        tasks = Task.objects.filter(user=user, due__lt=today, done=False)
    elif status == "today":
        tasks = Task.objects.filter(user=user, due=today, done=False)
    else:
        tasks = Task.objects.filter(user=user, done=False)

    result = []
    for task in tasks:
        result.append({
            "title": task.title,
            "priority": task.priority,
            "done": task.done,
            "due": str(task.due),
        })
    return result


GET_TASKS = {
    "name": "get_tasks",
    "description": (
        "Get the user's to-do tasks with title, priority and due date. "
        "Use when the user asks about their tasks, todos, deadlines or what to work on."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "status": {
                "type": "string",
                "enum": ["open", "today", "overdue", "done"],
                "description": (
                    "open = all tasks not done yet, "
                    "today = not done and due today, "
                    "overdue = not done and past the due date, "
                    "done = completed tasks."
                ),
            },
        },
    },
}

def run_tool(name, args, user):
    if name == "get_tasks":
        return get_tasks(user, status=args.get("status", "open"))
    elif name == "get_meetings":
        return get_meetings(user)
    else:
        return {"error": "Unknown tool"}


def to_ist(value):
    time = datetime.fromisoformat(value).astimezone(ZoneInfo("Asia/Kolkata"))
    return time.strftime("%Y-%m-%d %H:%M")


def get_meetings(user):
    if user.google_refresh_token is None:
        return {"error": "Google Calendar is not connected"}
    try:
        events = fetch_google_events(user)
    except GoogleApiError as e:
        return {"error": str(e)}

    for event in events:
        if not event["all_day"]:
            event["start"] = to_ist(event["start"])
            event["end"] = to_ist(event["end"])

    today = timezone.localdate(timezone=ZoneInfo("Asia/Kolkata"))
    return {"today": str(today), "events": events}


GET_MEETINGS = {
    "name": "get_meetings",
    "description": (
        "Get the user's Google Calendar meetings and events for the next 7 days, "
        "with start and end times in India time. Also returns today's date. "
        "Use when the user asks about meetings, their schedule, free time or planning a day."
    ),
}
