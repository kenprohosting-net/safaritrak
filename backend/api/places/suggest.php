<?php

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../includes/response.php';
require_once __DIR__ . '/../../includes/session.php';

st_start_session();
st_require_method('GET');
st_require_login();
session_write_close();

$query = trim((string) ($_GET['q'] ?? ''));
if (strlen($query) > 120) {
    st_json_error('Search text is too long.', 422);
}
if (strlen($query) < 3) {
    st_json_ok(['suggestions' => []]);
}

$photonParameters = http_build_query([
    'q' => $query,
    'limit' => 10,
    'lang' => 'en',
    'countrycode' => 'KE',
]);
$photonLayers = ['house', 'street', 'locality', 'district', 'city', 'county', 'state', 'country', 'other'];
$photonParameters .= '&' . implode('&', array_map(
    static fn(string $layer): string => 'layer=' . rawurlencode($layer),
    $photonLayers
));

$providers = [
    [
        'name' => 'Photon',
        'url' => 'https://photon.komoot.io/api/?' . $photonParameters,
    ],
    [
        'name' => 'Open-Meteo',
        'url' => 'https://geocoding-api.open-meteo.com/v1/search?' . http_build_query([
            'name' => $query,
            'count' => 7,
            'language' => 'en',
            'countryCode' => 'KE',
        ]),
    ],
];

$hasValidResponse = false;
foreach ($providers as $provider) {
    $attempts = 1;
    for ($attempt = 0; $attempt < $attempts; $attempt++) {
        $curl = curl_init($provider['url']);
        curl_setopt_array($curl, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 3,
            CURLOPT_CONNECTTIMEOUT => 2,
            CURLOPT_HTTPHEADER => ['User-Agent: SafariTrak/1.0 (location autocomplete)'],
        ]);
        $response = curl_exec($curl);
        $status = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
        $curlError = curl_error($curl);
        curl_close($curl);

        if ($response === false || $status !== 200) {
            error_log('SafariTrak ' . $provider['name'] . ' location suggestions failed: ' . $curlError . ' (HTTP ' . $status . ')');
            continue;
        }

        $decoded = json_decode($response, true);
        $records = $provider['name'] === 'Open-Meteo'
            ? ($decoded['results'] ?? null)
            : ($decoded['features'] ?? null);
        if (!is_array($records)) {
            error_log('SafariTrak ' . $provider['name'] . ' location suggestions returned invalid JSON.');
            continue;
        }

        $hasValidResponse = true;
        $suggestions = [];
        foreach ($records as $record) {
            if ($provider['name'] === 'Open-Meteo') {
                $latitude = $record['latitude'] ?? null;
                $longitude = $record['longitude'] ?? null;
                $name = $record['name'] ?? null;
                $parts = [
                    $record['name'] ?? null,
                    $record['admin2'] ?? null,
                    $record['admin1'] ?? null,
                    $record['country'] ?? null,
                ];
                $category = 'area';
                $type = 'Area';
            } else {
                $coordinates = $record['geometry']['coordinates'] ?? null;
                $properties = $record['properties'] ?? [];
                $latitude = is_array($coordinates) ? ($coordinates[1] ?? null) : null;
                $longitude = is_array($coordinates) ? ($coordinates[0] ?? null) : null;
                $addressLine = implode(' ', array_filter([
                    $properties['housenumber'] ?? null,
                    $properties['street'] ?? null,
                ], static fn($part): bool => is_string($part) && trim($part) !== ''));
                $name = $properties['name'] ?? null;
                if (!is_string($name) || trim($name) === '') {
                    $name = $addressLine ?: ($properties['locality'] ?? $properties['city'] ?? null);
                }
                $parts = [
                    $name,
                    $addressLine,
                    $properties['neighbourhood'] ?? null,
                    $properties['locality'] ?? null,
                    $properties['suburb'] ?? null,
                    $properties['district'] ?? null,
                    $properties['city'] ?? null,
                    $properties['county'] ?? null,
                    $properties['state'] ?? null,
                    $properties['postcode'] ?? null,
                    $properties['country'] ?? null,
                ];
                $osmKey = (string) ($properties['osm_key'] ?? '');
                $osmValue = (string) ($properties['osm_value'] ?? '');
                $category = trim($osmKey . ' ' . $osmValue) ?: (string) ($properties['type'] ?? 'place');
                $type = $osmValue ?: (string) ($properties['type'] ?? '');
                $type = str_replace(['_', '-'], ' ', $type);
                $type = $osmKey === 'building' && strtolower($type) === 'apartments'
                    ? 'Apartment building'
                    : ucwords($type);
            }
            if (!is_numeric($latitude) || !is_numeric($longitude)) {
                continue;
            }
            $uniqueParts = [];
            $seenParts = [];
            foreach ($parts as $part) {
                if (!is_string($part) || trim($part) === '') {
                    continue;
                }
                $part = trim($part);
                $normalizedPart = strtolower($part);
                if (isset($seenParts[$normalizedPart])) {
                    continue;
                }
                $seenParts[$normalizedPart] = true;
                $uniqueParts[] = $part;
            }
            $parts = $uniqueParts;
            if (!$parts) {
                continue;
            }
            $name = is_string($name) && trim($name) !== '' ? trim($name) : $parts[0];
            $suggestions[] = [
                'label' => implode(', ', $parts),
                'name' => $name,
                'detail' => implode(', ', array_values(array_filter(
                    $parts,
                    static fn(string $part): bool => strtolower($part) !== strtolower($name)
                ))),
                'type' => $type,
                'category' => $category,
                'lat' => (float) $latitude,
                'lng' => (float) $longitude,
            ];
        }

        if ($suggestions) {
            st_json_ok(['suggestions' => $suggestions]);
        }
    }
}

if ($hasValidResponse) {
    st_json_ok(['suggestions' => []]);
}

st_json_error('Location suggestions are temporarily unavailable. Please try again shortly.', 502);
