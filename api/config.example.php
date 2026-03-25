<?php
/**
 * Copy this file to config.local.php and fill in real values.
 * Never commit config.local.php to version control.
 */
return [
    'db' => [
        'dsn'      => 'pgsql:host=127.0.0.1;port=5432;dbname=kamaansolution',
        'user'     => 'postgres',
        'password' => 'your_password_here',
    ],
    /** Required for POST (create / update / delete). Use a long random string. */
    'admin_api_token' => 'change-this-to-a-long-random-secret',
    /**
     * Browser origin allowed to call this API (CORS).
     * Use your live origin in production, e.g. https://kamaansolutions.com
     */
    'cors_origin' => '*',
];
