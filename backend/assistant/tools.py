from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from django.utils import timezone

from tasks.models import Task
from integrations.models import Commit
from integrations.services import (
    fetch_google_events,
    fetch_wakatime_summaries,
    GoogleApiError,
    WakatimeApiError,
)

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
    elif name == "get_coding_stats":
        return get_coding_stats(user)
    elif name == "get_commits":
        return get_commits(user)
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


def get_coding_stats(user):
    if not user.wakatime_token:
        return {"error": "WakaTime is not connected"}
    try:
        summaries = fetch_wakatime_summaries(user.wakatime_token)
    except WakatimeApiError as e:
        return {"error": str(e)}

    total = 0
    for day in summaries["days"][-7:]:
        total += day["total_seconds"]

    today = timezone.localdate(timezone=ZoneInfo("Asia/Kolkata"))
    return {
        "today": str(today),
        "days": summaries["days"],
        "last_7_days_total": f"{int(total // 3600)} hrs {int(total % 3600 // 60)} mins",
    }


def get_commits(user):
    if not user.github_token:
        return {"error": "GitHub is not connected"}

    since = timezone.now() - timedelta(days=14)
    commits = Commit.objects.filter(
        repo__user=user,
        author_date__gte=since,
    ).select_related("repo").order_by("-author_date")[:30]

    result = []
    for commit in commits:
        result.append({
            "repo": commit.repo.name,
            "message": commit.message.split("\n")[0],
            "author": commit.author_name,
            "date": to_ist(commit.author_date.isoformat()),
        })

    today = timezone.localdate(timezone=ZoneInfo("Asia/Kolkata"))
    return {"today": str(today), "commits": result}


GET_MEETINGS = {
    "name": "get_meetings",
    "description": (
        "Get the user's Google Calendar meetings and events for the next 7 days, "
        "with start and end times in India time. Also returns today's date. "
        "Use when the user asks about meetings, their schedule, free time or planning a day."
    ),
}


GET_CODING_STATS = {
    "name": "get_coding_stats",
    "description": (
        "Get the user's coding time from WakaTime for each of the last 14 days. "
        "Also returns today's date and the total for the last 7 days including today. "
        "Use when the user asks how much they coded, their coding hours or their productivity."
    ),
}


GET_COMMITS = {
    "name": "get_commits",
    "description": (
        "Get up to 30 of the latest GitHub commits from the last 14 days in the user's repos, "
        "with repo, message, author and date in India time. Also returns today's date. "
        "Use when the user asks what they pushed, committed, built or worked on."
    ),
}
