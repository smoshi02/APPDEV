package com.smoshi.ws.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.*;
import org.springframework.web.socket.server.standard.ServletServerContainerFactoryBean;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    // ── Broker ───────────────────────────────────────────────────────────────

    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        // In-memory broker; prefix for server → client broadcasts
        config.enableSimpleBroker("/topic");
        // Prefix that routes a client frame to a @MessageMapping method
        config.setApplicationDestinationPrefixes("/app");
    }

    // ── Endpoint ─────────────────────────────────────────────────────────────

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns(
                    "http://localhost:5173",  // Vite dev server
                    "http://localhost:3000",  // CRA / other dev servers
                    "http://localhost:*",
                    "http://127.0.0.1:*"
                )
                .withSockJS()
                // Number of server-side SockJS HTTP messages cached per session
                .setHttpMessageCacheSize(10_000)
                // Grace period before the server closes a disconnected session (ms)
                .setDisconnectDelay(30_000);
    }

    // ── Container-level (Tomcat/Jetty) WebSocket limits ──────────────────────

    /**
     * Raise the underlying servlet-container WebSocket frame size limits.
     *
     * Why:  Each 32 KB base64 chunk becomes ~44 KB after JSON wrapping.
     *       The default Tomcat limit of 8 KB would silently drop these frames.
     * Set:  10 MB — generous headroom for a single STOMP message (one chunk).
     */
    @Bean
    public ServletServerContainerFactoryBean createWebSocketContainer() {
        ServletServerContainerFactoryBean bean = new ServletServerContainerFactoryBean();
        bean.setMaxTextMessageBufferSize(10 * 1024 * 1024);    // 10 MB text frame
        bean.setMaxBinaryMessageBufferSize(10 * 1024 * 1024);  // 10 MB binary frame
        bean.setMaxSessionIdleTimeout(0L);                     // no idle timeout
        return bean;
    }

    // ── STOMP transport limits ────────────────────────────────────────────────

    /**
     * setMessageSizeLimit   — max bytes for one inbound STOMP message (one chunk)
     * setSendBufferSizeLimit — max bytes queued for a slow outbound subscriber
     * setSendTimeLimit      — ms to wait for a slow subscriber before dropping
     */
    @Override
    public void configureWebSocketTransport(WebSocketTransportRegistration reg) {
        reg.setMessageSizeLimit(10 * 1024 * 1024);     // 10 MB per STOMP frame
        reg.setSendBufferSizeLimit(20 * 1024 * 1024);  // 20 MB outbound buffer
        reg.setSendTimeLimit(60_000);                  // 60-second send timeout
    }
}