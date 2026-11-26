// =====================================
// TEMZY AI - REGISTRATION SYSTEM
// =====================================

const registerForm = document.getElementById("registerForm");

const message = document.getElementById("message");

const registerButton = document.getElementById("registerButton");

// Display messages
function showMessage(text, success = false) {
    message.textContent = text;

    message.style.color = success
        ? "#4caf50"
        : "#ff7777";
}

// Handle registration
registerForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const username = document
        .getElementById("username")
        .value.trim();

    const email = document
        .getElementById("email")
        .value.trim();

    const password = document
        .getElementById("password")
        .value;

    const confirmPassword = document
        .getElementById("confirmPassword")
        .value;

    // Validate password
    if (password.length < 12) {
        showMessage("Password must contain at least 12 characters.");
        return;
    }

    if (password !== confirmPassword) {
        showMessage("Passwords do not match.");
        return;
    }

    // Loading state
    registerButton.disabled = true;
    registerButton.textContent = "CREATING ACCOUNT...";

    showMessage("Please wait...");

    try {

        const response = await fetch("/api/auth/register", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            credentials: "same-origin",

            body: JSON.stringify({
                username,
                email,
                password
            })

        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Registration failed."
            );
        }

        showMessage(
            "Account created successfully! You can now sign in.",
            true
        );

        registerForm.reset();

    } catch (error) {

        showMessage(error.message);

    } finally {

        registerButton.disabled = false;

        registerButton.textContent = "CREATE ACCOUNT";

    }

});
