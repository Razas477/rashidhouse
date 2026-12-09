<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/security.php';

unset($_SESSION['user_id'], $_SESSION['user_name']);
session_regenerate_id(true);
header('Location: /index.php');
exit;
