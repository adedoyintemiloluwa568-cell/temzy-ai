/* ================================== TEMZY AI - JAVASCRIPT ENGINE ================================== */

const userInput = document.getElementById("userInput");
const sendButton = document.getElementById("sendButton");
const welcome = document.getElementById("welcome");
const sidebar = document.getElementById("sidebar");
const messages = document.getElementById("messages");


let isSending = false;
let currentConversationId = null;


/* ==================================
   DISPLAY MESSAGE
================================== */

function displayMessage(text, sender) {

    const message = document.createElement("div");

    message.className =
        sender === "user"
            ? "user-message"
            : "bot-message";

    message.textContent = text;

    messages.appendChild(message);

    messages.scrollTop = messages.scrollHeight;

    return message;
}


/* ==================================
   LOADING ANIMATION
================================== */

function showLoading() {

    const loading = document.createElement("div");

    loading.className = "bot-message";
    loading.id = "loading";

    loading.innerHTML = `
        <span class="loading-dots">
            TEMZY AI is thinking
            <span>.</span>
            <span>.</span>
            <span>.</span>
        </span>
    `;

    messages.appendChild(loading);

    messages.scrollTop = messages.scrollHeight;

    return loading;
}


/* ==================================
   SEND MESSAGE
================================== */
async function sendMessage() {

    const text = userInput.value.trim();

    if (!text || isSending) return;

    isSending = true;

    userInput.disabled = true;
    sendButton.disabled = true;

    if (welcome) {
        welcome.remove();
    }

    displayMessage(text, "user");

    userInput.value = "";

    const loading = showLoading();

    try {

        const response = await fetch("/api/chat", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                message: text,
                conversationId: currentConversationId
            })

        });

        const data = await response.json();

        loading.remove();

        if (!response.ok) {
            throw new Error(
                data.error || "Unable to process your message."
            );
        }

        // SAVE CONVERSATION ID
        if (data.conversationId) {
            currentConversationId = data.conversationId;
        }

        // DISPLAY AI RESPONSE
        displayMessage(
            data.reply || "No response received.",
            "bot"
        );

    } catch (error) {

        loading.remove();

        displayMessage(
            error.message || "TEMZY AI could not connect.",
            "bot"
        );

        console.error("TEMZY AI ERROR:", error);

    } finally {

        isSending = false;
        userInput.disabled = false;
        sendButton.disabled = false;

        userInput.focus();

    }

}

/* ==================================
   ENTER KEY SUPPORT
================================== */

userInput.addEventListener("keydown", function(event) {

    if (
        event.key === "Enter" &&
        !event.shiftKey
    ) {

        event.preventDefault();

        sendMessage();

    }

});


/* ==================================
   SUGGESTED QUESTIONS
================================== */

function suggest(text) {

    userInput.value = text;

    sendMessage();

}


/* ==================================
   NEW CONVERSATION
================================== */

function newChat() {

    messages.innerHTML = `
        <div class="welcome-screen" id="welcome">

            <div class="welcome-logo">T</div>

            <p class="eyebrow">
                WELCOME BACK
            </p>

            <h1>
                WHAT SHALL WE
                <span>EXPLORE TODAY?</span>
            </h1>

            <p class="description">
                Start a new conversation with TEMZY AI.
            </p>

            <div class="suggestions">

                <button onclick="suggest('Explain artificial intelligence')">
                    ✦ Explain AI
                </button>

                <button onclick="suggest('Teach me JavaScript')">
                    ◇ Learn programming
                </button>

                <button onclick="suggest('Give me business ideas')">
                    ✧ Business ideas
                </button>

                <button onclick="suggest('Help me build a website')">
                    ⌘ Website development
                </button>

            </div>

        </div>
    `;

    userInput.value = "";

    closeSidebar();

}


/* ==================================
   MOBILE SIDEBAR
================================== */

function toggleSidebar() {

    sidebar.classList.toggle("open");

}


function closeSidebar() {

    sidebar.classList.remove("open");

}


/* ==================================
   CLOSE SIDEBAR WHEN CLICKING OUTSIDE
================================== */

document.addEventListener("click", function(event) {

    const menuButton =
        document.querySelector(".menu-button");

    if (
        window.innerWidth <= 768 &&
        sidebar.classList.contains("open") &&
        !sidebar.contains(event.target) &&
        !menuButton.contains(event.target)
    ) {

        closeSidebar();

    }

});


/* ==================================
   AUTO RESIZE MESSAGE INPUT
================================== */

userInput.addEventListener("input", function() {

    this.style.height = "auto";

    this.style.height =
        Math.min(this.scrollHeight, 120) + "px";

});
/* ==================================
   TEMZY AI AUTHENTICATION
================================== */

async function checkLoginSession() {
    try {
        const response = await fetch("/api/auth/me", {
            method: "GET",
            credentials: "same-origin"
        });

        if (!response.ok) {
            window.location.replace("/login.html");
            return;
        }

const contentType = response.headers.get("content-type") || "";

if (!contentType.includes("application/json")) {
    const responseText = await response.text();

    console.error("Unexpected server response:", responseText.slice(0, 500));

    throw new Error(
        response.status === 401
            ? "Your login session has expired. Please log in again."
            : `Server returned an unexpected response (HTTP ${response.status}).`
    );
}

const data = await response.json();

        if (!data.authenticated || !data.user) {
            window.location.replace("/login.html");
            return;
        }

        const username = data.user.username || "TEMZY USER";
        const email = data.user.email || "";

        document.getElementById("loggedInUsername").textContent =
            username;

        document.getElementById("loggedInEmail").textContent =
            email;

        document.getElementById("userAvatar").textContent =
            username.charAt(0).toUpperCase();

    } catch (error) {
        console.error("SESSION ERROR:", error);
        window.location.replace("/login.html");
    }
}


/* ==================================
   LOGOUT
================================== */
async function logoutUser() {
    const logoutButton = document.getElementById("logoutButton");

    logoutButton.disabled = true;
    logoutButton.textContent = "LOGGING OUT...";

    try {
        const response = await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error("Logout failed.");
        }

        window.location.replace("/login.html");

    } catch (error) {
        console.error("LOGOUT ERROR:", error);

        logoutButton.disabled = false;
        logoutButton.textContent = "LOG OUT";

        alert("Unable to log out. Please try again.");
    }
}


/* Check authentication when dashboard loads */
checkLoginSession();

console.log("TEMZY AI interface initialized successfully.");
