<?php

return static function (PDO $db): void {
    $columnStmt = $db->prepare(
        'SELECT COUNT(*)
         FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = "rental_vehicles"
           AND COLUMN_NAME = "pickup_location"'
    );
    $columnStmt->execute();
    if ((int) $columnStmt->fetchColumn() === 0) {
        $db->exec('ALTER TABLE rental_vehicles ADD COLUMN pickup_location VARCHAR(500) NULL AFTER description');
    }
};
