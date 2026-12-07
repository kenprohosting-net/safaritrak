<?php
require __DIR__ . '/backend/includes/auth-guard.php';

$route = $_GET['route'] ?? 'index.php';
$routePath = '';
$routeQuery = '';
$routeFragment = '';
if (is_string($route)) {
    $parts = parse_url($route);
    if (
        is_array($parts)
        && isset($parts['path'])
        && basename($parts['path']) === $parts['path']
        && preg_match('/^[a-zA-Z0-9-]+\.php$/', $parts['path'])
        && is_file(__DIR__ . DIRECTORY_SEPARATOR . $parts['path'])
        && !in_array($parts['path'], ['app.php', 'logout.php', 'login.php', 'signup.php'], true)
    ) {
        $routePath = $parts['path'];
        $routeQuery = isset($parts['query']) ? '?' . $parts['query'] : '';
        $routeFragment = isset($parts['fragment']) ? '#' . rawurlencode($parts['fragment']) : '';
    }
}
if ($routePath === '') {
    $routePath = 'index.php';
}

$initialFrameUrl = $routePath . $routeQuery;
$initialFrameUrl .= str_contains($initialFrameUrl, '?') ? '&app_frame=1' : '?app_frame=1';
$initialFrameUrl .= $routeFragment;

$pageTitle = 'SafariTrak';
$pageHeading = 'Explore';
$activeNav = 'dashboard';
$appMapPage = 'default';
$isPersistentAppShell = true;
$loadNotifications = true;
require __DIR__ . '/backend/views/app-shell-start.php';
?>
<iframe
  id="appContentFrame"
  title="SafariTrak application section"
  src="<?= htmlspecialchars($initialFrameUrl, ENT_QUOTES, 'UTF-8') ?>"
  data-frame-route="<?= htmlspecialchars($routePath . $routeQuery . $routeFragment, ENT_QUOTES, 'UTF-8') ?>"
></iframe>
<?php require __DIR__ . '/backend/views/app-shell-end.php'; ?>
