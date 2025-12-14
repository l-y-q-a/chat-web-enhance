class EnhancedChatRoom {
    constructor() {
        this.loginContainer = document.getElementById('loginContainer');
        this.chatContainer = document.getElementById('chatContainer');
        this.nicknameInput = document.getElementById('nicknameInput');
        this.enterBtn = document.getElementById('enterBtn');
        this.currentUserElement = document.getElementById('currentUser');
        this.logoutBtn = document.getElementById('logoutBtn');
        this.messagesContainer = document.getElementById('messagesContainer');
        this.messageInput = document.getElementById('messageInput');
        this.sendBtn = document.getElementById('sendBtn');
        this.clearBtn = document.getElementById('clearBtn');
        this.statsElement = document.getElementById('stats');

        this.currentUser = '';
        this.isConnected = true;
        this.pollingInterval = null;
        this.lastMessageCount = 0;
        this.chatUI = null; // 添加chatUI引用

        this.init();
    }

    init() {
        this.initEventListeners();

        // 检查本地存储
        const savedUser = localStorage.getItem('chatUsername');
        if (savedUser) {
            this.nicknameInput.value = savedUser;
            this.validateNickname();
        }
    }

    initEventListeners() {
        // 登录相关事件
        this.enterBtn.addEventListener('click', () => this.enterChatRoom());
        this.nicknameInput.addEventListener('input', () => this.validateNickname());
        this.nicknameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.enterChatRoom();
            }
        });

        // 退出登录
        this.logoutBtn.addEventListener('click', () => this.logout());

        // 聊天相关事件
        this.sendBtn.addEventListener('click', () => this.sendMessage());
        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        // 输入状态检测
        this.messageInput.addEventListener('input', () => {
            this.validateMessage();
        });

        // 清空聊天
        this.clearBtn.addEventListener('click', () => this.clearChat());

        // 页面卸载前清理
        window.addEventListener('beforeunload', () => {
            if (this.currentUser) {
                this.handleUserLeave();
            }
        });
    }

    validateNickname() {
        const nickname = this.nicknameInput.value.trim();
        const isValid = nickname.length >= 2 && nickname.length <= 20;
        this.enterBtn.disabled = !isValid;
    }

    async enterChatRoom() {
        const nickname = this.nicknameInput.value.trim();

        if (!nickname || nickname.length < 2 || nickname.length > 20) {
            this.showNotification('请输入2-20个字符的昵称', 'error');
            return;
        }

        // 禁用按钮防止重复点击
        this.enterBtn.disabled = true;
        this.enterBtn.textContent = '进入中...';
        this.enterBtn.classList.add('loading');

        try {
            // 用户加入
            await this.handleUserJoin(nickname);

            // 保存用户名到本地存储
            localStorage.setItem('chatUsername', nickname);

            // 切换到聊天界面
            this.showChatInterface();

            this.showNotification(`欢迎 ${nickname}！`, 'success');

        } catch (error) {
            console.error('进入聊天室失败:', error);
            this.showNotification('进入聊天室失败，请重试', 'error');
        } finally {
            this.enterBtn.disabled = false;
            this.enterBtn.textContent = '进入聊天室';
            this.enterBtn.classList.remove('loading');
            this.validateNickname();
        }
    }

    showChatInterface() {
        console.log('showChatInterface called for user:', this.currentUser);
        this.loginContainer.style.display = 'none';
        this.chatContainer.style.display = 'flex';
        this.currentUserElement.textContent = this.currentUser;

        // 启用聊天功能
        this.messageInput.disabled = false;
        this.sendBtn.disabled = false;
        this.messageInput.focus();

        // 开始轮询消息和统计
        this.startPolling();

        // 初始化在线用户列表和私聊功能
        this.initChatUI();
    }

    initChatUI() {
        console.log('initChatUI called, ChatUI exists:', typeof ChatUI !== 'undefined');

        // 延迟确保DOM完全加载
        setTimeout(() => {
            if (typeof ChatUI !== 'undefined') {
                // 销毁旧的ChatUI实例
                if (this.chatUI) {
                    this.chatUI.destroy();
                }
                // 创建新的ChatUI实例
                this.chatUI = new ChatUI(this);
                console.log('ChatUI initialized successfully');
            } else {
                console.error('ChatUI class not found!');
                // 如果ChatUI未加载，至少显示在线用户侧边栏
                const sidebar = document.getElementById('onlineUsersSidebar');
                if (sidebar) {
                    sidebar.style.display = 'block';
                }
            }
        }, 100);
    }

    createFallbackOnlineUsersList() {
        console.log('Creating fallback online users list');
        const sidebar = document.createElement('div');
        sidebar.className = 'online-users-sidebar';
        sidebar.innerHTML = `
            <div class="online-users-header">
                <h3>👥 在线用户 (备用)</h3>
                <span class="online-users-count">0</span>
            </div>
            <div class="online-users-list">
                加载中...
            </div>
        `;

        document.body.appendChild(sidebar);

        // 启动轮询
        const updateUsers = async () => {
            if (!this.currentUser) return;

            try {
                const response = await fetch(
                    `chat?action=getOnlineUsersWithStatus&currentUser=${encodeURIComponent(this.currentUser)}`
                );
                const users = await response.json();

                const countSpan = sidebar.querySelector('.online-users-count');
                const listDiv = sidebar.querySelector('.online-users-list');

                if (countSpan) countSpan.textContent = users.length;

                let html = '';
                users.forEach(user => {
                    const isCurrent = user.username === this.currentUser;
                    html += `
                        <div class="user-item ${isCurrent ? 'current-user' : ''}">
                            <div class="user-info">
                                <div class="user-status"></div>
                                <span>${user.username}</span>
                            </div>
                            <div class="user-actions">
                                ${!isCurrent ?
                        `<button class="btn-private" onclick="alert('开始与 ${user.username} 私聊')">
                                        💬 私聊
                                    </button>` :
                        '<span style="font-size: 0.8em; color: #7f8c8d;">自己</span>'
                    }
                            </div>
                        </div>
                    `;
                });

                if (listDiv) {
                    listDiv.innerHTML = html || '<div style="text-align: center; color: #7f8c8d; padding: 20px;">暂无在线用户</div>';
                }

            } catch (error) {
                console.error('Error updating fallback users:', error);
            }
        };

        updateUsers();
        setInterval(updateUsers, 3000);
    }

    showLoginInterface() {
        this.chatContainer.style.display = 'none';
        this.loginContainer.style.display = 'flex';

        // 停止轮询
        if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
            this.pollingInterval = null;
        }

        // 销毁ChatUI
        if (this.chatUI) {
            this.chatUI.destroy();
            this.chatUI = null;
        }
    }

    logout() {
        if (confirm('确定要退出聊天室吗？')) {
            this.handleUserLeave();
            localStorage.removeItem('chatUsername');
            this.currentUser = '';
            this.showLoginInterface();
            this.showNotification('已退出聊天室', 'info');

            // 清空消息界面
            this.messagesContainer.innerHTML = `
                <div class="welcome-message">
                    <p>欢迎使用在线聊天室！开始与大家聊天吧。</p>
                </div>
            `;
        }
    }

    validateMessage() {
        const message = this.messageInput.value.trim();
        this.sendBtn.disabled = !message;
    }

    async handleUserJoin(username) {
        this.currentUser = username;
        try {
            const formData = new URLSearchParams();
            formData.append('action', 'userJoin');
            formData.append('username', username);

            const response = await fetch('chat', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();
            if (result.status !== 'success') {
                throw new Error(result.message || '加入失败');
            }

        } catch (error) {
            console.error('用户加入失败:', error);
            throw error;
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

    async sendMessage() {
        const content = this.messageInput.value.trim();

        if (!this.currentUser) {
            this.showNotification('请先登录', 'error');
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
            formData.append('username', this.currentUser);
            formData.append('content', content);

            const response = await fetch('chat', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.status === 'success') {
                this.messageInput.value = '';
                this.validateMessage();
                this.messageInput.focus();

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
            this.validateMessage();
        }
    }

    async loadMessages() {
        if (!this.isConnected || !this.currentUser) return;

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
        if (!this.currentUser) return;

        try {
            const response = await fetch('chat?action=getStats');
            const stats = await response.json();
            this.statsElement.textContent = `消息: ${stats.messageCount} | 在线: ${stats.onlineUsers}`;
        } catch (error) {
            console.error('加载统计信息失败:', error);
        }
    }

    displayMessages(messages) {
        if (!messages || messages.length === 0) {
            if (!this.messagesContainer.querySelector('.welcome-message')) {
                this.messagesContainer.innerHTML = `
                    <div class="welcome-message">
                        <p>欢迎使用在线聊天室！开始与大家聊天吧。</p>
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

        let displayTime;
        try {
            if (message.timestamp) {
                let date;
                if (message.timestamp.includes('T')) {
                    date = new Date(message.timestamp);
                } else if (message.timestamp.match(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)) {
                    date = new Date(message.timestamp.replace(' ', 'T'));
                } else {
                    date = new Date(message.timestamp);
                }

                if (!isNaN(date.getTime())) {
                    displayTime = date.toLocaleString('zh-CN', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit'
                    });
                } else {
                    throw new Error('Invalid date');
                }
            } else {
                throw new Error('No timestamp');
            }
        } catch (error) {
            console.error('时间解析错误:', error);
            displayTime = new Date().toLocaleString('zh-CN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
        }

        messageDiv.innerHTML = `
            <div class="message-header">
                <span class="username" style="color: ${message.color || '#3498db'}">${this.escapeHtml(message.username)}</span>
                <span class="timestamp">${displayTime}</span>
            </div>
            <div class="message-content">${this.formatMessageContent(message.content)}</div>
        `;

        return messageDiv;
    }

    formatMessageContent(content) {
        return this.escapeHtml(content)
            .replace(/\n/g, '<br>')
            .replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank">$1</a>');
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
        this.loadStats();

        // 设置轮询
        this.pollingInterval = setInterval(() => {
            if (this.currentUser) {
                this.loadMessages();
                this.loadStats();
            }
        }, 2000);
    }

    scrollToBottom() {
        this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }

    showNotification(message, type = 'info') {
        const existingNotification = document.querySelector('.notification');
        if (existingNotification) {
            existingNotification.remove();
        }

        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.opacity = '0';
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
        if (this.chatUI) {
            this.chatUI.destroy();
        }
        this.handleUserLeave();
    }
}

// 页面加载完成后初始化聊天室
document.addEventListener('DOMContentLoaded', () => {
    window.chatRoom = new EnhancedChatRoom();
    console.log('EnhancedChatRoom initialized');
});

// 页面卸载时清理资源
window.addEventListener('beforeunload', () => {
    if (window.chatRoom) {
        window.chatRoom.destroy();
    }
});