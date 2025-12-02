import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const MONER_BASE_URL = (process.env.MONER_BASE_URL || 'https://moner.ir').replace(/\/+$/, '');
const NOBITEX_USDT_URL = process.env.NOBITEX_USDT_URL || 'https://nobitex.ir/price/usdt/';
// این کلید مخصوص اندپوینت mpc/v1/dollar-rate است (طبق مستند)
const MPC_RATE_API_KEY = process.env.MPC_RATE_API_KEY || '@Arshiaaghayi83';

const DOLLAR_RATE_ENDPOINT = `${MONER_BASE_URL}/wp-json/mpc/v1/dollar-rate`;

class DollarRateUpdater {
  async fetchRateFromNobitex() {
    console.log('\n💱 Fetching USDT price (IRT) from Nobitex…');

    try {
      const response = await axios.get(NOBITEX_USDT_URL, { timeout: 20000 });
      const html = response.data;

      const match = html.match(/text-body-large">(.*?)<\/span>/);
      if (!match || !match[1]) {
        throw new Error('Unable to locate rate inside Nobitex page');
      }

      const raw = match[1].replace(/,/g, '').trim();
      const rate = parseInt(raw, 10);

      if (!rate || rate <= 0) {
        throw new Error(`Parsed rate is invalid: ${raw}`);
      }

      console.log(`   ✅ Current Nobitex USDT rate: ${rate.toLocaleString('fa-IR')} تومان`);
      return rate;
    } catch (error) {
      console.error('   ❌ Failed to fetch rate from Nobitex:', error.message);
      throw error;
    }
  }

  async updateRemoteRate(rate) {
    console.log('🛠️  Updating dollar rate via MPC endpoint…');

    try {
      const response = await axios.post(
        DOLLAR_RATE_ENDPOINT,
        { rate },
        {
          headers: {
            'Content-Type': 'application/json',
            'X-MPC-API-Key': MPC_RATE_API_KEY,
          },
          params: {
            api_key: MPC_RATE_API_KEY,
          },
          timeout: 15000,
        }
      );

      // این اندپوینت success برنمی‌گردونه، فقط یک آبجکت ساده می‌دهد
      if (response.status < 200 || response.status >= 300) {
        throw new Error(`Unexpected status code ${response.status}`);
      }

      const payload = response.data || {};
      const updatedRate = typeof payload.rate === 'number' ? payload.rate : rate;
      console.log(`   ✅ Dollar rate updated to ${updatedRate.toLocaleString('en-US')} IRT`);

      if (payload.updated_at) {
        console.log(`   ⏱️  Timestamp: ${payload.updated_at}`);
      }
      if (payload.message) {
        console.log(`   💬 Message: ${payload.message}`);
      }
    } catch (error) {
      console.error('   ❌ Failed to update dollar rate:', error.message);
      if (error.response) {
        console.error('      Status:', error.response.status);
        console.error('      Data:', error.response.data);
      }
      throw error;
    }
  }

  async syncLatestRate() {
    const rate = await this.fetchRateFromNobitex();
    await this.updateRemoteRate(rate);
    return rate;
  }
}

export default DollarRateUpdater;


