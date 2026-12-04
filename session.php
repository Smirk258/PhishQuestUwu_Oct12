<?php
/**
 * File: session.php
 * Feature: Session Restoration & Keep-Alive
 * Purpose: Checks the active PHP session on page load (restoreSession) and during
 *          periodic keep-alive pings (keepSessionAlive), returning the logged-in
 *          user's profile and saved mission/assessment progress as JSON.
 */

session_start();
require_once __DIR__ . "/db.php";

header("Content-Type: application/json; charset=utf-8");

/**
 * Send a JSON response with the given HTTP status code and terminate execution.
 */
function respond($status, $data) {
    http_response_code($status);
    echo json_encode($data);
    exit;
}

// Return success:false (HTTP 200) when no user session is active so the frontend falls back to login.
if (!isset($_SESSION["user_id"])) {
    respond(200, ["success" => false, "message" => "Not logged in."]);
}

try {
    // Fetch user account fields together with their saved training and assessment progress.
    $stmt = $pdo->prepare(
        "SELECT
            u.id, u.username, u.first_name, u.last_name,
            u.email, u.agent_number,
            p.score, p.scenarios_completed,
            p.pre_assessment_score, p.post_assessment_score,
            p.pre_assessment_completed, p.post_assessment_completed,
            p.mission_progress
         FROM users u
         LEFT JOIN user_progress p ON p.user_id = u.id
         WHERE u.id = ?
         LIMIT 1"
    );
    $stmt->execute([(int)$_SESSION["user_id"]]);
    $row = $stmt->fetch();

    // If the user record no longer exists, clear the stale session cookie/state.
    if (!$row) {
        $_SESSION = [];
        session_destroy();
        respond(200, ["success" => false, "message" => "Not logged in."]);
    }

    // Decode stored JSON mission progress, falling back to an empty array if malformed or empty.
    $missionProgress = json_decode($row["mission_progress"] ?: "{}", true);
    if (!is_array($missionProgress)) {
        $missionProgress = [];
    }

    respond(200, [
        "success" => true,
        "user" => [
            "id" => (int)$row["id"],
            "firstname" => $row["first_name"],
            "lastname" => $row["last_name"],
            "username" => $row["username"],
            "email" => $row["email"],
            "agentNumber" => (int)$row["agent_number"],
            "score" => (int)($row["score"] ?? 0),
            "scenariosCompleted" => (int)($row["scenarios_completed"] ?? 0),
            "missionProgress" => $missionProgress,
            "preAssessmentScore" => (int)($row["pre_assessment_score"] ?? 0),
            "postAssessmentScore" => (int)($row["post_assessment_score"] ?? 0),
            "preAssessmentCompleted" => (bool)($row["pre_assessment_completed"] ?? false),
            "postAssessmentCompleted" => (bool)($row["post_assessment_completed"] ?? false)
        ]
    ]);
} catch (PDOException $e) {
    error_log($e->getMessage());
    respond(500, ["success" => false, "message" => "Could not restore session."]);
}
