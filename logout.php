<?php
/**
 * File: logout.php
 * Feature: User Logout
 * Purpose: Clears all session data, expires the PHP session cookie in the browser,
 *          destroys the server-side session, and returns a JSON confirmation.
 */

session_start();

$_SESSION = [];

// Expire the session cookie on the client if cookie-based sessions are enabled.
if (ini_get("session.use_cookies")) {
    $p = session_get_cookie_params();
    setcookie(session_name(), "", time() - 42000, $p["path"], $p["domain"], $p["secure"], $p["httponly"]);
}

session_destroy();

header("Content-Type: application/json; charset=utf-8");
echo json_encode(["success" => true, "message" => "Logged out."]);
