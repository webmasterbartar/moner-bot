import WooCommerceClient from './woocommerce-client.js';
import PriceScraper from './price-scraper.js';
import DollarRateUpdater from './dollar-rate-updater.js';

/**
 * Main script to fetch products, scrape prices, and update WooCommerce
 */
async function main() {
  console.log('🚀 Starting Dollar Price Scraper\n');
  console.log('='.repeat(50));

  const wooClient = new WooCommerceClient();
  const scraper = new PriceScraper();
  const rateUpdater = new DollarRateUpdater();

  try {
    // Update MPC dollar rate from Nobitex before scraping
    await rateUpdater.syncLatestRate();

    // Quick connectivity/auth test against the new Moner Product API
    const ok = await wooClient.testConnection();
    if (!ok) {
      console.log('\n⚠️  Aborting run because Moner Product API test failed.');
      return;
    }

    // Initialize scraper
    await scraper.init();

    // Fetch all products
    const products = await wooClient.getAllProducts();

    // Filter products that have external links
    const productsWithLinks = [];
    const productsWithoutLinks = [];

    for (const product of products) {
      const externalLink = wooClient.getProductMeta(product, '_external_product_link');
      if (externalLink && externalLink.trim() !== '') {
        productsWithLinks.push(product);
      } else {
        productsWithoutLinks.push(product);
      }
    }

    console.log(`📊 Products with external links: ${productsWithLinks.length}`);
    console.log(`⚠️  Products WITHOUT external links: ${productsWithoutLinks.length}`);

    if (productsWithoutLinks.length > 0) {
      console.log('\n📋 List of products without links (First 10):');
      productsWithoutLinks.slice(0, 10).forEach(p => {
        console.log(`   - [${p.type}] ID: ${p.id} | Name: ${p.name} | Parent: ${p.parent_id || 'N/A'}`);
      });
      if (productsWithoutLinks.length > 10) {
        console.log(`   ... and ${productsWithoutLinks.length - 10} more.`);
      }
    }
    console.log('='.repeat(50) + '\n');

    if (productsWithLinks.length === 0) {
      console.log('⚠️  No products with external links found. Exiting.');
      return;
    }

    // Process each product
    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < productsWithLinks.length; i++) {
      const product = productsWithLinks[i];
      const externalLink = wooClient.getProductMeta(product, '_external_product_link');
      const currentDailyProfit = wooClient.getProductMeta(product, '_mpc_daily_profit_usd');

      console.log(`\n[${i + 1}/${productsWithLinks.length}] Processing Product #${product.id}: ${product.name}`);
      console.log(`   External Link: ${externalLink}`);

      if (currentDailyProfit) {
        console.log(`   Current Daily Profit: $${currentDailyProfit}`);
      }

      // Scrape the price
      const price = await scraper.extractPrice(externalLink);

      if (price !== null && price > 0) {
        // Update the product
        const updated = await wooClient.updateProductMeta(
          product.id,
          '_mpc_daily_profit_usd',
          price.toString()
        );

        if (updated) {
          successCount++;
        } else {
          failCount++;
        }
      } else {
        console.log(`   ⏭️  Skipping update (price not found)`);
        failCount++;
      }

      // Add a small delay between requests to avoid overwhelming the server
      if (i < productsWithLinks.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    // Summary
    console.log('\n' + '='.repeat(50));
    console.log('📊 Summary:');
    console.log(`   ✅ Successfully updated: ${successCount}`);
    console.log(`   ❌ Failed/Skipped: ${failCount}`);
    console.log(`   📦 Total processed: ${productsWithLinks.length}`);
    console.log('='.repeat(50));

  } catch (error) {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  } finally {
    // Close browser
    await scraper.close();
  }
}

// Run the script
main().catch(error => {
  console.error('Unhandled error:', error);
  process.exit(1);
});

