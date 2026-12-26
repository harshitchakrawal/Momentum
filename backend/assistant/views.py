from django.shortcuts import get_object_or_404

from rest_framework.views import APIView
from rest_framework.response import Response

from .models import Conversation
from .serializers import ConversationSerializer, MessageSerializer
from .services import AssistantError, send_message

UPSTREAM_FAILED = 502
MAX_MESSAGE_LENGTH = 2000


class ConversationListView(APIView):
    def get(self, request):
        chats = Conversation.objects.filter(user=request.user)
        serializer = ConversationSerializer(chats, many=True)
        return Response(serializer.data)

    def post(self, request):
        chat = Conversation.objects.create(user=request.user)
        serializer = ConversationSerializer(chat)
        return Response(serializer.data, status=201)


class MessageListView(APIView):
    def get(self, request, pk):
        chat = get_object_or_404(Conversation, pk=pk, user=request.user)
        serializer = MessageSerializer(chat.messages.all(), many=True)
        return Response(serializer.data)

    def post(self, request, pk):
        chat = get_object_or_404(Conversation, pk=pk, user=request.user)

        content = str(request.data.get("content") or "").strip()
        if not content:
            return Response({"error": "Message cannot be empty."}, status=400)
        if len(content) > MAX_MESSAGE_LENGTH:
            return Response({"error": "Message is too long."}, status=400)

        try:
            reply = send_message(chat, content)
        except AssistantError as e:
            return Response({"error": str(e)}, status=UPSTREAM_FAILED)

        return Response(MessageSerializer(reply).data, status=201)
