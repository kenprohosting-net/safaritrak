<?php

function st_app_url(): string {
    $base = getenv('SAFARITRAK_APP_URL');
    if (is_string($base) && trim($base) !== '') {
        return rtrim(trim($base), '/');
    }

    $environment = strtolower(trim(getenv('SAFARITRAK_ENV') ?: 'production'));
    if ($environment === 'production') {
        throw new RuntimeException('SAFARITRAK_APP_URL must be configured in production.');
    }

    $scheme = (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') ? 'https' : 'http';
    $host = (string) ($_SERVER['HTTP_HOST'] ?? 'localhost');
    if (!preg_match('/\A(?:localhost|127\.0\.0\.1|\[::1\]|[a-z0-9.-]+)(?::\d{1,5})?\z/i', $host)) {
        $host = 'localhost';
    }
    return $scheme . '://' . $host;
}
