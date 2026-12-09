# House of Rashid — Luxury E-Commerce Platform

Complete luxury storefront and operations platform for **House of Rashid** (Perfumes, Watches, and Bags in Pakistan).

## 1. Running on XAMPP (PHP 8+ & MySQL)

1. Copy the project folder into your XAMPP `htdocs/` directory (for example, `C:\xampp\htdocs\house-of-rashid\`).
   *Note: If running inside a subfolder rather than a VirtualHost root, point an Apache VirtualHost `DocumentRoot` to the project root so root-relative paths (`/assets/...`, `/perfumes.php`, `/admin/index.php`) resolve directly.*
2. Start **Apache** and **MySQL** in the XAMPP Control Panel.
3. Open **phpMyAdmin** (`http://localhost/phpmyadmin`) and import `database/database.sql`. This creates the `house_of_rashid` database, all 13 tables, sample catalog products (Perfumes, Watches, Bags), sample reviews, and default configurable settings.
4. Review `config/db.php` if your MySQL username/password differs from default XAMPP (`root` with empty password).
5. Visit `http://localhost/admin/setup.php` once to claim the store administrator credentials, then sign in at `/admin/index.php`.

## 2. Live Preview Mode (Node.js + SQLite)

Inside cloud preview environments without Apache/PHP, `server.ts` serves the matching live interactive storefront and admin dashboard backed by SQLite (`data/house_of_rashid.db`).
