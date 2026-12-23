import logging
from datetime import timedelta

import requests
from django.conf import settings
from django.utils import timezone

from accounts.services import redis_client
from .models import Repo, Commit

logger = logging.getLogger(__name__)

EXTERNAL_TIMEOUT = 10

GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_REDIRECT_URI = "http://localhost:8000/api/calendar/callback/"
GOOGLE_EVENTS_URL = "https://www.googleapis.com/calendar/v3/calendars/primary/events"
GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke"


class WakatimeOAuthError(Exception):
    pass
class GithubApiError(Exception):
    pass
class WakatimeApiError(Exception):
    pass
class GoogleOAuthError(Exception):
    pass
class GoogleApiError(Exception):
    pass


def fetch_github_repos(github_token):
    try:
        response = requests.get(
            'https://api.github.com/user/repos',
            headers={"Authorization": f"Bearer {github_token}"},
            timeout=EXTERNAL_TIMEOUT,
        )
        response.raise_for_status()
        return response.json()
    # Parent class, so this also covers Timeout and ConnectionError.
    except requests.exceptions.RequestException as e:
        logger.warning("GitHub repo fetch failed: %s", e)
        raise GithubApiError("Could not reach GitHub. Try reconnecting your account.")


def fetch_github_commits(github_token, repo_limit=5, commit_limit=15):
    repos = fetch_github_repos(github_token)
    top_repos = repos[:repo_limit]
    all_commits = []

    for repo in top_repos:
        try:
            commit_response = requests.get(
                f'https://api.github.com/repos/{repo["full_name"]}/commits',
                headers={"Authorization": f"Bearer {github_token}"},
                timeout=EXTERNAL_TIMEOUT,
            )
            commit_response.raise_for_status()
            all_commits.extend(commit_response.json())
        except requests.exceptions.RequestException as e:
            logger.warning("Skipped commits for %s: %s", repo["full_name"], e)
            continue

    sorted_commits = sorted(
        all_commits,
        key=lambda c: c['commit']['author']['date'],
        reverse=True,
    )

    return sorted_commits[:commit_limit]


def _fetch_wakatime_access_token(code):
    try:
        token_response = requests.post(
            "https://wakatime.com/oauth/token",
            headers={"Accept": "application/json"},
            data={
                "client_id": settings.WAKATIME_CLIENT_ID,
                "client_secret": settings.WAKATIME_CLIENT_SECRET,
                "redirect_uri": "http://localhost:8000/api/wakatime/callback/",
                "grant_type": "authorization_code",
                "code": code,
            },
            timeout=EXTERNAL_TIMEOUT,
        )
        token_response.raise_for_status()
    except requests.exceptions.RequestException as e:
        logger.warning("WakaTime token exchange failed: %s", e)
        raise WakatimeOAuthError("Could not reach WakaTime. Try again.")

    access_token = token_response.json().get("access_token")
    if not access_token:
        raise WakatimeOAuthError("Could not obtain wakatime token")
    return access_token


def wakatime_oauth_authenticate(code):
    return _fetch_wakatime_access_token(code)


def google_oauth_authenticate(code):
    if not code:
        raise GoogleOAuthError("Google did not return an authorization code.")

    try:
        response = requests.post(
            GOOGLE_TOKEN_URL,
            data={
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "redirect_uri": GOOGLE_REDIRECT_URI,
                "grant_type": "authorization_code",
                "code": code,
            },
            timeout=EXTERNAL_TIMEOUT,
        )
        response.raise_for_status()
        refresh_token = response.json().get("refresh_token")
    except requests.exceptions.RequestException as e:
        logger.warning("Google token exchange failed: %s", e)
        raise GoogleOAuthError("Could not reach Google. Try again.")

    if not refresh_token:
        raise GoogleOAuthError("Google did not return a refresh token.")
    return refresh_token


def _google_access_token_key(user_id):
    return f"google_access_token:{user_id}"


def clear_google_access_token(user):
    redis_client.delete(_google_access_token_key(user.id))


def get_google_access_token(user):
    cache_key = _google_access_token_key(user.id)
    cached_token = redis_client.get(cache_key)
    if cached_token:
        return cached_token.decode()

    try:
        response = requests.post(
            GOOGLE_TOKEN_URL,
            data={
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "refresh_token": user.google_refresh_token,
                "grant_type": "refresh_token",
            },
            timeout=EXTERNAL_TIMEOUT,
        )
        response.raise_for_status()
        payload = response.json()
    except requests.exceptions.RequestException as e:
        logger.warning("Google token refresh failed: %s", e)
        raise GoogleApiError("Could not reach Google Calendar. Try reconnecting your account.")

    access_token = payload["access_token"]
    redis_client.setex(cache_key, payload["expires_in"] - 60, access_token)
    return access_token


def fetch_google_events(user, days=7):
    access_token = get_google_access_token(user)
    now = timezone.now()

    try:
        response = requests.get(
            GOOGLE_EVENTS_URL,
            headers={"Authorization": f"Bearer {access_token}"},
            params={
                "timeMin": now.isoformat(),
                "timeMax": (now + timedelta(days=days)).isoformat(),
                "singleEvents": "true",
                "orderBy": "startTime",
                "maxResults": 100,
            },
            timeout=EXTERNAL_TIMEOUT,
        )
        response.raise_for_status()
        items = response.json().get("items", [])
    except requests.exceptions.RequestException as e:
        logger.warning("Google events fetch failed: %s", e)
        raise GoogleApiError("Could not reach Google Calendar. Try reconnecting your account.")

    return [
        {
            "id": item["id"],
            "title": item.get("summary") or "(No title)",
            "start": item["start"].get("dateTime") or item["start"]["date"],
            "end": item["end"].get("dateTime") or item["end"]["date"],
            "all_day": "date" in item["start"],
            "location": item.get("location"),
            "html_url": item["htmlLink"],
            "meet_url": item.get("hangoutLink"),
        }
        for item in items
    ]


def revoke_wakatime_token(token):
    try:
        response = requests.post(
            "https://wakatime.com/oauth/revoke",
            data={
                "client_id": settings.WAKATIME_CLIENT_ID,
                "client_secret": settings.WAKATIME_CLIENT_SECRET,
                "token": token,
            },
            timeout=EXTERNAL_TIMEOUT,
        )
        response.raise_for_status()
    except requests.exceptions.RequestException as e:
        logger.warning("WakaTime token revocation failed: %s", e)


def unlink_wakatime_account(user):
    if user.wakatime_token:
        revoke_wakatime_token(user.wakatime_token)

    user.wakatime_token = None
    user.save(update_fields=["wakatime_token"])
    return user


def revoke_google_token(token):
    try:
        response = requests.post(
            GOOGLE_REVOKE_URL,
            data={"token": token},
            timeout=EXTERNAL_TIMEOUT,
        )
        response.raise_for_status()
    except requests.exceptions.RequestException as e:
        logger.warning("Google token revocation failed: %s", e)


def unlink_google_calendar(user):
    if user.google_refresh_token:
        revoke_google_token(user.google_refresh_token)

    user.google_refresh_token = None
    user.save(update_fields=["google_refresh_token"])
    clear_google_access_token(user)
    return user

def sync_github_repos(github_token, user):
    repos = fetch_github_repos(github_token)

    for repo_data in repos:
        # Both fields go in the lookup: "this user's copy of this repo",
        # not "whoever owns this repo id".
        Repo.objects.update_or_create(
            user=user,
            github_repo_id=repo_data["id"],
            defaults={
                "name": repo_data["name"],
                "full_name": repo_data["full_name"],
                "html_url": repo_data["html_url"],
                "language": repo_data["language"],
                "updated_at": repo_data["updated_at"],
                "private": repo_data["private"],
            }
        )

def sync_github_commits(github_token, user):
    repo_data = Repo.objects.filter(user=user)

    for repo in repo_data:
            try:
                commit_response = requests.get(
                        f'https://api.github.com/repos/{repo.full_name}/commits',
                        headers={"Authorization": f"Bearer {github_token}"},
                        timeout=EXTERNAL_TIMEOUT,
                    )
                commit_response.raise_for_status()
                commits = commit_response.json()
            except requests.exceptions.RequestException as e:
                logger.warning("Skipped commit sync for %s: %s", repo.full_name, e)
                continue

            for commit_data in commits:
                Commit.objects.update_or_create(
                    repo=repo,
                    sha=commit_data["sha"],
                    defaults={
                        "message": commit_data["commit"]["message"],
                        "author_name": commit_data["commit"]["author"]["name"],
                        "author_date": commit_data["commit"]["author"]["date"],
                        "html_url": commit_data["html_url"],
                    }
                )

CONTRIBUTIONS_QUERY = """
query {
  viewer {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
  }
}
"""


def fetch_github_contributions(github_token):
    try:
        response = requests.post(
            "https://api.github.com/graphql",
            headers={"Authorization": f"Bearer {github_token}"},
            json={"query": CONTRIBUTIONS_QUERY},
            timeout=EXTERNAL_TIMEOUT,
        )
        response.raise_for_status()
        payload = response.json()
    except requests.exceptions.RequestException as e:
        logger.warning("GitHub contributions fetch failed: %s", e)
        raise GithubApiError("Could not reach GitHub. Try reconnecting your account.")

    if payload.get("errors"):
        logger.warning("GitHub contributions query errors: %s", payload["errors"])
        raise GithubApiError("GitHub rejected the contributions query.")

    calendar = payload["data"]["viewer"]["contributionsCollection"]["contributionCalendar"]
    days = [
        {"date": day["date"], "count": day["contributionCount"]}
        for week in calendar["weeks"]
        for day in week["contributionDays"]
    ]

    return {"total": calendar["totalContributions"], "days": days}


def fetch_wakatime_stats(wakatime_token):
    try:
        response = requests.get("https://wakatime.com/api/v1/users/current/stats/last_7_days",
                                headers={
                                    "Authorization": f"Bearer {wakatime_token}"
                                },
                                timeout=EXTERNAL_TIMEOUT)
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        logger.warning("WakaTime stats fetch failed: %s", e)
        raise WakatimeApiError("Could not reach WakaTime. Try reconnecting your account.")
    
def fetch_wakatime_summaries(wakatime_token):
    try:
        response = requests.get(
            "https://wakatime.com/api/v1/users/current/summaries",
            headers={"Authorization": f"Bearer {wakatime_token}"},
            params={"range": "Last 14 Days"},
            timeout=EXTERNAL_TIMEOUT,
        )
        response.raise_for_status()
        items = response.json().get("data", [])
    except requests.exceptions.RequestException as e:
        logger.warning("WakaTime summaries fetch failed: %s", e)
        raise WakatimeApiError("Could not reach WakaTime. Try reconnecting your account.")

    return {
        "days": [
            {
                "date": item["range"]["date"],
                "total_seconds": item["grand_total"]["total_seconds"],
                "text": item["grand_total"]["text"],
            }
            for item in items
        ]
    }


def fetch_wakatime_todaygraph(wakatime_token):
    try:
        response = requests.get("https://wakatime.com/api/v1/users/current/status_bar/today",
                                headers={
                                    "Authorization": f"Bearer {wakatime_token}"
                                },
                                timeout=EXTERNAL_TIMEOUT)
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        logger.warning("WakaTime stats fetch failed: %s", e)
        raise WakatimeApiError("Could not reach WakaTime. Try reconnecting your account.")