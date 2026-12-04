<?php
/**
 * File: forgot-password.php
 * Feature: Password Recovery (Step 1 — Ticket Generation)
 * Purpose: Validates the submitted email address and issues a short-lived (10-minute)
 *          HMAC-SHA256 ticket used by the Google Apps Script mail service to decide
 *          whether to send a 6-digit recovery code, without revealing account existence.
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

$data  = json_decode(file_get_contents("php://input"), true);
$email = strtolower(trim(is_array($data) ? ($data["email"] ?? "") : ""));

if ($email === "" || strlen($email) > 100 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(400, ["success" => false, "message" => "Please enter a valid email."]);
}

try {
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ? LIMIT 1");
    $stmt->execute([$email]);
    $exists = (bool)$stmt->fetch();

    // A signed ticket proves to the Google script that this email has an account.
    // Unknown emails get a ticket that looks the same but will never be accepted.
    $exp = time() + 600;
    $sig = $exists
        ? hash_hmac("sha256", "ticket|$email|$exp", RESET_SECRET)
        : bin2hex(random_bytes(32));

    respond(200, ["success" => true, "ticket" => $exp . "." . $sig]);
} catch (PDOException $e) {
    error_log($e->getMessage());
    respond(500, ["success" => false, "message" => "Something went wrong. Please try again."]);
}
