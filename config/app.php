<?php
declare(strict_types=1);

define('APP_NAME', 'House of Rashid');
define('BASE_URL', rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? ''), '/\\'));
define('UPLOAD_DIR', __DIR__ . '/../uploads/');
define('MAX_UPLOAD_BYTES', 3 * 1024 * 1024);

date_default_timezone_set('Asia/Karachi');
