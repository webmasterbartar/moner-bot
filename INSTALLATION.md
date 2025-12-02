# نصب Plugin در WordPress

## مرحله 1: آپلود Plugin

1. فایل `moner-product-api.php` رو به مسیر زیر در سرور آپلود کنید:
   ```
   /wp-content/plugins/moner-product-api/moner-product-api.php
   ```

2. یا اینکه کل محتوای فایل رو در `functions.php` تم فعال بچسبونید

## مرحله 2: فعال‌سازی

1. برید به WordPress Admin Panel
2. Plugins → Installed Plugins
3. پلاگین "Moner Product API" رو فعال کنید

## مرحله 3: تست API

بعد از فعال‌سازی، این URL رو تو مرورگر باز کنید:

```
https://moner.ir/wp-json/moner/v1/products?api_key=moner_secret_key_2024&per_page=10
```

باید لیستی از محصولات رو ببینید.

## مرحله 4: تغییر API Key (مهم!)

برای امنیت، حتماً `moner_secret_key_2024` رو در فایل PHP تغییر بدید و همون مقدار جدید رو در `woocommerce-client.js` هم بذارید.

## استفاده

بعد از نصب plugin، اسکریپت Node.js شما با این API endpoint کار می‌کنه:

- **دریافت محصولات**: `GET /wp-json/moner/v1/products`
- **آپدیت meta**: `POST /wp-json/moner/v1/products/{id}/meta`

این API مستقیماً از دیتابیس می‌خونه و همه 258 محصول شما رو برمی‌گردونه!
