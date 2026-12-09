<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/security.php';
unset($_SESSION['admin_id']);
session_regenerate_id(true);
header('Location: /admin/login.php');
exit;
