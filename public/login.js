const loginForm = document.getElementById("loginForm");
const message = document.getElementById("message");
const loginButton = document.getElementById("loginButton");

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    loginButton.disabled = true;
    loginButton.textContent = "SIGNING IN...";
    message.textContent = "Please wait...";

    try {
        const response = await fetch("/api/auth/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({
                email,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Login failed.");
        }

        message.style.color = "#4caf50";
        message.textContent = "Login successful! Redirecting...";

        window.location.href = "/";

    } catch (error) {
        message.style.color = "#ff7777";
        message.textContent = error.message;

    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "SIGN IN";
    }
});
