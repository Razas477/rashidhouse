<?php
declare(strict_types=1);

$DB_HOST = getenv('HR_DB_HOST') ?: '127.0.0.1';
$DB_NAME = getenv('HR_DB_NAME') ?: 'house_of_rashid';
$DB_USER = getenv('HR_DB_USER') ?: 'root';
$DB_PASS = getenv('HR_DB_PASS') ?: '';

try {
    $pdo = new PDO(
        "mysql:host={$DB_HOST};dbname={$DB_NAME};charset=utf8mb4",
        $DB_USER,
        $DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
} catch (PDOException $e) {
    http_response_code(500);
    exit('Database connection error. Please ensure MySQL is running in XAMPP and database/database.sql has been imported.');
}
