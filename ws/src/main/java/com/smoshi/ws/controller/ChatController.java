package com.smoshi.ws.controller;

import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;

import com.smoshi.ws.dto.Message;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

@Controller
public class ChatController {

    private static final DateTimeFormatter TIME_FMT =
            DateTimeFormatter.ofPattern("HH:mm"); // 24-hour, matches client nowTime()

    /**
     * Single entry point for every client-sent event.
     *
     * Routing logic:
     *  - CHUNK  → pass through unchanged (client reassembles on the other end)
     *  - EDIT   → pass through so every subscriber can update their local copy
     *  - DELETE → pass through so every subscriber can remove the message
     *  - Everything else (JOIN, LEAVE, CHAT, IMAGE, VIDEO, FILE) → stamp timestamp
     */
    @MessageMapping("/chat")
    @SendTo("/topic/channel1")
    public Message handleMessage(Message message) {

        String type = message.getType();

        if ("CHUNK".equals(type)) {
            // Relay raw chunk as-is — no timestamp needed
            return message;
        }

        if ("EDIT".equals(type) || "DELETE".equals(type)) {
            // Relay edit/delete signals as-is — no timestamp needed
            return message;
        }

        // For all user-visible events stamp the server time so every client
        // displays a consistent timestamp regardless of local clock skew.
        message.setTimestamp(LocalDateTime.now().format(TIME_FMT));
        return message;
    }
}