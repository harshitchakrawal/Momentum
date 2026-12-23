from urllib.parse import urlencode

from django.conf import settings
from django.shortcuts import redirect

from rest_framework import permissions
from rest_framework.views import APIView
from rest_framework.response import Response

from accounts.models import User
from accounts.services import create_oauth_state, consume_oauth_state

from .serializers import RepoSerializer, CommitSerializer
from .models import Repo, Commit

from .tasks import sync_github_for_user

from .services import (
    wakatime_oauth_authenticate,
    WakatimeOAuthError,
    WakatimeApiError,
    fetch_wakatime_stats,
    fetch_wakatime_todaygraph,
    fetch_wakatime_summaries,
    unlink_wakatime_account,
    fetch_github_contributions,
    GithubApiError,
    google_oauth_authenticate,
    GoogleOAuthError,
    GOOGLE_REDIRECT_URI,
    fetch_google_events,
    GoogleApiError,
    unlink_google_calendar,
    clear_google_access_token,
)

# 502 rather than 401: the caller's session is fine, the upstream provider is
# what failed. A 401 here would make the frontend log the user out entirely.
UPSTREAM_FAILED = 502

FRONTEND_DASHBOARD = "http://localhost:3000/dashboard"

class GithubSyncView(APIView):
    def post(self, request):
        sync_github_for_user.delay(request.user.id)
        return Response(status=202)

class GithubRepoViews(APIView):
    def get(self, request):
        repos = Repo.objects.filter(user=request.user)
        serializer = RepoSerializer(repos, many=True)
        return Response(serializer.data)


class GithubCommitViews(APIView):
    def get(self, request):
        commit = Commit.objects.filter(repo__user=request.user)
        serializer = CommitSerializer(commit, many=True)
        return Response(serializer.data)


class GithubContributionsView(APIView):
    def get(self, request):
        if not request.user.github_token:
            return Response({"error": "GitHub not connected"}, status=400)

        try:
            contributions = fetch_github_contributions(request.user.github_token)
        except GithubApiError as e:
            return Response({"error": str(e)}, status=UPSTREAM_FAILED)

        return Response(contributions)


class WakatimeConnectView(APIView):
    def get(self, request):
        state = create_oauth_state(request.user.id, "wakatime")
        wakatime_authorize_url = (
            "https://wakatime.com/oauth/authorize"
            f"?client_id={settings.WAKATIME_CLIENT_ID}"
            "&response_type=code"
            "&redirect_uri=http://localhost:8000/api/wakatime/callback/"
            "&scope=read_stats,read_summaries"
            f"&state={state}"
        )
        return redirect(wakatime_authorize_url)


class WakatimeCallbackView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        user_id = consume_oauth_state(request.GET.get('state'), "wakatime")
        if user_id is None:
            return redirect(f"{FRONTEND_DASHBOARD}?error=invalid_state")

        try:
            user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return redirect(f"{FRONTEND_DASHBOARD}?error=invalid_state")

        try:
            token = wakatime_oauth_authenticate(request.GET.get('code'))
        except WakatimeOAuthError:
            return redirect(f"{FRONTEND_DASHBOARD}?error=wakatime_failed")

        user.wakatime_token = token
        user.save(update_fields=["wakatime_token"])

        return redirect(FRONTEND_DASHBOARD)


class GoogleCalendarConnectView(APIView):
    def get(self, request):
        state = create_oauth_state(request.user.id, "google_calendar")
        params = urlencode({
            "client_id": settings.GOOGLE_CLIENT_ID,
            "redirect_uri": GOOGLE_REDIRECT_URI,
            "response_type": "code",
            "scope": "https://www.googleapis.com/auth/calendar.events.readonly",
            "access_type": "offline",
            "prompt": "consent",
            "state": state,
        })
        return redirect(f"https://accounts.google.com/o/oauth2/v2/auth?{params}")


class GoogleCalendarCallbackView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        user_id = consume_oauth_state(request.GET.get('state'), "google_calendar")
        if user_id is None:
            return redirect(f"{FRONTEND_DASHBOARD}?error=invalid_state")

        try:
            user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return redirect(f"{FRONTEND_DASHBOARD}?error=invalid_state")

        try:
            refresh_token = google_oauth_authenticate(request.GET.get('code'))
        except GoogleOAuthError:
            return redirect(f"{FRONTEND_DASHBOARD}?error=google_calendar_failed")

        user.google_refresh_token = refresh_token
        user.save(update_fields=["google_refresh_token"])
        clear_google_access_token(user)

        return redirect(FRONTEND_DASHBOARD)


class GoogleCalendarEventsView(APIView):
    def get(self, request):
        if not request.user.google_refresh_token:
            return Response({"error": "Google Calendar not connected"}, status=400)

        try:
            events = fetch_google_events(request.user)
        except GoogleApiError as e:
            return Response({"error": str(e)}, status=UPSTREAM_FAILED)

        return Response({"events": events})


class GoogleCalendarDisconnectView(APIView):
    def post(self, request):
        unlink_google_calendar(request.user)
        return Response({"message": "Google Calendar disconnected"}, status=200)


class WakatimeDisconnectView(APIView):
    def post(self, request):
        unlink_wakatime_account(request.user)
        return Response({"message": "WakaTime disconnected"}, status=200)


class WakatimeStatsView(APIView):
    def get(self, request):
        try:
            stats = fetch_wakatime_stats(request.user.wakatime_token)
        except WakatimeApiError as e:
            return Response({"error": str(e)}, status=UPSTREAM_FAILED)

        return Response(stats)
    
class WakatimeSummariesView(APIView):
    def get(self, request):
        if not request.user.wakatime_token:
            return Response({"error": "WakaTime not connected"}, status=400)

        try:
            summaries = fetch_wakatime_summaries(request.user.wakatime_token)
        except WakatimeApiError as e:
            return Response({"error": str(e)}, status=UPSTREAM_FAILED)

        return Response(summaries)


class WakatimeTodayStatsView(APIView):
    def get(self, request):
        try:
            stats = fetch_wakatime_todaygraph(request.user.wakatime_token)
        except WakatimeApiError as e:
            return Response({"error": str(e)}, status=UPSTREAM_FAILED)

        return Response(stats)
    