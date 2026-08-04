# Sheet Auto-Fill Pro

## Google Sheet কানেক্ট (লেখার জন্য)

1. Sheet খুলুন → **Extensions → Apps Script**
2. সব কোড মুছে `apps-script.gs` ফাইলের কোড পেস্ট করুন
3. **Deploy → New deployment → Web app**
4. Execute as: **Me** | Who has access: **Anyone**
5. Deploy → Web App URL কপি করুন (`.../exec`)
6. অ্যাপে URL পেস্ট করে **Connect** চাপুন

সবসময় **প্রথম শীট ট্যাব** স্ক্যান/আপডেট হয়।

## Windows Build

```bash
npm install
npm run build:desktop
```

GitHub Actions → Artifacts থেকে `.exe` ডাউনলোড।
