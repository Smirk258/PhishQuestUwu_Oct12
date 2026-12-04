<?php
/**
 * File: reset-password.php
 * Feature: Password Recovery (Step 2 — Token Verification & Password Update)
 * Purpose: Verifies the HMAC-signed reset token returned by the mail script after
 *          6-digit code verification, prevents token replay via `password_resets`,
 *          hashes the new password, and updates the user's record in a transaction.
 */

require_once __DIR__ . "/db.php";
require_once __DIR__ . "/mail-config.php";

header("Content-Type: application/json; charset=utf-8");

/**
 * Send a JSON response with the given HTTP status code and stop execution.
 */
function respond($status, $data) {
    http_response_code($status);
    echo json_encode($data);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    respond(405, ["success" => false, "message" => "POST required."]);
}

$data = json_decode(file_get_contents("php://input"), true);
if (!is_array($data)) {
    respond(400, ["success" => false, "message" => "Invalid request."]);
}

$email    = strtolower(trim($data["email"] ?? ""));
$token    = trim($data["token"] ?? "");
$password = $data["password"] ?? "";

if (!is_string($password) || strlen($password) < 8 || strlen($password) > 72) {
    respond(400, ["success" => false, "message" => "Password must be 8–72 characters."]);
}

$invalid = ["success" => false, "message" => "This reset link has expired. Send a new code and try again."];

// Token format is "<unix_expiry>.<hmac_sha256_signature>".
$parts = explode(".", $token);
if (count($parts) !== 2 || !ctype_digit($parts[0])) {
    respond(400, $invalid);
}
$exp = (int)$parts[0];
$sig = $parts[1];

// Reject expired tokens or signatures that do not match RESET_SECRET in constant time.
if ($exp < time() || !hash_equals(hash_hmac("sha256", "reset|$email|$exp", RESET_SECRET), $sig)) {
    respond(400, $invalid);
}

try {
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ? LIMIT 1");
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    if (!$user) {
        respond(400, $invalid);
    }
    $userId = (int)$user["id"];

    // Each token works once: remember it in password_resets.
    $tokenHash = hash("sha256", $sig);
    $pdo->prepare("DELETE FROM password_resets WHERE expires_at < ?")->execute([time()]);
    $used = $pdo->prepare("SELECT id FROM password_resets WHERE code_hash = ? LIMIT 1");
    $used->execute([$tokenHash]);
    if ($used->fetch()) {
        respond(400, $invalid);
    }

    // Atomically update the user's password and mark the reset token as consumed.
    $pdo->beginTransaction();
    $pdo->prepare("UPDATE users SET password = ? WHERE id = ?")
        ->execute([password_hash($password, PASSWORD_DEFAULT), $userId]);
    $pdo->prepare("INSERT INTO password_resets (user_id, code_hash, expires_at, created_at) VALUES (?, ?, ?, ?)")
        ->execute([$userId, $tokenHash, $exp, time()]);
    $pdo->commit();

    respond(200, ["success" => true, "message" => "Password updated."]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log($e->getMessage());
    respond(500, ["success" => false, "message" => "Something went wrong. Please try again."]);
}
