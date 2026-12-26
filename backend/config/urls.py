"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include

from integrations.views import WakatimeConnectView, WakatimeCallbackView, WakatimeDisconnectView, WakatimeStatsView, WakatimeTodayStatsView, WakatimeSummariesView, GoogleCalendarConnectView, GoogleCalendarCallbackView, GoogleCalendarEventsView, GoogleCalendarDisconnectView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('accounts.urls')),
    path('api/github/', include('integrations.urls')),
    path('api/tasks/', include('tasks.urls')),
    path('api/notes/', include('notes.urls')),
    path('api/assistant/', include('assistant.urls')),
    path('api/wakatime/connect/', WakatimeConnectView.as_view(), name='wakatime-connect'),
    path('api/wakatime/callback/', WakatimeCallbackView.as_view(), name='wakatime-callback'),
    path('api/wakatime/disconnect/', WakatimeDisconnectView.as_view(), name='wakatime-disconnect'),
    path('api/wakatime/stats/', WakatimeStatsView.as_view(), name="wakatime_stats"),
    path('api/wakatime/today/', WakatimeTodayStatsView.as_view(), name="wakatime_today_stats"),
    path('api/wakatime/summaries/', WakatimeSummariesView.as_view(), name="wakatime_summaries"),
    path('api/calendar/connect/', GoogleCalendarConnectView.as_view(), name='google-calendar-connect'),
    path('api/calendar/callback/', GoogleCalendarCallbackView.as_view(), name='google-calendar-callback'),
    path('api/calendar/events/', GoogleCalendarEventsView.as_view(), name='google-calendar-events'),
    path('api/calendar/disconnect/', GoogleCalendarDisconnectView.as_view(), name='google-calendar-disconnect'),
]
