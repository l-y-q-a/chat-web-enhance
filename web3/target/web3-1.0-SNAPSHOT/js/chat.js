class EnhancedChatRoom {
    constructor() {
        this.messagesContainer = document.getElementById('messagesContainer');
        this.usernameInput = document.getElementById('usernameInput');
        this.messageInput = document.getElementById('messageInput');
        this.sendBtn = document.getElementById('sendBtn');
        this.clearBtn = document.getElementById('clearBtn');
        this.statsElement = document.getElementById('stats');

        this.currentUser = '';
        this.isConnected = true;
        this.pollingInterval = null;
        this.typingTimeout = null;
        this.lastMessageCount = 0;

        this.init();
    }

    init() {
        this.createOnlineUsersPanel();
        this.initEventListeners();
        this.startPolling();
        this.loadStats();
        this.showCommandHint();
    }

    createOnlineUsersPanel() {
        const panel = document.createElement('div');
        panel.className = 'online-users-panel';
        panel.innerHTML = `
            <div class="online-users-header">
                <h3>在线用户</h3>
                <span class="online-count">0</span>
            </div>
            <div class="online-users-list" id="onlineUsersList">
                <div class="online-user">
                    <div class="user-status-dot"></div>
                    <span>加载中...</span>
                </div>
            </div>
        `;
        document.body.appendChild(panel);
        this.onlineUsersList = document.getElementById('onlineUsersList');
        this.onlineCount = panel.querySelector('.online-count');
    }

    initEventListeners() {
        // 发送消息
        this.sendBtn.addEventListener('click', () => this.sendMessage());
        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        // 输入状态检测
        this.messageInput.addEventListener('input', () => {
            this.validateInputs();
            this.handleTyping();
        });

        this.messageInput.addEventListener('blur', () => {
            this.stopTyping();
        });

        // 清空聊天
        this.clearBtn.addEventListener('click', () => this.clearChat());

        // 用户名输入
        this.usernameInput.addEventListener('input', () => this.validateInputs());

        // 页面可见性变化
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
                this.loadMessages();
                this.loadStats();
                this.loadOnlineUsers();
            }
        });

        // 键盘快捷键
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'k') {
                e.preventDefault();
                this.messageInput.focus();
            }
        });
    }

    validateInputs() {
        const username = this.usernameInput.value.trim();
        const message = this.messageInput.value.trim();
        this.sendBtn.disabled = !username || !message;

        // 自动登录检测
        if (username && username !== this.currentUser) {
            this.handleUserJoin(username);
        }
    }

    async handleUserJoin(username) {
        this.currentUser = username;
        try {
            const formData = new URLSearchParams();
            formData.append('action', 'userJoin');
            formData.append('username', username);

            await fetch('chat', {
                method: 'POST',
                body: formData
            });

            this.showNotification(`欢迎 ${username}！`, 'success');
            this.loadOnlineUsers();
        } catch (error) {
            console.error('用户加入失败:', error);
        }
    }

    async handleUserLeave() {
        if (this.currentUser) {
            try {
                const formData = new URLSearchParams();
                formData.append('action', 'userLeave');
                formData.append('username', this.currentUser);

                await fetch('chat', {
                    method: 'POST',
                    body: formData
                });
            } catch (error) {
                console.error('用户离开失败:', error);
            }
        }
    }

    handleTyping() {
        if (!this.currentUser) return;

        // 清除之前的超时
        if (this.typingTimeout) {
            clearTimeout(this.typingTimeout);
        }

        // 发送输入开始状态
        this.sendTypingStatus('typingStart');

        // 设置停止输入的超时
        this.typingTimeout = setTimeout(() => {
            this.stopTyping();
        }, 1000);
    }

    stopTyping() {
        if (this.typingTimeout) {
            clearTimeout(this.typingTimeout);
            this.typingTimeout = null;
        }
        this.sendTypingStatus('typingStop');
    }

    async sendTypingStatus(action) {
        if (!this.currentUser) return;

        try {
            const formData = new URLSearchParams();
            formData.append('action', action);
            formData.append('username', this.currentUser);

            await fetch('chat', {
                method: 'POST',
                body: formData
            });
        } catch (error) {
            console.error('发送输入状态失败:', error);
        }
    }

    async sendMessage() {
        const username = this.usernameInput.value.trim();
        const content = this.messageInput.value.trim();

        if (!username) {
            this.showNotification('请输入昵称！', 'error');
            this.usernameInput.focus();
            return;
        }

        if (!content) {
            this.showNotification('请输入消息内容！', 'error');
            this.messageInput.focus();
            return;
        }

        // 禁用发送按钮防止重复发送
        this.sendBtn.disabled = true;
        const originalText = this.sendBtn.textContent;
        this.sendBtn.textContent = '发送中...';
        this.sendBtn.classList.add('loading');

        try {
            const formData = new URLSearchParams();
            formData.append('action', 'sendMessage');
            formData.append('username', username);
            formData.append('content', content);

            const response = await fetch('chat', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.status === 'success') {
                this.messageInput.value = '';
                this.validateInputs();
                this.messageInput.focus();

                // 停止输入状态
                this.stopTyping();

                // 立即加载新消息
                setTimeout(() => {
                    this.loadMessages();
                    this.loadStats();
                }, 100);
            } else {
                this.showNotification(result.message || '发送失败，请重试！', 'error');
            }
        } catch (error) {
            console.error('发送消息失败:', error);
            this.showNotification('网络错误，请检查连接！', 'error');
            this.isConnected = false;
        } finally {
            // 恢复发送按钮
            this.sendBtn.disabled = false;
            this.sendBtn.textContent = originalText;
            this.sendBtn.classList.remove('loading');
            this.validateInputs();
        }
    }

    async loadMessages() {
        if (!this.isConnected) return;

        try {
            const response = await fetch('chat?action=getMessages');
            if (!response.ok) throw new Error('Network response was not ok');

            const messages = await response.json();
            this.displayMessages(messages);
            this.isConnected = true;
        } catch (error) {
            console.error('加载消息失败:', error);
            if (this.isConnected) {
                this.showNotification('连接服务器失败', 'error');
                this.isConnected = false;
            }
        }
    }

    async loadStats() {
        try {
            const response = await fetch('chat?action=getStats');
            const stats = await response.json();
            this.statsElement.textContent = `消息: ${stats.messageCount} | 在线: ${stats.onlineUsers}`;
        } catch (error) {
            console.error('加载统计信息失败:', error);
        }
    }

    async loadOnlineUsers() {
        try {
            const response = await fetch('chat?action=getOnlineUsers');
            const users = await response.json();
            this.displayOnlineUsers(users);
        } catch (error) {
            console.error('加载在线用户失败:', error);
        }
    }

    async loadTypingUsers() {
        try {
            const response = await fetch('chat?action=getTypingUsers');
            const typingUsers = await response.json();
            this.displayTypingIndicator(typingUsers);
        } catch (error) {
            console.error('加载输入状态失败:', error);
        }
    }

    displayMessages(messages) {
        if (!messages || messages.length === 0) {
            if (!this.messagesContainer.querySelector('.welcome-message')) {
                this.messagesContainer.innerHTML = `
                    <div class="welcome-message">
                        <p>欢迎使用在线聊天室！请输入昵称开始聊天。</p>
                    </div>
                `;
            }
            return;
        }

        // 移除欢迎信息
        const welcomeMsg = this.messagesContainer.querySelector('.welcome-message');
        if (welcomeMsg) {
            welcomeMsg.remove();
        }

        // 检查是否有新消息
        const hasNewMessages = messages.length > this.lastMessageCount;
        this.lastMessageCount = messages.length;

        // 清空容器
        this.messagesContainer.innerHTML = '';

        // 添加消息到界面
        messages.forEach((message, index) => {
            const messageElement = this.createMessageElement(message);
            if (hasNewMessages && index === messages.length - 1) {
                messageElement.classList.add('new');
            }
            this.messagesContainer.appendChild(messageElement);
        });

        // 滚动到底部
        this.scrollToBottom();
    }

    createMessageElement(message) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${message.type} ${message.username === this.currentUser ? 'own' : ''}`;

        const timestamp = new Date('1970-01-01T' + message.timestamp + 'Z').toLocaleTimeString('zh-CN', {
            hour: '2-digit',
            minute: '2-digit'
        });

        messageDiv.innerHTML = `
            <div class="message-header">
                <span class="username" style="color: ${message.color}">${this.escapeHtml(message.username)}</span>
                <span class="timestamp">${timestamp}</span>
            </div>
            <div class="message-content">${this.formatMessageContent(message.content)}</div>
            <div class="message-actions">
                <button class="message-action-btn" title="回复">↩️</button>
                <button class="message-action-btn" title="复制">📋</button>
            </div>
        `;

        // 添加消息操作事件
        this.addMessageActions(messageDiv, message);

        return messageDiv;
    }

    formatMessageContent(content) {
        // 简单的消息格式化
        return this.escapeHtml(content)
            .replace(/\n/g, '<br>')
            .replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank">$1</a>');
    }

    addMessageActions(messageElement, message) {
        const replyBtn = messageElement.querySelector('.message-action-btn:nth-child(1)');
        const copyBtn = messageElement.querySelector('.message-action-btn:nth-child(2)');

        replyBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.messageInput.value = `@${message.username} `;
            this.messageInput.focus();
            this.showNotification(`回复 ${message.username}`, 'info');
        });

        copyBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            navigator.clipboard.writeText(message.content).then(() => {
                this.showNotification('消息已复制', 'success');
            });
        });
    }

    displayOnlineUsers(users) {
        if (!users || users.length === 0) {
            this.onlineUsersList.innerHTML = '<div class="online-user">暂无在线用户</div>';
            this.onlineCount.textContent = '0';
            return;
        }

        this.onlineUsersList.innerHTML = users.map(user => `
            <div class="online-user">
                <div class="user-status-dot"></div>
                <span>${this.escapeHtml(user)}</span>
            </div>
        `).join('');

        this.onlineCount.textContent = users.length.toString();
    }

    displayTypingIndicator(typingUsers) {
        const typingIndicator = document.querySelector('.typing-indicator') || this.createTypingIndicator();

        if (!typingUsers || typingUsers.length === 0) {
            typingIndicator.style.display = 'none';
            return;
        }

        const usersText = typingUsers.length === 1 ?
            typingUsers[0] :
            `${typingUsers.slice(0, -1).join('、')}和${typingUsers[typingUsers.length - 1]}`;

        typingIndicator.innerHTML = `
            ${usersText} 正在输入
            <div class="typing-dots">
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
            </div>
        `;
        typingIndicator.style.display = 'block';
    }

    createTypingIndicator() {
        const indicator = document.createElement('div');
        indicator.className = 'typing-indicator';
        this.messagesContainer.parentNode.insertBefore(indicator, this.messagesContainer.nextSibling);
        return indicator;
    }

    showCommandHint() {
        const hint = document.createElement('div');
        hint.className = 'command-hint';
        hint.innerHTML = `
            <h4>💡 聊天室命令</h4>
            <ul class="command-list">
                <li><code>/help</code> - 显示帮助信息</li>
                <li><code>/clear</code> - 清空聊天记录</li>
                <li><code>/users</code> - 显示在线用户</li>
                <li><code>/me 动作</code> - 发送动作消息</li>
            </ul>
        `;
        this.messagesContainer.appendChild(hint);

        // 3秒后自动隐藏
        setTimeout(() => {
            hint.style.opacity = '0';
            setTimeout(() => hint.remove(), 300);
        }, 3000);
    }

    async clearChat() {
        if (!confirm('确定要清空所有聊天记录吗？此操作不可恢复！')) {
            return;
        }

        try {
            const formData = new URLSearchParams();
            formData.append('action', 'clear');

            const response = await fetch('chat', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.status === 'cleared') {
                this.loadMessages();
                this.loadStats();
                this.showNotification('聊天记录已清空', 'success');
            }
        } catch (error) {
            console.error('清空聊天失败:', error);
            this.showNotification('清空失败，请重试！', 'error');
        }
    }

    startPolling() {
        // 初始加载
        this.loadMessages();
        this.loadOnlineUsers();
        this.loadTypingUsers();

        // 设置轮询
        this.pollingInterval = setInterval(() => {
            this.loadMessages();
            this.loadStats();
            this.loadOnlineUsers();
            this.loadTypingUsers();
        }, 2000);
    }

    scrollToBottom() {
        this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }

    showNotification(message, type = 'info') {
        // 移除之前的通知
        const existingNotification = document.querySelector('.notification');
        if (existingNotification) {
            existingNotification.remove();
        }

        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'slideInFromRight 0.3s ease-in reverse';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }

    escapeHtml(unsafe) {
        if (typeof unsafe !== 'string') return '';
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    destroy() {
        if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
        }
        if (this.typingTimeout) {
            clearTimeout(this.typingTimeout);
        }
        this.handleUserLeave();
    }
}

// 页面加载完成后初始化聊天室
document.addEventListener('DOMContentLoaded', () => {
    window.chatRoom = new EnhancedChatRoom();
});

// 页面卸载时清理资源
window.addEventListener('beforeunload', () => {
    if (window.chatRoom) {
        window.chatRoom.destroy();
    }
});

// 添加CSS动画
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInFromRight {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
`;
document.head.appendChild(style);