// server.js
import fetch from 'node-fetch';
import dotenv from 'dotenv';

dotenv.config();

// Load environment variables
const urls = process.env.TARGET_URLS?.split(',').map(u => u.trim()) || [];
const intervalSeconds = parseInt(process.env.INTERVAL_SECONDS || '900', 10); // default: 15 minutes
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

if (!urls.length) {
  console.error("❌ No URLs provided in TARGET_URLS. Exiting...");
  process.exit(1);
}

const targetTimes = [
  '8:00', '8:15', '8:30', '8:45',
  '9:00', '9:15', '9:30'
];

// Send Telegram notification
async function notifyTelegram(message) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    console.warn("⚠️ Telegram Bot Token or Chat ID not set. Skipping Telegram notification.");
    return;
  }

  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
  try {
    console.log(`📨 Sending Telegram message: ${message}`);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: message })
    });

    const data = await res.json();
    if (!data.ok) {
      console.error("❌ Telegram API error:", data);
    } else {
      console.log("✅ Telegram message sent successfully");
    }
  } catch (err) {
    console.error("❌ Error sending Telegram message:", err);
  }
}

// Strip HTML tags to get text content (basic)
function stripHtml(html) {
  return html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '') // remove scripts
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')   // remove styles
    .replace(/<\/?[^>]+(>|$)/g, '')                  // remove all tags
    .replace(/\s+/g, ' ')                            // collapse whitespace
    .trim();
}

// Check one page
async function checkPage(url) {
  console.log(`🔎 Checking URL: ${url}`);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
      },
      timeout: 60000
    });

    if (!res.ok) {
      console.error(`❌ Failed to fetch ${url}: ${res.status} ${res.statusText}`);
      return;
    }

    console.log(`📥 Fetched content from ${url}, processing...`);
    const html = await res.text();
    const text = stripHtml(html);

    const foundTimes = targetTimes.filter(t => text.includes(t));
    console.log({ foundTimes })

    if (foundTimes.length > 0) {
      console.log(`🚀 Found showtimes for ${url}: ${foundTimes.join(', ')}`);
      await notifyTelegram(`🚀 Showtimes available for:\n${url}\nTimes: ${foundTimes.join(', ')}`);
    } else {
      console.log(`❌ No FDFS times found for ${url}`);
      await notifyTelegram(`❌ No FDFS times yet for ${url}`);
    }
  } catch (e) {
    console.error(`❌ Error checking ${url}:`, e);
  }
}

// Main loop
(async () => {
  console.log("🟢 Starting ticket monitor bot...");
  await notifyTelegram("✅ Ticket monitor started — Telegram bot is working!");

  setInterval(async () => {
    console.log(`⏰ Running check cycle at ${new Date().toLocaleString()}`);
    for (const url of urls) {
      await checkPage(url);
    }
  }, intervalSeconds * 1000);
})();
