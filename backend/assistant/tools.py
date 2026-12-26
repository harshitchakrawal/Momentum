from django.utils import timezone
from zoneinfo import ZoneInfo

from tasks.models import Task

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
    else:
        return {"error": "Unknown tool"}
