import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

// Base URL of your WordPress + WooCommerce site
const WOOCOMMERCE_URL = process.env.MONER_BASE_URL || 'https://moner.ir';

// API key MUST match the key in moner-product-api.php (moner_verify_request)
// Prefer environment variable in production, fall back to hard-coded value for local dev.
const API_KEY = process.env.MONER_API_KEY || 'moner_secret_key_2024';

/**
 * Moner Product API Client
 * Uses custom WordPress REST API endpoint for direct database access
 */
class WooCommerceClient {
  constructor() {
    this.baseURL = `${WOOCOMMERCE_URL.replace(/\/+$/, '')}/wp-json/moner/v1`;
    this.apiKey = API_KEY;

    this.http = axios.create({
      baseURL: this.baseURL,
      timeout: 30000,
      headers: {
        'X-API-Key': this.apiKey,
      },
    });
  }

  /**
   * Fetch ALL products from custom API endpoint
   * This bypasses WooCommerce API limitations
   * @returns {Promise<Array>} Array of ALL products
   */
  async getAllProducts() {
    try {
      const allProducts = [];
      let page = 1;
      let hasMore = true;

      console.log('📦 Fetching products from Moner Custom API...');
      console.log(`   → Base URL: ${this.baseURL}`);

      while (hasMore) {
        const response = await this.http.get('/products', {
          params: {
            page,
            per_page: 500, // Get 500 products per page
            // For backward compatibility with dev setups that still rely on query param
            api_key: this.apiKey,
          },
        });

        const data = response.data;

        if (!data.success || !data.data || data.data.length === 0) {
          hasMore = false;
        } else {
          allProducts.push(...data.data);

          const { page: currentPage, total_pages, total } = data.pagination;
          console.log(`   Page ${currentPage}/${total_pages}: ${data.data.length} products (Total: ${total})`);

          if (currentPage >= total_pages) {
            hasMore = false;
          } else {
            page++;
            // Small delay to avoid overwhelming server
            await new Promise(resolve => setTimeout(resolve, 200));
          }
        }
      }

      console.log(`\n✅ Total products fetched: ${allProducts.length}`);
      console.log(`📊 Products with external links: ${allProducts.filter(p => p.external_link && p.external_link.trim() !== '').length}\n`);

      return allProducts;
    } catch (error) {
      console.error('❌ Error fetching products from custom API:', error.message);
      if (error.response) {
        console.error('   Status:', error.response.status);
        console.error('   Data:', error.response.data);
      }
      throw error;
    }
  }

  /**
   * Update a product's meta data using custom API
   * @param {number} productId - Product ID
   * @param {string} metaKey - Meta field key
   * @param {string|number} metaValue - Meta field value
   * @returns {Promise<boolean>} Success status
   */
  async updateProductMeta(productId, metaKey, metaValue) {
    try {
      const response = await this.http.post(
        `/products/${productId}/meta`,
        {
          meta_key: metaKey,
          meta_value: metaValue,
        },
        {
          params: {
            // Keep query param too, in case server side is still using it
            api_key: this.apiKey,
          },
        }
      );

      if (response.data.success) {
        console.log(`   ✅ Updated #${productId}: ${metaKey} = ${metaValue}`);
        return true;
      } else {
        console.error(`   ❌ Failed to update #${productId}:`, response.data.message);
        return false;
      }
    } catch (error) {
      console.error(`   ❌ Error updating #${productId}:`, error.message);
      return false;
    }
  }

  /**
   * Simple connectivity + auth test against the custom API.
   * Fetches a single product page and prints basic stats.
   */
  async testConnection() {
    try {
      console.log('\n🔌 Testing connection to Moner Product API…');

      const response = await this.http.get('/products', {
        params: {
          page: 1,
          per_page: 1,
          api_key: this.apiKey,
        },
      });

      const payload = response.data;
      if (!payload || payload.success !== true) {
        console.error('   ❌ API responded but success flag is false or missing:', payload);
        return false;
      }

      const { pagination, data } = payload;
      console.log('   ✅ API reachable and authenticated.');
      console.log(`   → Products on first page: ${Array.isArray(data) ? data.length : 0}`);
      if (pagination) {
        console.log(
          `   → Pagination: page ${pagination.page}/${pagination.total_pages}, total=${pagination.total}`
        );
      }

      return true;
    } catch (error) {
      console.error('   ❌ Failed to reach Moner Product API:', error.message);
      if (error.response) {
        console.error('      Status:', error.response.status);
        console.error('      Data:', error.response.data);
      }
      return false;
    }
  }

  /**
   * Get product meta field value
   * @param {Object} product - Product object from custom API
   * @param {string} metaKey - Meta field key
   * @returns {string|null} Meta field value or null
   */
  getProductMeta(product, metaKey) {
    // Custom API returns fields directly
    if (metaKey === '_external_product_link') {
      return product.external_link || null;
    }
    if (metaKey === '_mpc_daily_profit_usd') {
      return product.daily_profit_usd || null;
    }
    return null;
  }
}

export default WooCommerceClient;
