package com.example.web3;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.io.PrintWriter;
import java.text.SimpleDateFormat;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@WebServlet("/chat")
public class ChatServlet extends HttpServlet {
    private ChatService chatService;
    private PrivateChatService privateChatService;
    private static final Map<String, UserSession> onlineUsers = new ConcurrentHashMap<>();
    private static final Set<String> typingUsers = ConcurrentHashMap.newKeySet();

    @Override
    public void init() throws ServletException {
        chatService = ChatService.getInstance();
        privateChatService = PrivateChatService.getInstance();
    }

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        String action = request.getParameter("action");
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");

        PrintWriter out = response.getWriter();

        try {
            if ("getMessages".equals(action)) {
                String json = convertMessagesToJson(chatService.getMessages());
                out.print(json);
            } else if ("getStats".equals(action)) {
                out.print("{\"messageCount\": " + chatService.getMessageCount() +
                        ", \"onlineUsers\": " + onlineUsers.size() + "}");
            } else if ("getOnlineUsers".equals(action)) {
                out.print(convertUsersToJson(new ArrayList<>(onlineUsers.values())));
            } else if ("getTypingUsers".equals(action)) {
                out.print(convertTypingUsersToJson(new ArrayList<>(typingUsers)));
            } else if ("getOnlineUsersWithStatus".equals(action)) { // 从这里开始添加
                String currentUser = request.getParameter("currentUser");
                out.print(convertUsersWithStatusToJson(new ArrayList<>(onlineUsers.values()), currentUser));
            } else if ("getPrivateMessages".equals(action)) {
                String user1 = request.getParameter("user1");
                String user2 = request.getParameter("user2");
                String currentUser = request.getParameter("currentUser");

                if (user1 != null && user2 != null && currentUser != null &&
                        (currentUser.equals(user1) || currentUser.equals(user2))) {
                    List<PrivateMessage> messages = privateChatService.getPrivateMessages(user1, user2);
                    // 标记为已读
                    privateChatService.markMessagesAsRead(currentUser,
                            currentUser.equals(user1) ? user2 : user1);
                    out.print(convertPrivateMessagesToJson(messages, currentUser));
                } else {
                    out.print("[]");
                }
            } else if ("getUnreadCounts".equals(action)) {
                String currentUser = request.getParameter("currentUser");
                if (currentUser != null) {
                    Map<String, Integer> unreadCounts = privateChatService.getAllUnreadCounts(currentUser);
                    out.print(convertUnreadCountsToJson(unreadCounts));
                } else {
                    out.print("{}");
                }
            } else {
                out.print("[]");
            }
        } catch (Exception e) {
            out.print("{\"status\":\"error\", \"message\":\"服务器错误\"}");
        }
        out.flush();
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        String action = request.getParameter("action");
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");

        PrintWriter out = response.getWriter();

        try {
            if ("sendMessage".equals(action)) {
                handleSendMessage(request, out);
            } else if ("clear".equals(action)) {
                chatService.clearMessages();
                out.print("{\"status\":\"cleared\"}");
            } else if ("userJoin".equals(action)) {
                handleUserJoin(request, out);
            } else if ("userLeave".equals(action)) {
                handleUserLeave(request, out);
            } else if ("typingStart".equals(action)) {
                handleTypingStart(request, out);
            } else if ("typingStop".equals(action)) {
                handleTypingStop(request, out);
            } else if ("sendPrivateMessage".equals(action)) { // 添加这行
                handleSendPrivateMessage(request, out);
            } else {
                out.print("{\"status\":\"error\", \"message\":\"无效的操作\"}");
            }
        } catch (Exception e) {
            out.print("{\"status\":\"error\", \"message\":\"服务器错误: " + e.getMessage() + "\"}");
        }
        out.flush();
    }

    private void handleSendMessage(HttpServletRequest request, PrintWriter out) {
        String username = request.getParameter("username");
        String content = request.getParameter("content");

        if (username == null || username.trim().isEmpty()) {
            out.print("{\"status\":\"error\", \"message\":\"用户名不能为空\"}");
            return;
        }

        if (content == null || content.trim().isEmpty()) {
            out.print("{\"status\":\"error\", \"message\":\"消息内容不能为空\"}");
            return;
        }

        // 处理特殊命令
        if (content.startsWith("/")) {
            handleCommand(username, content, out);
            return;
        }

        chatService.addMessage(username, content);
        out.print("{\"status\":\"success\"}");

        // 用户发送消息后停止输入状态
        typingUsers.remove(username);
    }

    private void handleUserJoin(HttpServletRequest request, PrintWriter out) {
        String username = request.getParameter("username");
        if (username != null && !username.trim().isEmpty()) {
            UserSession user = new UserSession(username, request.getSession().getId());
            onlineUsers.put(username, user);
            // 添加到会话监听器
            UserSessionListener.addUserSession(username, request.getSession());
            // 添加系统消息
            chatService.addMessage("系统", username + " 加入了聊天室");
            out.print("{\"status\":\"success\"}");
        } else {
            out.print("{\"status\":\"error\", \"message\":\"用户名不能为空\"}");
        }
    }

    private void handleUserLeave(HttpServletRequest request, PrintWriter out) {
        String username = request.getParameter("username");
        if (username != null) {
            onlineUsers.remove(username);
            typingUsers.remove(username);
            // 从会话监听器移除
            UserSessionListener.removeUserSession(username);
            // 添加系统消息
            chatService.addMessage("系统", username + " 离开了聊天室");
            out.print("{\"status\":\"success\"}");
        }
    }

    private void handleTypingStart(HttpServletRequest request, PrintWriter out) {
        String username = request.getParameter("username");
        if (username != null && !typingUsers.contains(username)) {
            typingUsers.add(username);
        }
        out.print("{\"status\":\"success\"}");
    }

    private void handleTypingStop(HttpServletRequest request, PrintWriter out) {
        String username = request.getParameter("username");
        if (username != null) {
            typingUsers.remove(username);
        }
        out.print("{\"status\":\"success\"}");
    }

    private void handleCommand(String username, String content, PrintWriter out) {
        String[] parts = content.split(" ");
        String command = parts[0].toLowerCase();

        switch (command) {
            case "/help":
                chatService.addMessage("系统",
                        "可用命令: /help - 显示帮助, /clear - 清空聊天, /users - 显示在线用户");
                break;
            case "/clear":
                chatService.clearMessages();
                chatService.addMessage("系统", username + " 清空了聊天记录");
                break;
            case "/users":
                String users = String.join(", ", onlineUsers.keySet());
                chatService.addMessage("系统", "在线用户: " + (users.isEmpty() ? "无" : users));
                break;
            case "/me":
                if (parts.length > 1) {
                    String action = content.substring(4);
                    chatService.addMessage("系统", username + action);
                }
                break;
            default:
                chatService.addMessage("系统", "未知命令: " + command + "，输入 /help 查看帮助");
                break;
        }
        out.print("{\"status\":\"success\"}");
    }

    private String convertMessagesToJson(List<Message> messages) {
        if (messages.isEmpty()) {
            return "[]";
        }

        StringBuilder json = new StringBuilder("[");
        // 修改为年月日时分秒格式
        SimpleDateFormat dateFormat = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss");

        for (int i = 0; i < messages.size(); i++) {
            Message message = messages.get(i);
            if (i > 0) {
                json.append(",");
            }
            json.append("{")
                    .append("\"username\":\"").append(escapeJson(message.getUsername())).append("\",")
                    .append("\"content\":\"").append(escapeJson(message.getContent())).append("\",")
                    .append("\"timestamp\":\"").append(dateFormat.format(message.getTimestamp())).append("\",")
                    .append("\"type\":\"").append(message.getType() != null ? message.getType() : "user").append("\",")
                    .append("\"color\":\"").append(message.getColor() != null ? message.getColor() : "#3498db").append("\"")
                    .append("}");
        }

        json.append("]");
        return json.toString();
    }

    private String convertUsersToJson(List<UserSession> users) {
        StringBuilder json = new StringBuilder("[");
        for (int i = 0; i < users.size(); i++) {
            if (i > 0) {
                json.append(",");
            }
            json.append("\"").append(escapeJson(users.get(i).getUsername())).append("\"");
        }
        json.append("]");
        return json.toString();
    }

    private String convertTypingUsersToJson(List<String> typingUsers) {
        StringBuilder json = new StringBuilder("[");
        for (int i = 0; i < typingUsers.size(); i++) {
            if (i > 0) {
                json.append(",");
            }
            json.append("\"").append(escapeJson(typingUsers.get(i))).append("\"");
        }
        json.append("]");
        return json.toString();
    }

    private String escapeJson(String input) {
        if (input == null) {
            return "";
        }
        return input.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\b", "\\b")
                .replace("\f", "\\f")
                .replace("\n", "\\n")
                .replace("\r", "\\r")
                .replace("\t", "\\t");
    }

    // 在现有的其他处理方法后面添加

    private void handleSendPrivateMessage(HttpServletRequest request, PrintWriter out) {
        String fromUser = request.getParameter("fromUser");
        String toUser = request.getParameter("toUser");
        String content = request.getParameter("content");

        if (fromUser == null || toUser == null || content == null ||
                fromUser.trim().isEmpty() || toUser.trim().isEmpty() || content.trim().isEmpty()) {
            out.print("{\"status\":\"error\", \"message\":\"参数不能为空\"}");
            return;
        }

        // 检查目标用户是否在线
        if (!onlineUsers.containsKey(toUser)) {
            out.print("{\"status\":\"error\", \"message\":\"用户" + toUser + "不在线\"}");
            return;
        }

        privateChatService.addPrivateMessage(fromUser.trim(), toUser.trim(), content.trim());
        out.print("{\"status\":\"success\"}");
    }

    private String convertUsersWithStatusToJson(List<UserSession> users, String currentUser) {
        StringBuilder json = new StringBuilder("[");
        for (int i = 0; i < users.size(); i++) {
            UserSession user = users.get(i);
            if (i > 0) {
                json.append(",");
            }
            json.append("{")
                    .append("\"username\":\"").append(escapeJson(user.getUsername())).append("\",")
                    .append("\"isCurrentUser\":").append(user.getUsername().equals(currentUser) ? "true" : "false")
                    .append("}");
        }
        json.append("]");
        return json.toString();
    }

    private String convertPrivateMessagesToJson(List<PrivateMessage> messages, String currentUser) {
        if (messages.isEmpty()) {
            return "[]";
        }

        StringBuilder json = new StringBuilder("[");
        SimpleDateFormat dateFormat = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss");

        for (int i = 0; i < messages.size(); i++) {
            PrivateMessage message = messages.get(i);
            if (i > 0) {
                json.append(",");
            }
            json.append("{")
                    .append("\"fromUser\":\"").append(escapeJson(message.getFromUser())).append("\",")
                    .append("\"toUser\":\"").append(escapeJson(message.getToUser())).append("\",")
                    .append("\"content\":\"").append(escapeJson(message.getContent())).append("\",")
                    .append("\"timestamp\":\"").append(dateFormat.format(message.getTimestamp())).append("\",")
                    .append("\"isOwn\":").append(message.getFromUser().equals(currentUser) ? "true" : "false")
                    .append("}");
        }

        json.append("]");
        return json.toString();
    }

    private String convertUnreadCountsToJson(Map<String, Integer> unreadCounts) {
        StringBuilder json = new StringBuilder("{");
        int i = 0;
        for (Map.Entry<String, Integer> entry : unreadCounts.entrySet()) {
            if (i > 0) {
                json.append(",");
            }
            json.append("\"").append(escapeJson(entry.getKey())).append("\":").append(entry.getValue());
            i++;
        }
        json.append("}");
        return json.toString();
    }
}
