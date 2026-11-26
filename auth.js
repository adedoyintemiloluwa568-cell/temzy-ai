const bcrypt = require("bcryptjs");

// Hash a password
async function hashPassword(password) {
    return await bcrypt.hash(password, 12);
}

// Verify a password
async function verifyPassword(password, hashedPassword) {
    return await bcrypt.compare(password, hashedPassword);
}

module.exports = {
    hashPassword,
    verifyPassword
};
