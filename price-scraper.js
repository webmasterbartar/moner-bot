import puppeteer from 'puppeteer';

/**
 * Price Scraper using Puppeteer
 */
class PriceScraper {
  constructor() {
    this.browser = null;
    this.page = null;
  }

  /**
   * Initialize browser
   */
  async init() {
    console.log('🌐 Launching browser...');

    const launchOptions = {
      headless: process.env.PUPPETEER_HEADLESS !== 'false',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
      ],
    };

    // اگر در ویندوز هستیم و CHROME_PATH تعریف شده، از آن استفاده کن
    if (process.env.CHROME_PATH) {
      launchOptions.executablePath = process.env.CHROME_PATH;
    }

    this.browser = await puppeteer.launch(launchOptions);

    this.page = await this.browser.newPage();

    // Set viewport and user agent
    await this.page.setViewport({ width: 1920, height: 1080 });
    await this.page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );

    console.log('✅ Browser initialized\n');
  }

  /**
   * Extract USD price from a product page
   * @param {string} url - Product URL
   * @returns {Promise<number|null>} USD price or null if not found
   */
  async extractPrice(url) {
    if (!url || !url.startsWith('http')) {
      console.log(`   ⚠️  Invalid URL: ${url}`);
      return null;
    }

    try {
      console.log(`   🔍 Scraping: ${url}`);

      // Navigate to the page
      await this.page.goto(url, {
        waitUntil: 'domcontentloaded', // فقط DOM کافی است
        timeout: 90000, // افزایش timeout برای کندی احتمالی
      });

      // به جای صبر زمانی، منتظر لود عنصر grid-cols-10 شو
      await this.page.waitForSelector('.grid.grid-cols-10', { timeout: 35000 });
      console.log('   [Grid] Trying custom extraction by grid-cols-10...');
      const customIncome = await this.page.evaluate(() => {
        const grids = Array.from(document.querySelectorAll('.grid.grid-cols-10'));
        for (const grid of grids) {
          const divs = Array.from(grid.querySelectorAll('div'));
          const incomeIdx = divs.findIndex(div => div.innerText.trim() === 'Income');
          if (incomeIdx !== -1 && divs.length > incomeIdx + 1) {
            const valueDiv = divs[incomeIdx + 1];
            const match = valueDiv.innerText.match(/\$([\d,.]+)/);
            if (match)
              return parseFloat(match[1].replace(/,/g, ''));
          }
        }
        return null;
      });
      if (customIncome && customIncome > 0) {
        console.log(`   ✅ [Grid] Custom Income Extracted: $${customIncome}`);
        return customIncome;
      }

      // Try to find price in common HTML elements
      const selectors = [
        '.price',
        '[class*="price"]',
        '[id*="price"]',
        '[data-price]',
        '.product-price',
        '.cost',
        '.amount',
        'span:contains("$")',
        '*[class*="usd"]',
        '*[id*="usd"]',
      ];

      for (const selector of selectors) {
        try {
          const elements = await this.page.$$(selector);
          for (const element of elements) {
            const text = await this.page.evaluate(el => el.textContent, element);
            if (text) {
              // Look for price pattern in element text
              for (const pattern of pricePatterns) {
                const match = text.match(pattern);
                if (match) {
                  const priceStr = match[1].replace(/\$|,/g, '').trim();
                  const price = parseFloat(priceStr);
                  
                  if (!isNaN(price) && price > 0) {
                    console.log(`   ✅ Found price in element: $${price}`);
                    return price;
                  }
                }
              }
            }
          }
        } catch (e) {
          // Selector not found, continue
        }
      }

      // Save screenshot for debugging
      await this.page.screenshot({ path: `debug-${Date.now()}.png`, fullPage: false }).catch(() => {});

      console.log(`   ⚠️  Price not found on page`);
      return null;
    } catch (error) {
      console.error(`   ❌ Error scraping ${url}:`, error.message);
      return null;
    }
  }

  /**
   * Close browser
   */
  async close() {
    if (this.browser) {
      await this.browser.close();
      console.log('\n🔒 Browser closed');
    }
  }
}

export default PriceScraper;

